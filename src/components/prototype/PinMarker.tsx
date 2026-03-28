interface Props {
  number: number | string;
  xPct: number;
  yPct: number;
  pending?: boolean;
  resolved?: boolean;
  focused?: boolean;
  onClick?: () => void;
}

export function PinMarker({ number, xPct, yPct, pending, resolved, focused, onClick }: Props) {
  const baseClasses = "absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shadow-md transition-all";
  // pointer-events-auto needed because the pin layer parent has pointer-events-none
  const pointerClass = onClick ? "pointer-events-auto" : "";
  const colorClasses = pending
    ? "bg-yellow-200 border-2 border-dashed border-yellow-500 text-yellow-700 pin-pending"
    : resolved
    ? "bg-gray-300 border-2 border-gray-500 text-gray-600 dark:bg-gray-600 dark:border-gray-400 dark:text-gray-300"
    : focused
    ? "bg-yellow-400 border-2 border-yellow-600 text-yellow-900 scale-125"
    : "bg-yellow-400 border-2 border-yellow-600 text-yellow-900 hover:scale-110 cursor-pointer";

  return (
    <div
      className={`${baseClasses} ${colorClasses} ${pointerClass}`}
      style={{ left: `${xPct * 100}%`, top: `${yPct * 100}%` }}
      onClick={onClick}
    >
      {number}
    </div>
  );
}
