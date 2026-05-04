"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Product } from "@/app/page";

function formatPrice(price: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(price);
}

function StockBadge({ available }: { available: number }) {
  if (available === 0)
    return (
      <span
        style={{
          display: "inline-block",
          padding: "2px 8px",
          borderRadius: 4,
          fontSize: 11,
          fontWeight: 600,
          background: "#fee2e2",
          color: "#b91c1c",
          letterSpacing: "0.05em",
        }}
      >
        Out of stock
      </span>
    );
  if (available <= 5)
    return (
      <span
        style={{
          display: "inline-block",
          padding: "2px 8px",
          borderRadius: 4,
          fontSize: 11,
          fontWeight: 600,
          background: "#fef3c7",
          color: "#92400e",
          letterSpacing: "0.05em",
        }}
      >
        Only {available} left
      </span>
    );
  return (
    <span
      style={{
        display: "inline-block",
        padding: "2px 8px",
        borderRadius: 4,
        fontSize: 11,
        fontWeight: 600,
        background: "#d1fae5",
        color: "#065f46",
        letterSpacing: "0.05em",
      }}
    >
      {available} available
    </span>
  );
}

function ReserveModal({
  product,
  onClose,
}: {
  product: Product;
  onClose: () => void;
}) {
  const router = useRouter();
  const [selectedWarehouseId, setSelectedWarehouseId] = useState(
    product.warehouses.find((w) => w.available > 0)?.warehouseId ?? ""
  );
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedWarehouse = product.warehouses.find(
    (w) => w.warehouseId === selectedWarehouseId
  );

  async function handleReserve() {
    if (!selectedWarehouseId) return;
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          warehouseId: selectedWarehouseId,
          quantity,
        }),
      });

      const data = await res.json();

      if (res.status === 409) {
        setError(`Not enough stock: ${data.error}. Available: ${data.available ?? 0}`);
        return;
      }
      if (!res.ok) {
        setError(data.error ?? "Something went wrong");
        return;
      }

      router.push(`/reservation/${data.id}`);
    } catch {
      setError("Network error — please try again");
    } finally {
      setLoading(false);
    }
  }

  const maxQty = selectedWarehouse?.available ?? 0;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(26,23,20,0.6)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 50,
        padding: "1rem",
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: "var(--paper)",
          borderRadius: 16,
          width: "100%",
          maxWidth: 480,
          padding: "2rem",
          boxShadow: "0 24px 64px rgba(26,23,20,0.25)",
          animation: "fadeIn 0.2s ease",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "1.5rem" }}>
          <div>
            <p style={{ fontSize: 12, color: "var(--accent)", letterSpacing: "0.08em", textTransform: "uppercase", fontWeight: 600, marginBottom: 4 }}>
              Reserve item
            </p>
            <h2 style={{ fontSize: 22, color: "var(--ink)", lineHeight: 1.2 }}>
              {product.name}
            </h2>
          </div>
          <button
            onClick={onClose}
            style={{
              border: "none",
              background: "var(--cream)",
              borderRadius: 8,
              width: 32,
              height: 32,
              cursor: "pointer",
              fontSize: 16,
              color: "var(--muted)",
              flexShrink: 0,
            }}
          >
            ✕
          </button>
        </div>

        {/* Price */}
        <div
          style={{
            background: "var(--cream)",
            borderRadius: 10,
            padding: "1rem",
            marginBottom: "1.5rem",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span style={{ color: "var(--muted)", fontSize: 14 }}>Price per unit</span>
          <span style={{ fontFamily: "'DM Serif Display', serif", fontSize: 22, color: "var(--ink)" }}>
            {formatPrice(product.price)}
          </span>
        </div>

        {/* Warehouse selector */}
        <div style={{ marginBottom: "1.25rem" }}>
          <label style={{ display: "block", fontSize: 13, fontWeight: 500, color: "var(--muted)", marginBottom: 8, letterSpacing: "0.04em" }}>
            Warehouse
          </label>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {product.warehouses.map((w) => (
              <label
                key={w.warehouseId}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "0.75rem 1rem",
                  borderRadius: 10,
                  border: `1.5px solid ${selectedWarehouseId === w.warehouseId ? "var(--accent)" : "var(--border)"}`,
                  background: selectedWarehouseId === w.warehouseId ? "#fdf0ed" : "white",
                  cursor: w.available > 0 ? "pointer" : "not-allowed",
                  opacity: w.available === 0 ? 0.5 : 1,
                  transition: "all 0.15s ease",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <input
                    type="radio"
                    name="warehouse"
                    value={w.warehouseId}
                    disabled={w.available === 0}
                    checked={selectedWarehouseId === w.warehouseId}
                    onChange={() => {
                      setSelectedWarehouseId(w.warehouseId);
                      setQuantity(1);
                    }}
                    style={{ accentColor: "var(--accent)" }}
                  />
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 500, color: "var(--ink)" }}>{w.warehouseName}</div>
                    <div style={{ fontSize: 12, color: "var(--muted)" }}>{w.location}</div>
                  </div>
                </div>
                <StockBadge available={w.available} />
              </label>
            ))}
          </div>
        </div>

        {/* Quantity */}
        <div style={{ marginBottom: "1.5rem" }}>
          <label style={{ display: "block", fontSize: 13, fontWeight: 500, color: "var(--muted)", marginBottom: 8, letterSpacing: "0.04em" }}>
            Quantity
          </label>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button
              onClick={() => setQuantity(Math.max(1, quantity - 1))}
              disabled={quantity <= 1}
              style={{
                width: 36, height: 36, borderRadius: 8,
                border: "1.5px solid var(--border)",
                background: "white", cursor: "pointer",
                fontSize: 18, color: "var(--ink)",
                opacity: quantity <= 1 ? 0.4 : 1,
              }}
            >
              −
            </button>
            <span style={{ fontSize: 18, fontWeight: 600, minWidth: 24, textAlign: "center" }}>{quantity}</span>
            <button
              onClick={() => setQuantity(Math.min(maxQty, quantity + 1))}
              disabled={quantity >= maxQty}
              style={{
                width: 36, height: 36, borderRadius: 8,
                border: "1.5px solid var(--border)",
                background: "white", cursor: "pointer",
                fontSize: 18, color: "var(--ink)",
                opacity: quantity >= maxQty ? 0.4 : 1,
              }}
            >
              +
            </button>
          </div>
        </div>

        {error && (
          <div
            style={{
              background: "#fee2e2",
              border: "1px solid #fca5a5",
              borderRadius: 8,
              padding: "0.75rem 1rem",
              marginBottom: "1rem",
              fontSize: 14,
              color: "#b91c1c",
            }}
          >
            ⚠ {error}
          </div>
        )}

        <div style={{ display: "flex", gap: 10 }}>
          <button
            onClick={onClose}
            style={{
              flex: 1, padding: "0.75rem",
              borderRadius: 10, border: "1.5px solid var(--border)",
              background: "white", cursor: "pointer",
              fontSize: 15, color: "var(--muted)",
              fontFamily: "'DM Sans', sans-serif",
            }}
          >
            Cancel
          </button>
          <button
            onClick={handleReserve}
            disabled={loading || !selectedWarehouseId || maxQty === 0}
            style={{
              flex: 2, padding: "0.75rem",
              borderRadius: 10, border: "none",
              background: loading || maxQty === 0 ? "var(--border)" : "var(--accent)",
              color: "white", cursor: loading || maxQty === 0 ? "not-allowed" : "pointer",
              fontSize: 15, fontWeight: 600,
              fontFamily: "'DM Sans', sans-serif",
              transition: "background 0.15s ease",
            }}
          >
            {loading ? "Reserving…" : `Reserve ${quantity > 1 ? `${quantity} units` : "item"} — ${formatPrice(product.price * quantity)}`}
          </button>
        </div>

        <p style={{ textAlign: "center", fontSize: 12, color: "var(--muted)", marginTop: "1rem" }}>
          Hold expires in 10 minutes if not confirmed
        </p>
      </div>
    </div>
  );
}

function ProductCard({ product, index }: { product: Product; index: number }) {
  const [showModal, setShowModal] = useState(false);
  const totalAvailable = product.warehouses.reduce((s, w) => s + w.available, 0);

  return (
    <>
      <article
        className={`animate-fade-in stagger-${Math.min(index + 1, 5)}`}
        style={{
          background: "white",
          borderRadius: 16,
          border: "1px solid var(--border)",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          transition: "transform 0.2s ease, box-shadow 0.2s ease",
        }}
        onMouseEnter={(e) => {
          (e.currentTarget as HTMLElement).style.transform = "translateY(-4px)";
          (e.currentTarget as HTMLElement).style.boxShadow = "0 12px 32px rgba(26,23,20,0.12)";
        }}
        onMouseLeave={(e) => {
          (e.currentTarget as HTMLElement).style.transform = "translateY(0)";
          (e.currentTarget as HTMLElement).style.boxShadow = "none";
        }}
      >
        {/* Image */}
        {product.imageUrl && (
          <div style={{ position: "relative", paddingTop: "56%", overflow: "hidden", background: "var(--cream)" }}>
            <img
              src={product.imageUrl}
              alt={product.name}
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                objectFit: "cover",
              }}
            />
          </div>
        )}

        <div style={{ padding: "1.25rem", flex: 1, display: "flex", flexDirection: "column" }}>
          <h2 style={{ fontSize: 17, fontFamily: "'DM Serif Display', serif", color: "var(--ink)", marginBottom: 6 }}>
            {product.name}
          </h2>
          {product.description && (
            <p style={{ fontSize: 13, color: "var(--muted)", lineHeight: 1.5, marginBottom: 12, flex: 1 }}>
              {product.description}
            </p>
          )}

          {/* Warehouse stock */}
          <div style={{ marginBottom: 16 }}>
            {product.warehouses.map((w) => (
              <div
                key={w.warehouseId}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "6px 0",
                  borderBottom: "1px solid var(--border)",
                }}
              >
                <span style={{ fontSize: 12, color: "var(--muted)" }}>
                  📦 {w.warehouseName}
                </span>
                <StockBadge available={w.available} />
              </div>
            ))}
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontFamily: "'DM Serif Display', serif", fontSize: 20, color: "var(--ink)" }}>
              {new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(product.price)}
            </span>
            <button
              onClick={() => setShowModal(true)}
              disabled={totalAvailable === 0}
              style={{
                padding: "0.5rem 1.25rem",
                borderRadius: 8,
                border: "none",
                background: totalAvailable === 0 ? "var(--border)" : "var(--accent)",
                color: "white",
                cursor: totalAvailable === 0 ? "not-allowed" : "pointer",
                fontSize: 14,
                fontWeight: 600,
                fontFamily: "'DM Sans', sans-serif",
                transition: "background 0.15s ease",
              }}
              onMouseEnter={(e) => {
                if (totalAvailable > 0)
                  (e.currentTarget as HTMLElement).style.background = "var(--accent-dark)";
              }}
              onMouseLeave={(e) => {
                if (totalAvailable > 0)
                  (e.currentTarget as HTMLElement).style.background = "var(--accent)";
              }}
            >
              {totalAvailable === 0 ? "Sold out" : "Reserve"}
            </button>
          </div>
        </div>
      </article>

      {showModal && (
        <ReserveModal product={product} onClose={() => setShowModal(false)} />
      )}
    </>
  );
}

export function ProductGrid({ products }: { products: Product[] }) {
  if (products.length === 0) {
    return (
      <div style={{ textAlign: "center", padding: "4rem", color: "var(--muted)" }}>
        <p style={{ fontSize: 18 }}>No products available.</p>
      </div>
    );
  }

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
        gap: "1.5rem",
      }}
    >
      {products.map((product, i) => (
        <ProductCard key={product.id} product={product} index={i} />
      ))}
    </div>
  );
}
