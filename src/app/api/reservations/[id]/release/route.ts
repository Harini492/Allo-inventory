import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { id } = params;

  try {
    await prisma.$transaction(async (tx) => {
      const reservations = await tx.$queryRaw<
        Array<{
          id: string;
          status: string;
          productId: string;
          warehouseId: string;
          quantity: number;
        }>
      >`
        SELECT id, status, "productId", "warehouseId", quantity
        FROM "Reservation"
        WHERE id = ${id}
        FOR UPDATE
      `;

      const reservation = reservations[0];
      if (!reservation) {
        throw { code: "NOT_FOUND" };
      }

      if (reservation.status !== "PENDING") {
        // Already released or confirmed — idempotent, do nothing
        return;
      }

      await tx.$executeRaw`
        UPDATE "Reservation" SET status = 'RELEASED', "updatedAt" = NOW()
        WHERE id = ${id} AND status = 'PENDING'
      `;

      await tx.$executeRaw`
        UPDATE "Stock"
        SET reserved = GREATEST(0, reserved - ${reservation.quantity}), "updatedAt" = NOW()
        WHERE "productId" = ${reservation.productId}
          AND "warehouseId" = ${reservation.warehouseId}
      `;
    });

    return NextResponse.json({ id, status: "RELEASED", message: "Reservation released." });
  } catch (err: unknown) {
    const e = err as { code?: string };
    if (e.code === "NOT_FOUND") {
      return NextResponse.json({ error: "Reservation not found" }, { status: 404 });
    }
    console.error("Release error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
