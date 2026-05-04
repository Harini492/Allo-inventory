"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface ReservationData {
  id: string;
  productId: string;
  productName: string;
  productDescription: string | null;
  productImageUrl: string | null;
  productPrice: number;
  warehouseId: string;
  warehouseName: string;
  warehouseLocation: string;
  quantity: number;
  status: "PENDING" | "CONFIRMED" | "RELEASED";
  expiresAt: string;
  createdAt: string;
}

function formatPrice(price: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(price);
}

function Countdown({ expiresAt, onExpire }: { expiresAt: string; onExpire: () => void }) {
  const [remaining, setRemaining] = useState(() =>
    Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000))
  );

  useEffect(() => {
    if (remaining <= 0) { onExpire(); return; }
    const interval = setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) { clearInterval(interval); onExpire(); return 0; }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [expiresAt, onExpire, remaining]);

  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  const pct = remaining / (10 * 60); // 10-minute window
  const isUrgent = remaining < 60;
  const isWarning = remaining < 180;

  const color = isUrgent ? "#b91c1c" : isWarning ? "#92400e" : "var(--success)";
  const bgColor = isUrgent ? "#fee2e2" : isWarning ? "#fef3c7" : "#d1fae5";

  return (
    <div style={{ textAlign: "center" }}>
      <p style={{ fontSize: 12, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--muted)", marginBottom: 8 }}>
        Hold expires in
      </p>
      <div
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
          padding: "0.5rem 1.25rem",
          borderRadius: 50,
          background: bgColor,
          border: `1.5px solid ${color}30`,
          animation: isUrgent ? "pulse-ring 1.5s ease infinite" : "none",
        }}
      >
        <div
          style={{
            width: 8, height: 8, borderRadius: "50%",
            background: color,
            animation: isUrgent ? "pulse-ring 1s ease infinite" : "none",
          }}
        />
        <span
          style={{
            fontFamily: "'DM Serif Display', serif",
            fontSize: 28,
            color,
            letterSpacing: "0.04em",
          }}
        >
          {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
        </span>
      </div>

      {/* Progress bar */}
      <div
        style={{
          marginTop: 12,
          height: 4,
          background: "var(--border)",
          borderRadius: 2,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${pct * 100}%`,
            background: color,
            transition: "width 1s linear, background 0.5s ease",
            borderRadius: 2,
          }}
        />
      </div>
    </div>
  );
}

function StatusBanner({ status }: { status: ReservationData["status"] }) {
  if (status === "CONFIRMED") {
    return (
      <div
        style={{
          background: "#d1fae5",
          border: "1px solid #6ee7b7",
          borderRadius: 12,
          padding: "1.25rem 1.5rem",
          display: "flex",
          alignItems: "center",
          gap: 12,
          animation: "fadeIn 0.3s ease",
        }}
      >
        <div style={{ fontSize: 28 }}>✅</div>
        <div>
          <div style={{ fontFamily: "'DM Serif Display', serif", fontSize: 18, color: "#065f46" }}>
            Order Confirmed!
          </div>
          <div style={{ fontSize: 14, color: "#047857", marginTop: 2 }}>
            Your purchase is complete. Stock has been permanently allocated.
          </div>
        </div>
      </div>
    );
  }

  if (status === "RELEASED") {
    return (
      <div
        style={{
          background: "#fee2e2",
          border: "1px solid #fca5a5",
          borderRadius: 12,
          padding: "1.25rem 1.5rem",
          display: "flex",
          alignItems: "center",
          gap: 12,
          animation: "fadeIn 0.3s ease",
        }}
      >
        <div style={{ fontSize: 28 }}>🔓</div>
        <div>
          <div style={{ fontFamily: "'DM Serif Display', serif", fontSize: 18, color: "#991b1b" }}>
            Reservation Released
          </div>
          <div style={{ fontSize: 14, color: "#b91c1c", marginTop: 2 }}>
            This hold has been cancelled and stock returned to inventory.
          </div>
        </div>
      </div>
    );
  }

  return null;
}

export function ReservationClient({ reservationId }: { reservationId: string }) {
  const router = useRouter();
  const [reservation, setReservation] = useState<ReservationData | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<"confirm" | "cancel" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);

  const fetchReservation = useCallback(async () => {
    try {
      const res = await fetch(`/api/reservations/${reservationId}`);
      if (!res.ok) {
        setError("Reservation not found.");
        return;
      }
      const data: ReservationData = await res.json();
      setReservation(data);
      if (data.status !== "PENDING") setExpired(false);
    } catch {
      setError("Failed to load reservation.");
    } finally {
      setLoading(false);
    }
  }, [reservationId]);

  useEffect(() => {
    fetchReservation();
  }, [fetchReservation]);

  const handleConfirm = async () => {
    setActionLoading("confirm");
    setError(null);
    try {
      const res = await fetch(`/api/reservations/${reservationId}/confirm`, {
        method: "POST",
      });
      const data = await res.json();
      if (res.status === 410) {
        setError(`⏱ ${data.error} — your reservation expired before payment could be confirmed.`);
        setExpired(true);
        await fetchReservation();
        return;
      }
      if (!res.ok) {
        setError(data.error ?? "Something went wrong");
        return;
      }
      await fetchReservation();
    } catch {
      setError("Network error — please try again.");
    } finally {
      setActionLoading(null);
    }
  };

  const handleCancel = async () => {
    setActionLoading("cancel");
    setError(null);
    try {
      const res = await fetch(`/api/reservations/${reservationId}/release`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Something went wrong");
        return;
      }
      await fetchReservation();
    } catch {
      setError("Network error — please try again.");
    } finally {
      setActionLoading(null);
    }
  };

  const handleExpire = useCallback(() => {
    setExpired(true);
    fetchReservation();
  }, [fetchReservation]);

  if (loading) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--paper)" }}>
        <div style={{ textAlign: "center", color: "var(--muted)" }}>
          <div style={{ fontSize: 32, marginBottom: 12, animation: "fadeIn 0.5s ease infinite alternate" }}>◐</div>
          <p>Loading reservation…</p>
        </div>
      </div>
    );
  }

  if (error && !reservation) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--paper)" }}>
        <div style={{ textAlign: "center", maxWidth: 400, padding: "2rem" }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>⚠️</div>
          <h2 style={{ marginBottom: 8 }}>Something went wrong</h2>
          <p style={{ color: "var(--muted)", marginBottom: 24 }}>{error}</p>
          <Link href="/" style={{ color: "var(--accent)", textDecoration: "none", fontWeight: 600 }}>
            ← Back to products
          </Link>
        </div>
      </div>
    );
  }

  if (!reservation) return null;

  const isPending = reservation.status === "PENDING";
  const isConfirmed = reservation.status === "CONFIRMED";
  const isReleased = reservation.status === "RELEASED";
  const isActive = isPending && !expired;

  return (
    <div style={{ minHeight: "100vh", background: "var(--paper)" }}>

      <main style={{ maxWidth: 800, margin: "0 auto", padding: "2rem 1.5rem" }}>
        {/* Breadcrumb */}
        <Link
          href="/"
          style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "var(--muted)", textDecoration: "none", fontSize: 13, marginBottom: "1.5rem" }}
        >
          ← Back to catalog
        </Link>

        <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: "1.5rem" }}>
          {/* Status banner */}
          {(isConfirmed || isReleased || expired) && (
            <StatusBanner status={expired && isPending ? "RELEASED" : reservation.status} />
          )}

          {/* Error */}
          {error && (
            <div style={{ background: "#fee2e2", border: "1px solid #fca5a5", borderRadius: 10, padding: "1rem 1.25rem", fontSize: 14, color: "#b91c1c", animation: "slideIn 0.2s ease" }}>
              {error}
            </div>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 320px", gap: "1.5rem", alignItems: "start" }}>
            {/* Product card */}
            <div style={{ background: "white", borderRadius: 16, border: "1px solid var(--border)", overflow: "hidden", animation: "fadeIn 0.4s ease" }}>
              {reservation.productImageUrl && (
                <div style={{ paddingTop: "45%", position: "relative", background: "var(--cream)", overflow: "hidden" }}>
                  <img
                    src={reservation.productImageUrl}
                    alt={reservation.productName}
                    style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
                  />
                </div>
              )}
              <div style={{ padding: "1.5rem" }}>
                <h1 style={{ fontSize: 22, color: "var(--ink)", marginBottom: 8 }}>
                  {reservation.productName}
                </h1>
                {reservation.productDescription && (
                  <p style={{ fontSize: 14, color: "var(--muted)", lineHeight: 1.6, marginBottom: 16 }}>
                    {reservation.productDescription}
                  </p>
                )}

                {/* Order details */}
                <div style={{ borderTop: "1px solid var(--border)", paddingTop: 16 }}>
                  {[
                    ["Warehouse", `${reservation.warehouseName} — ${reservation.warehouseLocation}`],
                    ["Quantity", `${reservation.quantity} unit${reservation.quantity !== 1 ? "s" : ""}`],
                    ["Unit price", formatPrice(reservation.productPrice)],
                    ["Total", formatPrice(reservation.productPrice * reservation.quantity)],
                    ["Reservation ID", reservation.id.slice(0, 12) + "…"],
                  ].map(([label, value]) => (
                    <div key={label} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid var(--cream)" }}>
                      <span style={{ fontSize: 13, color: "var(--muted)" }}>{label}</span>
                      <span style={{ fontSize: 13, fontWeight: 500, color: "var(--ink)", textAlign: "right", maxWidth: "60%" }}>{value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Actions sidebar */}
            <div style={{ display: "flex", flexDirection: "column", gap: "1rem", animation: "fadeIn 0.4s 0.1s ease both" }}>
              {/* Countdown (only for active reservations) */}
              {isActive && (
                <div style={{ background: "white", borderRadius: 16, border: "1px solid var(--border)", padding: "1.5rem" }}>
                  <Countdown expiresAt={reservation.expiresAt} onExpire={handleExpire} />
                </div>
              )}

              {/* Expired notice */}
              {expired && isPending && (
                <div style={{ background: "#fee2e2", borderRadius: 16, border: "1px solid #fca5a5", padding: "1.25rem", textAlign: "center" }}>
                  <div style={{ fontSize: 24, marginBottom: 6 }}>⏱</div>
                  <p style={{ fontSize: 14, color: "#b91c1c", fontWeight: 500 }}>Hold expired</p>
                  <p style={{ fontSize: 12, color: "#dc2626", marginTop: 4 }}>Stock has been returned to inventory.</p>
                </div>
              )}

              {/* Action buttons */}
              {isActive && (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  <button
                    onClick={handleConfirm}
                    disabled={!!actionLoading}
                    style={{
                      padding: "0.9rem 1.5rem",
                      borderRadius: 12,
                      border: "none",
                      background: actionLoading === "confirm" ? "var(--border)" : "var(--accent)",
                      color: "white",
                      cursor: actionLoading ? "not-allowed" : "pointer",
                      fontSize: 16,
                      fontWeight: 700,
                      fontFamily: "'DM Sans', sans-serif",
                      transition: "background 0.15s",
                      width: "100%",
                    }}
                    onMouseEnter={(e) => { if (!actionLoading) (e.currentTarget as HTMLElement).style.background = "var(--accent-dark)"; }}
                    onMouseLeave={(e) => { if (!actionLoading) (e.currentTarget as HTMLElement).style.background = "var(--accent)"; }}
                  >
                    {actionLoading === "confirm" ? "Processing…" : "✓ Confirm Purchase"}
                  </button>

                  <button
                    onClick={handleCancel}
                    disabled={!!actionLoading}
                    style={{
                      padding: "0.75rem 1.5rem",
                      borderRadius: 12,
                      border: "1.5px solid var(--border)",
                      background: "white",
                      color: "var(--muted)",
                      cursor: actionLoading ? "not-allowed" : "pointer",
                      fontSize: 14,
                      fontFamily: "'DM Sans', sans-serif",
                      width: "100%",
                      transition: "border-color 0.15s, color 0.15s",
                    }}
                    onMouseEnter={(e) => { if (!actionLoading) { (e.currentTarget as HTMLElement).style.borderColor = "#b91c1c"; (e.currentTarget as HTMLElement).style.color = "#b91c1c"; } }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "var(--border)"; (e.currentTarget as HTMLElement).style.color = "var(--muted)"; }}
                  >
                    {actionLoading === "cancel" ? "Cancelling…" : "Cancel reservation"}
                  </button>
                </div>
              )}

              {/* Post-action CTA */}
              {(isConfirmed || isReleased || (expired && !isPending)) && (
                <Link
                  href="/"
                  style={{
                    display: "block",
                    padding: "0.9rem 1.5rem",
                    borderRadius: 12,
                    background: "var(--ink)",
                    color: "var(--paper)",
                    textDecoration: "none",
                    textAlign: "center",
                    fontSize: 15,
                    fontWeight: 600,
                  }}
                >
                  ← Back to catalog
                </Link>
              )}

              {/* Info box */}
              {isActive && (
                <div style={{ background: "var(--cream)", borderRadius: 12, padding: "1rem 1.25rem", fontSize: 12, color: "var(--muted)", lineHeight: 1.6 }}>
                  <p>🔒 <strong>Secure hold</strong> — these units are reserved for you until the timer expires.</p>
                  <p style={{ marginTop: 6 }}>If you don't confirm, stock will automatically return to the catalog.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
