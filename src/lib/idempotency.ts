import { prisma } from "./prisma";
import { NextResponse } from "next/server";

const IDEMPOTENCY_TTL_HOURS = 24;

/**
 * Check if an idempotency key has already been used.
 * If so, return the cached response. Otherwise, return null.
 */
export async function checkIdempotency(key: string): Promise<NextResponse | null> {
  try {
    const record = await prisma.idempotencyRecord.findUnique({
      where: { key },
    });
    if (!record) return null;
    if (record.expiresAt < new Date()) {
      await prisma.idempotencyRecord.delete({ where: { key } });
      return null;
    }
    return NextResponse.json(record.body, { status: record.statusCode });
  } catch {
    return null;
  }
}

/**
 * Store an idempotency record for a given key.
 */
export async function storeIdempotencyRecord(
  key: string,
  statusCode: number,
  body: unknown
): Promise<void> {
  const expiresAt = new Date(Date.now() + IDEMPOTENCY_TTL_HOURS * 60 * 60 * 1000);
  try {
    await prisma.idempotencyRecord.upsert({
      where: { key },
      create: { key, statusCode, body: body as object, expiresAt },
      update: { statusCode, body: body as object, expiresAt },
    });
  } catch {
    // Non-fatal — idempotency is a best-effort bonus feature
  }
}
