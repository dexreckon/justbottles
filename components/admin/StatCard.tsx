export default function StatCard({
  label,
  value,
  sub,
  accent = "text-slate-900",
}: {
  label: string;
  value: string;
  sub?: React.ReactNode;
  accent?: string;
}) {
  return (
    <div className="bg-white rounded-2xl shadow p-6 flex flex-col gap-1">
      <span className="text-sm font-medium text-slate-500">{label}</span>
      <span className={`text-3xl font-bold ${accent}`}>{value}</span>
      {sub}
    </div>
  );
}
