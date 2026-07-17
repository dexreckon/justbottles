import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  try {
    const bill = await prisma.bill.update({
      where: { id },
      data: { workerCashAlertCleared: true },
    });
    return NextResponse.json(bill);
  } catch {
    return NextResponse.json({ error: "Bill not found" }, { status: 404 });
  }
}
