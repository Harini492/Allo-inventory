import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database...");

  // Clean existing data
  await prisma.reservation.deleteMany();
  await prisma.stock.deleteMany();
  await prisma.product.deleteMany();
  await prisma.warehouse.deleteMany();

  // Create warehouses
  const warehouses = await Promise.all([
    prisma.warehouse.create({
      data: { name: "Mumbai Central", location: "Mumbai, Maharashtra" },
    }),
    prisma.warehouse.create({
      data: { name: "Delhi Hub", location: "New Delhi, Delhi" },
    }),
    prisma.warehouse.create({
      data: { name: "Bangalore South", location: "Bangalore, Karnataka" },
    }),
  ]);

  // Create products
  const products = await Promise.all([
    prisma.product.create({
      data: {
        name: "Wireless Noise-Cancelling Headphones",
        description:
          "Premium over-ear headphones with 40hr battery life and adaptive ANC.",
        price: 12999,
        imageUrl: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400",
      },
    }),
    prisma.product.create({
      data: {
        name: "Mechanical Keyboard TKL",
        description:
          "Tenkeyless mechanical keyboard with Cherry MX switches and RGB backlighting.",
        price: 7499,
        imageUrl: "https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=400",
      },
    }),
    prisma.product.create({
      data: {
        name: "Ergonomic Office Chair",
        description:
          "Lumbar support mesh chair with adjustable armrests and 5-year warranty.",
        price: 24999,
        imageUrl: "https://images.unsplash.com/photo-1541558869434-2840d308329a?w=400",
      },
    }),
    prisma.product.create({
      data: {
        name: "27-inch 4K Monitor",
        description: "IPS panel, 144Hz refresh rate, HDR400, USB-C with 90W PD.",
        price: 34999,
        imageUrl: "https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=400",
      },
    }),
    prisma.product.create({
      data: {
        name: "USB-C Hub 12-in-1",
        description:
          "Dual HDMI, 3x USB-A, SD card reader, Gigabit Ethernet, and 100W PD passthrough.",
        price: 3299,
        imageUrl: "https://images.unsplash.com/photo-1625842268584-8f3296236761?w=400",
      },
    }),
  ]);

  // Create stock levels
  const stockData = [
    // Headphones
    { productId: products[0].id, warehouseId: warehouses[0].id, total: 50, reserved: 0 },
    { productId: products[0].id, warehouseId: warehouses[1].id, total: 30, reserved: 0 },
    { productId: products[0].id, warehouseId: warehouses[2].id, total: 1, reserved: 0 }, // scarce!
    // Keyboard
    { productId: products[1].id, warehouseId: warehouses[0].id, total: 100, reserved: 0 },
    { productId: products[1].id, warehouseId: warehouses[2].id, total: 75, reserved: 0 },
    // Chair
    { productId: products[2].id, warehouseId: warehouses[1].id, total: 15, reserved: 0 },
    { productId: products[2].id, warehouseId: warehouses[2].id, total: 8, reserved: 0 },
    // Monitor
    { productId: products[3].id, warehouseId: warehouses[0].id, total: 20, reserved: 0 },
    { productId: products[3].id, warehouseId: warehouses[1].id, total: 12, reserved: 0 },
    // USB Hub
    { productId: products[4].id, warehouseId: warehouses[0].id, total: 200, reserved: 0 },
    { productId: products[4].id, warehouseId: warehouses[1].id, total: 150, reserved: 0 },
    { productId: products[4].id, warehouseId: warehouses[2].id, total: 120, reserved: 0 },
  ];

  for (const stock of stockData) {
    await prisma.stock.create({ data: stock });
  }

  console.log("✅ Database seeded successfully!");
  console.log(`   ${warehouses.length} warehouses`);
  console.log(`   ${products.length} products`);
  console.log(`   ${stockData.length} stock records`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
