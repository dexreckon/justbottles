import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export async function PATCH(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const addOnPrice = Number(body?.addOnPrice);

  if (!Number.isFinite(addOnPrice) || addOnPrice < 0) {
    return NextResponse.json({ error: "Invalid add-on price" }, { status: 400 });
  }

  const settings = await prisma.handleCapSettings.upsert({
    where: { id: "singleton" },
    update: { addOnPrice },
    create: { id: "singleton", addOnPrice },
  });

  return NextResponse.json(settings);
}
