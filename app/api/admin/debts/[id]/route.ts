import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  const debt = await prisma.debt.findUnique({ where: { id } });
  if (!debt) {
    return NextResponse.json({ error: "Debt not found" }, { status: 404 });
  }

  await prisma.$transaction([
    prisma.debtRepayment.deleteMany({ where: { debtId: id } }),
    prisma.debt.delete({ where: { id } }),
  ]);

  return NextResponse.json({ success: true });
}
