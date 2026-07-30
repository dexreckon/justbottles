import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const groups = await prisma.balanceGroup.findMany({
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, createdAt: true, bills: { select: { id: true } } },
  });

  return NextResponse.json(
    groups.map((g) => ({
      id: g.id,
      name: g.name,
      createdAt: g.createdAt,
      billIds: g.bills.map((b) => b.id),
    }))
  );
}

export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const name = (body?.name as string | undefined)?.trim();
  if (!name) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }

  const group = await prisma.balanceGroup.create({ data: { name } });
  return NextResponse.json({ ...group, billIds: [] }, { status: 201 });
}
