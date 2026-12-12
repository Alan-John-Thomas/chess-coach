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
    hasMovesPlayed ? 'Why was my last move good or bad?' : 'What is the best opening setup here?',
    'What is the best plan from here?',
    'Explain the top Stockfish line',
    'Are there any tactical threats?',
  ];

  return (
    <div className="flex flex-wrap gap-1.5 shrink-0">
      {chips.map((prompt) => (
        <button
          key={prompt}
          type="button"
          disabled={disabled}
          onClick={() => onSelect(prompt)}
          className="text-[11px] px-2.5 py-1 rounded-full bg-surface hover:bg-surface-hover border border-white/10 text-white/75 hover:text-white transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed text-left"
        >
          {prompt}
        </button>
      ))}
    </div>
  );
}
