import { ProductGrid } from "@/components/ProductGrid";
import { prisma } from "@/lib/prisma";
import { releaseExpiredReservations } from "@/lib/expiry";

export const revalidate = 0;

interface ProductWarehouse {
  warehouseId: string;
  warehouseName: string;
  location: string;
  total: number;
  reserved: number;
  available: number;
}

export interface Product {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  price: number;
  warehouses: ProductWarehouse[];
}

async function getProducts(): Promise<Product[]> {
  // In Next.js Server Components, calling your database logic directly
  // is more reliable than fetching your own internal API route.
  // This avoids issues with baseUrl configurations and network overhead.
  try {
    await releaseExpiredReservations();

    const products = await prisma.product.findMany({
      include: {
        stocks: {
          include: {
            warehouse: true,
          },
        },
      },
      orderBy: {
        createdAt: "asc",
      },
    });

    return products.map((product) => ({
      id: product.id,
      name: product.name,
      description: product.description,
      imageUrl: product.imageUrl,
      price: product.price,
      warehouses: product.stocks.map((stock) => ({
        warehouseId: stock.warehouseId,
        warehouseName: stock.warehouse.name,
        location: stock.warehouse.location,
        total: stock.total,
        reserved: stock.reserved,
        available: stock.total - stock.reserved,
      })),
    }));
  } catch (error) {
    console.error("Database connection error in getProducts:", error);
    throw new Error("Failed to load products from database. Please check your connection.");
  }
}

export default async function HomePage() {
  const products = await getProducts();

  return (
    <main>
      {/* Hero */}
      <section
        style={{
          borderBottom: "1px solid var(--border)",
          padding: "3rem 2rem 2.5rem",
          background: "var(--cream)",
        }}
      >
        <div style={{ maxWidth: 1200, margin: "0 auto" }}>
          <p
            style={{
              fontSize: 12,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: "var(--accent)",
              fontWeight: 500,
              marginBottom: 8,
            }}
          >
            Multi-warehouse catalog
          </p>
          <h1 style={{ fontSize: "clamp(2rem, 5vw, 3.5rem)", lineHeight: 1.1, color: "var(--ink)" }}>
            Available Products
          </h1>
          <p style={{ marginTop: 12, color: "var(--muted)", fontSize: 16, maxWidth: 520 }}>
            Reserve your items to hold stock for 10 minutes while you complete checkout.
          </p>
        </div>
      </section>

      {/* Products */}
      <section style={{ padding: "3rem 2rem", maxWidth: 1200, margin: "0 auto" }}>
        <ProductGrid products={products} />
      </section>
    </main>
  );
}
