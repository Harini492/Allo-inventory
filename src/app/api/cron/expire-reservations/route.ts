import { NextRequest, NextResponse } from "next/server";
import { releaseExpiredReservations } from "@/lib/expiry";

// This route is called by Vercel Cron every minute.
// In vercel.json: { "crons": [{ "path": "/api/cron/expire-reservations", "schedule": "* * * * *" }] }
export async function GET(req: NextRequest) {
  // Optional: protect with a shared secret
  const cronSecret = req.headers.get("x-cron-secret");
  if (
    process.env.CRON_SECRET &&
    cronSecret !== process.env.CRON_SECRET
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const released = await releaseExpiredReservations();
  return NextResponse.json({ released, timestamp: new Date().toISOString() });
}
