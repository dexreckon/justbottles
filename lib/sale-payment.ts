import type { Bill, Prisma } from "@prisma/client";

type Tx = Prisma.TransactionClient;

/**
 * Applies a payment to a single bill (clamped to its balance due), creates a
 * SalePayment record, and keeps the customer's aggregate CustomerBalance in
 * sync. Must be called inside a $transaction — shared by both the per-sale
 * "Log Payment" action and the FIFO group payment flow.
 */
export async function applyPaymentToBill(
  tx: Tx,
  bill: Bill,
  amount: number,
  notes: string | null
) {
  const applied = Math.min(amount, bill.balanceDue);
  if (applied <= 0) return { bill, applied: 0 };

  const updated = await tx.bill.update({
    where: { id: bill.id },
    data: {
      amountPaid: bill.amountPaid + applied,
      balanceDue: bill.balanceDue - applied,
    },
  });
  await tx.salePayment.create({
    data: { billId: bill.id, amount: applied, notes },
  });

  const balance = await tx.customerBalance.findUnique({
    where: { customerName: bill.customerName },
  });
  if (balance) {
    await tx.customerBalance.update({
      where: { customerName: bill.customerName },
      data: {
        totalPaid: { increment: applied },
        balanceDue: Math.max(balance.balanceDue - applied, 0),
      },
    });
  }

  return { bill: updated, applied };
}
