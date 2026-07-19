import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { parseDateRange } from "@/lib/date-range";

export async function DELETE(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const range = parseDateRange(req.url);
  if (!range) return NextResponse.json({ error: "Invalid date range" }, { status: 400 });

  const result = await prisma.productionLog.deleteMany({
    where: { date: { gte: range.startDate, lte: range.endDate } },
  });

  return NextResponse.json({ deletedCount: result.count, skippedCount: 0 });
}
