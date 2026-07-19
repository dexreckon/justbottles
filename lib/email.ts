import { Resend } from "resend";

const NOTIFY_EMAIL = "dexreckon@gmail.com";

type SaleEmailInput = {
  billId: string;
  customerName: string;
  workerName: string;
  paymentMethod: string;
  discountAmount: number;
  totalAmount: number;
  amountPaid: number;
  balanceDue: number;
  items: { label: string; quantity: number; pricePerUnit: number; subtotal: number }[];
};

function fmt(n: number) {
  return `Rs ${Math.round(n).toLocaleString("en-IN")}`;
}

export async function sendSaleNotificationEmail(sale: SaleEmailInput) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.warn("RESEND_API_KEY not set — skipping sale notification email");
    return;
  }

  const resend = new Resend(apiKey);

  const itemRows = sale.items
    .map(
      (i) =>
        `<tr><td style="padding:4px 8px;">${i.label}</td><td style="padding:4px 8px;text-align:right;">${i.quantity}</td><td style="padding:4px 8px;text-align:right;">${fmt(i.pricePerUnit)}</td><td style="padding:4px 8px;text-align:right;">${fmt(i.subtotal)}</td></tr>`
    )
    .join("");

  const html = `
    <div style="font-family: sans-serif; max-width: 480px;">
      <h2 style="margin-bottom:4px;">New Sale — JustBottles</h2>
      <p style="color:#555; margin-top:0;">Bill #${sale.billId.slice(-8).toUpperCase()}</p>
      <p><strong>Customer:</strong> ${sale.customerName}<br/>
      <strong>Worker:</strong> ${sale.workerName}<br/>
      <strong>Payment Method:</strong> ${sale.paymentMethod}</p>
      <table style="border-collapse:collapse; width:100%; margin-top:12px;">
        <thead>
          <tr style="border-bottom:2px solid #333;">
            <th style="text-align:left; padding:4px 8px;">Product</th>
            <th style="text-align:right; padding:4px 8px;">Qty</th>
            <th style="text-align:right; padding:4px 8px;">Price</th>
            <th style="text-align:right; padding:4px 8px;">Subtotal</th>
          </tr>
        </thead>
        <tbody>${itemRows}</tbody>
      </table>
      <table style="width:100%; margin-top:12px; border-top:2px solid #333; padding-top:8px;">
        ${sale.discountAmount > 0 ? `<tr><td>Discount</td><td style="text-align:right;">− ${fmt(sale.discountAmount)}</td></tr>` : ""}
        <tr><td>Total</td><td style="text-align:right; font-weight:bold;">${fmt(sale.totalAmount)}</td></tr>
        <tr><td>Amount Paid</td><td style="text-align:right;">${fmt(sale.amountPaid)}</td></tr>
        <tr><td>Balance Due</td><td style="text-align:right; color:${sale.balanceDue > 0 ? "#c0392b" : "#333"};">${fmt(sale.balanceDue)}</td></tr>
      </table>
    </div>
  `;

  try {
    const result = await resend.emails.send({
      from: "JustBottles <onboarding@resend.dev>",
      to: NOTIFY_EMAIL,
      subject: `New Sale: ${sale.customerName} — ${fmt(sale.totalAmount)}`,
      html,
    });
    if (result.error) {
      console.error("Resend rejected sale notification email:", result.error);
    }
  } catch (err) {
    console.error("Failed to send sale notification email", err);
  }
}
