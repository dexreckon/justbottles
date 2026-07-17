import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const adminPasswordHash = await bcrypt.hash("admin123", 10);
  const workerPasswordHash = await bcrypt.hash("worker123", 10);

  await prisma.user.upsert({
    where: { username: "admin" },
    update: {},
    create: {
      name: "Owner",
      username: "admin",
      passwordHash: adminPasswordHash,
      role: "ADMIN",
    },
  });

  await prisma.user.upsert({
    where: { username: "worker1" },
    update: {},
    create: {
      name: "Worker",
      username: "worker1",
      passwordHash: workerPasswordHash,
      role: "WORKER",
    },
  });

  const products: { size: string; style: string | null; type: string }[] = [
    { size: "500ml", style: "Dasani", type: "Mix" },
    { size: "500ml", style: "Dasani", type: "Pure" },
    { size: "500ml", style: "Purifine", type: "Mix" },
    { size: "500ml", style: "Purifine", type: "Pure" },
    { size: "1.5L", style: "Dasani", type: "Mix" },
    { size: "1.5L", style: "Dasani", type: "Pure" },
    { size: "1.5L", style: "Purifine", type: "Mix" },
    { size: "1.5L", style: "Purifine", type: "Pure" },
    { size: "6L", style: null, type: "Mix" },
    { size: "6L", style: null, type: "Pure" },
  ];

  for (const p of products) {
    const existing = await prisma.product.findFirst({
      where: { size: p.size, style: p.style, type: p.type },
    });
    if (!existing) {
      await prisma.product.create({
        data: { ...p, pricePerUnit: 0 },
      });
    }
  }

  console.log("Seed complete: admin/admin123, worker1/worker123, 10 products");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
