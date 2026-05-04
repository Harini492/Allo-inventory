import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkIdempotency, storeIdempotencyRecord } from "@/lib/idempotency";

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { id } = params;

  // --- Idempotency (bonus) ---
  const idempotencyKey = req.headers.get("Idempotency-Key");
  if (idempotencyKey) {
    const cached = await checkIdempotency(`confirm:${idempotencyKey}`);
    if (cached) return cached;
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      // Lock the reservation row
      const reservations = await tx.$queryRaw<
        Array<{
          id: string;
          status: string;
          expiresAt: Date;
          productId: string;
          warehouseId: string;
          quantity: number;
        }>
      >`
        SELECT id, status, "expiresAt", "productId", "warehouseId", quantity
        FROM "Reservation"
        WHERE id = ${id}
        FOR UPDATE
      `;

      const reservation = reservations[0];
      if (!reservation) {
        throw { code: "NOT_FOUND" };
      }

      if (reservation.status === "CONFIRMED") {
        return { alreadyConfirmed: true, reservation };
      }

      if (reservation.status === "RELEASED") {
        throw { code: "GONE", message: "Reservation has already been released" };
      }

      // Check expiry
      if (new Date(reservation.expiresAt) < new Date()) {
        // Auto-release
        await tx.$executeRaw`
          UPDATE "Reservation" SET status = 'RELEASED', "updatedAt" = NOW()
          WHERE id = ${id}
        `;
        await tx.$executeRaw`
          UPDATE "Stock"
          SET reserved = GREATEST(0, reserved - ${reservation.quantity}), "updatedAt" = NOW()
          WHERE "productId" = ${reservation.productId}
            AND "warehouseId" = ${reservation.warehouseId}
        `;
        throw { code: "GONE", message: "Reservation has expired" };
      }

      // Confirm: decrement total stock, clear reserved count
      await tx.$executeRaw`
        UPDATE "Stock"
        SET
          total = GREATEST(0, total - ${reservation.quantity}),
          reserved = GREATEST(0, reserved - ${reservation.quantity}),
          "updatedAt" = NOW()
        WHERE "productId" = ${reservation.productId}
          AND "warehouseId" = ${reservation.warehouseId}
      `;

      const updated = await tx.reservation.update({
        where: { id },
        data: { status: "CONFIRMED" },
        include: { product: true, warehouse: true },
      });

      return { alreadyConfirmed: false, reservation: updated };
    });

    const responseBody = {
      id: result.reservation.id,
      status: "CONFIRMED",
      message: "Reservation confirmed. Order placed successfully.",
    };

    if (idempotencyKey) {
      await storeIdempotencyRecord(`confirm:${idempotencyKey}`, 200, responseBody);
    }

    return NextResponse.json(responseBody);
  } catch (err: unknown) {
    const e = err as { code?: string; message?: string };
    if (e.code === "NOT_FOUND") {
      return NextResponse.json({ error: "Reservation not found" }, { status: 404 });
    }
    if (e.code === "GONE") {
      return NextResponse.json({ error: e.message }, { status: 410 });
    }
    console.error("Confirm error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
