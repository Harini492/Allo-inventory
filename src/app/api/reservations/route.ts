import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { acquireLock, releaseLock } from "@/lib/redis";
import { CreateReservationSchema, RESERVATION_TTL_MS } from "@/lib/schemas";
import { checkIdempotency, storeIdempotencyRecord } from "@/lib/idempotency";
import { releaseExpiredReservations } from "@/lib/expiry";

export async function POST(req: NextRequest) {
  // --- Idempotency (bonus) ---
  const idempotencyKey = req.headers.get("Idempotency-Key");
  if (idempotencyKey) {
    const cached = await checkIdempotency(`reserve:${idempotencyKey}`);
    if (cached) return cached;
  }

  // --- Input validation ---
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = CreateReservationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const { productId, warehouseId, quantity } = parsed.data;

  // Release any expired reservations lazily before checking stock
  await releaseExpiredReservations();

  // --- Distributed lock to prevent race conditions ---
  // The lock key is scoped to the specific product+warehouse combo
  const lockKey = `stock:${productId}:${warehouseId}`;
  const acquired = await acquireLock(lockKey, 10);

  if (!acquired) {
    return NextResponse.json(
      { error: "Another reservation is in progress for this item. Please try again." },
      { status: 429 }
    );
  }

  try {
    /**
     * Core reservation logic using a DB transaction with a pessimistic
     * row-level lock (SELECT ... FOR UPDATE). This is the primary guard
     * against race conditions — even if Redis is unavailable, the DB
     * lock ensures exactly one reservation succeeds for the last unit.
     */
    const reservation = await prisma.$transaction(async (tx) => {
      // Lock the stock row for this product+warehouse
      const stocks = await tx.$queryRaw<
        Array<{ id: string; total: number; reserved: number }>
      >`
        SELECT id, total, reserved
        FROM "Stock"
        WHERE "productId" = ${productId}
          AND "warehouseId" = ${warehouseId}
        FOR UPDATE
      `;

      const stock = stocks[0];
      if (!stock) {
        throw { code: "NOT_FOUND", message: "No stock record found for this product/warehouse" };
      }

      const available = stock.total - stock.reserved;
      if (available < quantity) {
        throw {
          code: "INSUFFICIENT_STOCK",
          message: `Only ${available} unit(s) available`,
          available,
        };
      }

      // Increment reserved count
      await tx.$executeRaw`
        UPDATE "Stock"
        SET reserved = reserved + ${quantity}, "updatedAt" = NOW()
        WHERE "productId" = ${productId}
          AND "warehouseId" = ${warehouseId}
      `;

      const expiresAt = new Date(Date.now() + RESERVATION_TTL_MS);

      // Create the reservation record
      const newReservation = await tx.reservation.create({
        data: {
          productId,
          warehouseId,
          quantity,
          status: "PENDING",
          expiresAt,
        },
        include: {
          product: true,
          warehouse: true,
        },
      });

      return newReservation;
    });

    const responseBody = {
      id: reservation.id,
      productId: reservation.productId,
      productName: reservation.product.name,
      warehouseId: reservation.warehouseId,
      warehouseName: reservation.warehouse.name,
      quantity: reservation.quantity,
      status: reservation.status,
      expiresAt: reservation.expiresAt,
      createdAt: reservation.createdAt,
    };

    if (idempotencyKey) {
      await storeIdempotencyRecord(`reserve:${idempotencyKey}`, 201, responseBody);
    }

    return NextResponse.json(responseBody, { status: 201 });
  } catch (err: unknown) {
    const e = err as { code?: string; message?: string; available?: number };
    if (e.code === "INSUFFICIENT_STOCK") {
      return NextResponse.json(
        { error: e.message, available: e.available },
        { status: 409 }
      );
    }
    if (e.code === "NOT_FOUND") {
      return NextResponse.json({ error: e.message }, { status: 404 });
    }
    console.error("Reservation error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  } finally {
    await releaseLock(lockKey);
  }
}
