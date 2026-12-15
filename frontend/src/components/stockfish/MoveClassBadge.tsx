import { MoveClassification } from '../../utils/evalUtils';

interface MoveClassBadgeProps {
  classification: MoveClassification | null;
  compact?: boolean;
}

const CLASSIFICATION_META: Record<
  MoveClassification,
  { label: string; symbol: string; classes: string }
> = {
  BEST: {
    label: 'Best',
    symbol: '★',
    classes: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  },
  EXCELLENT: {
    label: 'Excellent',
    symbol: '!',
    classes: 'bg-teal-500/15 text-teal-400 border-teal-500/30',
  },
  GOOD: {
    label: 'Good',
    symbol: '✓',
    classes: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
  },
  INACCURACY: {
    label: 'Inaccuracy',
    symbol: '?!',
    classes: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  },
  MISTAKE: {
    label: 'Mistake',
    symbol: '?',
    classes: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
  },
  BLUNDER: {
    label: 'Blunder',
    symbol: '??',
    classes: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
  },
};

export default function MoveClassBadge({
  classification,
  compact = false,
}: MoveClassBadgeProps) {
  if (!classification) return null;

  const meta = CLASSIFICATION_META[classification];

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border font-semibold tracking-tight ${
        compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-xs'
      } ${meta.classes}`}
      title={meta.label}
    >
      <span className="font-mono">{meta.symbol}</span>
      {!compact && <span>{meta.label}</span>}
    </span>
  );
}
