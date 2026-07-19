import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { productLabel } from "@/lib/product-label";
import { sendSaleNotificationEmail } from "@/lib/email";
import { requireActiveWorkerSession } from "@/lib/session";

type CartItemInput = {
  productId: string;
  quantity: number;
  pricePerUnit: number;
  hasHandleCap?: boolean;
  handleCapPrice?: number;
};

const PAYMENT_METHODS = ["CASH", "ONLINE", "PARTIAL"] as const;

export async function POST(req: Request) {
  const { session, error: sessionError } = await requireActiveWorkerSession();
  if (sessionError) return sessionError;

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
      item.pricePerUnit < 0 ||
      (item.hasHandleCap && (!Number.isFinite(item.handleCapPrice) || (item.handleCapPrice as number) < 0))
    ) {
      return NextResponse.json({ error: "Invalid cart item" }, { status: 400 });
    }
  }

  const subtotal = items.reduce(
    (sum, i) => sum + i.quantity * (i.pricePerUnit + (i.hasHandleCap ? i.handleCapPrice || 0 : 0)),
    0
  );
  const rawDiscount = Number(body?.discountAmount);
  const discountAmount = Math.min(Math.max(Number.isFinite(rawDiscount) ? rawDiscount : 0, 0), subtotal);
  const totalAmount = subtotal - discountAmount;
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
          discountAmount,
          totalAmount,
          amountPaid,
          balanceDue,
          workerCashAlert,
          workerId: session.user.id,
          items: {
            create: items.map((i) => {
              const handleCapPrice = i.hasHandleCap ? i.handleCapPrice || 0 : 0;
              return {
                productId: i.productId,
                quantity: i.quantity,
                pricePerUnit: i.pricePerUnit,
                hasHandleCap: !!i.hasHandleCap,
                handleCapPrice,
                subtotal: i.quantity * (i.pricePerUnit + handleCapPrice),
              };
            }),
          },
        },
        include: { items: { include: { product: true } }, worker: { select: { name: true } } },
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

    await sendSaleNotificationEmail({
      billId: bill.id,
      customerName: bill.customerName,
      workerName: bill.worker.name,
      paymentMethod: bill.paymentMethod,
      discountAmount: bill.discountAmount,
      totalAmount: bill.totalAmount,
      amountPaid: bill.amountPaid,
      balanceDue: bill.balanceDue,
      items: bill.items.map((i) => ({
        label: productLabel(i.product),
        quantity: i.quantity,
        pricePerUnit: i.pricePerUnit + i.handleCapPrice,
        subtotal: i.subtotal,
      })),
    });

    return NextResponse.json(bill, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create sale" }, { status: 400 });
  }
}
