import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveWorkerSession } from "@/lib/session";

export async function POST(req: Request) {
  const { session, error } = await requireActiveWorkerSession();
  if (error) return error;

  const body = await req.json().catch(() => null);
  const productId = body?.productId as string | undefined;
  const quantity = Number(body?.quantity);

  if (!productId || !Number.isFinite(quantity) || quantity <= 0) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  try {
    const log = await prisma.productionLog.create({
      data: {
        productId,
        quantity,
        workerId: session.user.id,
      },
    });
    return NextResponse.json(log, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to save production log" }, { status: 400 });
  }
}
