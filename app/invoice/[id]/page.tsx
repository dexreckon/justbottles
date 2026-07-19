import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { productLabel } from "@/lib/product-label";
import { fmtRs } from "@/lib/format";
import InvoiceActions from "@/components/InvoiceActions";

export default async function InvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { id } = await params;

  const bill = await prisma.bill.findUnique({
    where: { id },
    include: {
      items: { include: { product: true } },
      worker: { select: { name: true } },
    },
  });

  if (!bill) notFound();

  return (
    <div className="min-h-screen bg-slate-100 py-10 px-4 print:bg-white print:p-0">
      <InvoiceActions />
      <div className="max-w-xl mx-auto bg-white rounded-2xl shadow-xl p-10 print:shadow-none print:rounded-none print:max-w-full">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-slate-800">JustBottles</h1>
          <p className="text-slate-500">Sales Invoice</p>
        </div>

        <div className="flex justify-between text-sm text-slate-600 mb-6">
          <div>
            <p>
              <span className="font-semibold">Invoice #:</span>{" "}
              {bill.id.slice(-8).toUpperCase()}
            </p>
            <p>
              <span className="font-semibold">Date:</span>{" "}
              {bill.createdAt.toLocaleString()}
            </p>
          </div>
          <div className="text-right">
            <p>
              <span className="font-semibold">Customer:</span> {bill.customerName}
            </p>
            <p>
              <span className="font-semibold">Served by:</span> {bill.worker.name}
            </p>
          </div>
        </div>

        <table className="w-full text-left mb-6">
          <thead className="border-b-2 border-slate-800">
            <tr>
              <th className="py-2">Product</th>
              <th className="py-2 text-right">Qty</th>
              <th className="py-2 text-right">Price</th>
              <th className="py-2 text-right">Subtotal</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {bill.items.map((item) => (
              <tr key={item.id}>
                <td className="py-2">
                  {productLabel(item.product)}
                  {item.hasHandleCap && (
                    <span className="text-xs text-slate-500"> + Handle Cap</span>
                  )}
                </td>
                <td className="py-2 text-right">{item.quantity}</td>
                <td className="py-2 text-right">
                  {fmtRs(item.pricePerUnit + item.handleCapPrice)}
                </td>
                <td className="py-2 text-right">{fmtRs(item.subtotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="border-t-2 border-slate-800 pt-4 flex flex-col gap-1 text-sm ml-auto max-w-xs">
          {bill.discountAmount > 0 && (
            <>
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{fmtRs(bill.totalAmount + bill.discountAmount)}</span>
              </div>
              <div className="flex justify-between">
                <span>Discount</span>
                <span>− {fmtRs(bill.discountAmount)}</span>
              </div>
            </>
          )}
          <div className="flex justify-between text-xl font-bold">
            <span>Total</span>
            <span>{fmtRs(bill.totalAmount)}</span>
          </div>
          <div className="flex justify-between">
            <span>Payment Method</span>
            <span>{bill.paymentMethod}</span>
          </div>
          <div className="flex justify-between">
            <span>Amount Paid</span>
            <span>{fmtRs(bill.amountPaid)}</span>
          </div>
          {bill.balanceDue > 0 && (
            <div className="flex justify-between font-semibold text-red-600">
              <span>Balance Due</span>
              <span>{fmtRs(bill.balanceDue)}</span>
            </div>
          )}
        </div>

        <p className="text-center text-slate-400 text-sm mt-10">
          Thank you for your business!
        </p>
      </div>
    </div>
  );
}
