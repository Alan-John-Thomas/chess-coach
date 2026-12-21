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
    symbol: '•',
    classes: 'text-mint border-mint/30 bg-mint/10',
  },
  EXCELLENT: {
    label: 'Excellent',
    symbol: '!',
    classes: 'text-mint-soft border-mint/20 bg-mint/8',
  },
  GOOD: {
    label: 'Good',
    symbol: '·',
    classes: 'text-ivory-muted border-line bg-surface',
  },
  INACCURACY: {
    label: 'Inaccuracy',
    symbol: '?!',
    classes: 'text-gold border-gold/30 bg-gold/10',
  },
  MISTAKE: {
    label: 'Mistake',
    symbol: '?',
    classes: 'text-peach border-peach/30 bg-peach/10',
  },
  BLUNDER: {
    label: 'Blunder',
    symbol: '??',
    classes: 'text-[#e0746c] border-[#e0746c]/35 bg-[#e0746c]/10',
  },
};

export default function MoveClassBadge({
  classification,
  compact = false,
}: MoveClassBadgeProps) {
  if (!classification) return null;
  if (compact && (classification === 'GOOD' || classification === 'BEST' || classification === 'EXCELLENT')) return null;

  const meta = CLASSIFICATION_META[classification];

  if (compact) {
    return (
      <span
        className={`font-mono text-[10px] font-semibold tracking-tight ${
          classification === 'BLUNDER'
            ? 'text-[#e0746c]'
            : classification === 'MISTAKE'
            ? 'text-peach'
            : classification === 'INACCURACY'
            ? 'text-gold'
            : 'text-mint'
        }`}
        title={meta.label}
      >
        {meta.symbol}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-medium tracking-tight ${meta.classes}`}
      title={meta.label}
    >
      <span className="font-mono font-semibold">{meta.symbol}</span>
      <span>{meta.label}</span>
    </span>
  );
}
