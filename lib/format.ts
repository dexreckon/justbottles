export function fmtRs(n: number) {
  return `Rs ${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}
