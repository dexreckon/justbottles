import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

type CartItemInput = {
  productId: string;
  quantity: number;
  pricePerUnit: number;
};

const PAYMENT_METHODS = ["CASH", "ONLINE", "PARTIAL"] as const;

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const customerName = (body?.customerName as string | undefined)?.trim();
  const paymentMethod = body?.paymentMethod as string | undefined;
  const items = body?.items as CartItemInput[] | undefined;

  if (!customerName) {
    return NextResponse.json({ error: "Customer name is required" }, { status: 400 });
  }
  if (!paymentMethod || !PAYMENT_METHODS.includes(paymentMethod as (typeof PAYMENT_METHODS)[number])) {
    return NextResponse.json({ error: "Invalid payment method" }, { status: 400 });
  }
  if (!Array.isArray(items) || items.length === 0) {
    return NextResponse.json({ error: "Cart is empty" }, { status: 400 });
  }
  for (const item of items) {
    if (
      !item.productId ||
      !Number.isFinite(item.quantity) ||
      item.quantity <= 0 ||
      !Number.isFinite(item.pricePerUnit) ||
      item.pricePerUnit < 0
    ) {
      return NextResponse.json({ error: "Invalid cart item" }, { status: 400 });
    }
  }

  const totalAmount = items.reduce((sum, i) => sum + i.quantity * i.pricePerUnit, 0);
  const rawPaid = Number(body?.amountPaid);
  const amountPaid =
    paymentMethod === "CASH" || paymentMethod === "ONLINE"
      ? totalAmount
      : Math.min(Math.max(Number.isFinite(rawPaid) ? rawPaid : 0, 0), totalAmount);
  const balanceDue = Math.max(totalAmount - amountPaid, 0);
  const workerCashAlert = paymentMethod === "CASH" || paymentMethod === "PARTIAL";

  try {
    const bill = await prisma.$transaction(async (tx) => {
      const createdBill = await tx.bill.create({
        data: {
          customerName,
          paymentMethod: paymentMethod as "CASH" | "ONLINE" | "PARTIAL",
          totalAmount,
          amountPaid,
          balanceDue,
          workerCashAlert,
          workerId: session.user.id,
          items: {
            create: items.map((i) => ({
              productId: i.productId,
              quantity: i.quantity,
              pricePerUnit: i.pricePerUnit,
              subtotal: i.quantity * i.pricePerUnit,
            })),
          },
        },
        include: { items: true },
      });

      await tx.customerBalance.upsert({
        where: { customerName },
        update: {
          totalBilled: { increment: totalAmount },
          totalPaid: { increment: amountPaid },
          balanceDue: { increment: balanceDue },
        },
        create: {
          customerName,
          totalBilled: totalAmount,
          totalPaid: amountPaid,
          balanceDue,
        },
      });

      return createdBill;
    });

    return NextResponse.json(bill, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create sale" }, { status: 400 });
  }
}
