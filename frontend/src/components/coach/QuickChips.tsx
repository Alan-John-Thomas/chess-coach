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
          className="text-[11px] px-2 py-1.5 rounded border border-line bg-obsidian hover:bg-surface hover:border-line-strong text-ivory-muted hover:text-ivory transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed truncate text-center"
        >
          {prompt}
        </button>
      ))}
    </div>
  );
}
