interface QuickChipsProps {
  onSelect: (prompt: string) => void;
  disabled?: boolean;
  hasMovesPlayed: boolean;
}

export default function QuickChips({
  onSelect,
  disabled = false,
  hasMovesPlayed,
}: QuickChipsProps) {
  const chips = [
    hasMovesPlayed ? 'Review my last move' : 'Best opening setup',
    'Main plan here',
    'Explain top line',
    'Tactical threats',
  ];

  return (
    <div className="grid grid-cols-2 gap-1.5 shrink-0">
      {chips.map((prompt) => (
        <button
          key={prompt}
          type="button"
          disabled={disabled}
          onClick={() => onSelect(prompt)}
          className="group text-left px-3 py-2 rounded-[8px] bg-white/[0.035] hover:bg-white/[0.065] border border-transparent hover:border-line text-[12px] font-medium text-ivory-muted hover:text-ivory transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-between gap-1.5"
        >
          <span className="truncate">{prompt}</span>
          <span className="text-[11px] text-ivory-faint opacity-0 group-hover:opacity-100 transition shrink-0">
            ↗
          </span>
        </button>
      ))}
    </div>
  );
}
