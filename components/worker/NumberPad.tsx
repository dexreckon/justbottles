"use client";

export default function NumberPad({
  value,
  onChange,
  onConfirm,
  confirmLabel = "Confirm",
  confirmDisabled = false,
  accentClass = "bg-green-600 hover:bg-green-500",
  allowDecimal = false,
}: {
  value: string;
  onChange: (v: string) => void;
  onConfirm: () => void;
  confirmLabel?: string;
  confirmDisabled?: boolean;
  accentClass?: string;
  allowDecimal?: boolean;
}) {
  function press(digit: string) {
    if (value.length >= 8) return;
    onChange(value === "0" ? digit : value + digit);
  }

  function pressDecimal() {
    if (value.includes(".")) return;
    onChange(value === "" ? "0." : value + ".");
  }

  function backspace() {
    onChange(value.slice(0, -1));
  }

  const digits = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

  return (
    <div className="flex flex-col items-center gap-6">
      <div className="w-64 h-20 rounded-2xl bg-white border-4 border-slate-300 flex items-center justify-center shadow-inner">
        <span className="text-5xl font-bold text-slate-800">{value || "0"}</span>
      </div>
      <div className="grid grid-cols-3 gap-3">
        {digits.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => press(d)}
            className="w-24 h-24 rounded-2xl bg-slate-700 hover:bg-slate-600 active:scale-95 transition text-white text-4xl font-bold"
          >
            {d}
          </button>
        ))}
        {allowDecimal ? (
          <button
            type="button"
            onClick={pressDecimal}
            className="w-24 h-24 rounded-2xl bg-slate-500 hover:bg-slate-400 active:scale-95 transition text-white text-4xl font-bold"
          >
            .
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onChange("")}
            className="w-24 h-24 rounded-2xl bg-slate-500 hover:bg-slate-400 active:scale-95 transition text-white text-xl font-bold"
          >
            Clear
          </button>
        )}
        <button
          type="button"
          onClick={() => press("0")}
          className="w-24 h-24 rounded-2xl bg-slate-700 hover:bg-slate-600 active:scale-95 transition text-white text-4xl font-bold"
        >
          0
        </button>
        <button
          type="button"
          onClick={backspace}
          className="w-24 h-24 rounded-2xl bg-slate-500 hover:bg-slate-400 active:scale-95 transition text-white text-3xl font-bold"
        >
          ⌫
        </button>
      </div>
      <button
        type="button"
        onClick={onConfirm}
        disabled={confirmDisabled}
        className={`w-64 py-5 rounded-2xl text-white text-2xl font-bold shadow-lg transition active:scale-95 disabled:opacity-40 disabled:active:scale-100 ${accentClass}`}
      >
        {confirmLabel}
      </button>
    </div>
  );
}
