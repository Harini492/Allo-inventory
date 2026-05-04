import { prisma } from "./prisma";

/**
 * Release all expired PENDING reservations and return their stock.
 * This can be called:
 *   1. As a cron job (e.g. Vercel Cron hitting /api/cron/expire-reservations)
 *   2. Lazily on every read of stock levels
 *   3. As a background task after each reservation creation
 */
export async function releaseExpiredReservations(): Promise<number> {
  const now = new Date();

  // Find all expired pending reservations
  const expired = await prisma.reservation.findMany({
    where: {
      status: "PENDING",
      expiresAt: { lt: now },
    },
    select: {
      id: true,
      productId: true,
      warehouseId: true,
      quantity: true,
    },
  });

  if (expired.length === 0) return 0;

  // Process each in a transaction to safely return stock
  await prisma.$transaction(async (tx) => {
    for (const r of expired) {
      await tx.$executeRaw`
        UPDATE "Reservation" SET status = 'RELEASED', "updatedAt" = NOW()
        WHERE id = ${r.id} AND status = 'PENDING' AND "expiresAt" < NOW()
      `;
      await tx.$executeRaw`
        UPDATE "Stock"
        SET reserved = GREATEST(0, reserved - ${r.quantity}), "updatedAt" = NOW()
        WHERE "productId" = ${r.productId} AND "warehouseId" = ${r.warehouseId}
      `;
    }
  });

  return expired.length;
}
