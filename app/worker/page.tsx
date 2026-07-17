import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import WorkerApp from "@/components/worker/WorkerApp";

export default async function WorkerPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const products = await prisma.product.findMany({
    where: { isActive: true },
    orderBy: [{ size: "asc" }, { style: "asc" }, { type: "asc" }],
  });

  return <WorkerApp workerName={session.user.name ?? "Worker"} products={products} />;
}
