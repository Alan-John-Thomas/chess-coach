import { MoveClassification } from '../../utils/evalUtils';

interface MoveClassBadgeProps {
  classification: MoveClassification | null;
  compact?: boolean;
}

const CLASSIFICATION_META: Record<
  MoveClassification,
  {
    label: string;
    symbol: string;
    circleBg: string;
    symbolColor: string;
    pillClasses: string;
  }
> = {
  BEST: {
    label: 'Best',
    symbol: '★',
    circleBg: '#5c9c49',
    symbolColor: '#ffffff',
    pillClasses: 'text-[#8ed079] border-[#5c9c49]/40 bg-[#5c9c49]/14',
  },
  EXCELLENT: {
    label: 'Excellent',
    symbol: '!',
    circleBg: '#26c2a3',
    symbolColor: '#0c1c19',
    pillClasses: 'text-[#5cdcc2] border-[#26c2a3]/40 bg-[#26c2a3]/14',
  },
  GOOD: {
    label: 'Good',
    symbol: '✓',
    circleBg: '#7fa072',
    symbolColor: '#ffffff',
    pillClasses: 'text-[#a8c69c] border-[#7fa072]/35 bg-[#7fa072]/12',
  },
  INACCURACY: {
    label: 'Inaccuracy',
    symbol: '?!',
    circleBg: '#e6b84c',
    symbolColor: '#1d1607',
    pillClasses: 'text-[#f0c969] border-[#e6b84c]/40 bg-[#e6b84c]/14',
  },
  MISTAKE: {
    label: 'Mistake',
    symbol: '?',
    circleBg: '#e58a3c',
    symbolColor: '#1d0f05',
    pillClasses: 'text-[#f2a35d] border-[#e58a3c]/40 bg-[#e58a3c]/14',
  },
  BLUNDER: {
    label: 'Blunder',
    symbol: '??',
    circleBg: '#d94848',
    symbolColor: '#ffffff',
    pillClasses: 'text-[#f27878] border-[#d94848]/45 bg-[#d94848]/16',
  },
};

export default function MoveClassBadge({
  classification,
  compact = false,
}: MoveClassBadgeProps) {
  if (!classification) return null;

  const meta = CLASSIFICATION_META[classification];

  if (compact) {
    if (classification === 'GOOD') {
      return (
        <span
          className="inline-flex items-center justify-center w-[15px] h-[15px] shrink-0 text-[#86a37a]/55 select-none"
          title={meta.label}
        >
          <span className="font-mono text-[10px] font-medium leading-none">
            {meta.symbol}
          </span>
        </span>
      );
    }

    if (classification === 'BEST' || classification === 'EXCELLENT') {
      return (
        <span
          className="inline-flex items-center justify-center w-[15px] h-[15px] rounded-full shrink-0 border select-none"
          style={{
            backgroundColor: `${meta.circleBg}24`,
            borderColor: `${meta.circleBg}66`,
            color: classification === 'BEST' ? '#8ed079' : '#5cdcc2',
          }}
          title={meta.label}
        >
          <span className="font-mono text-[8.5px] font-semibold leading-none tracking-tighter">
            {meta.symbol}
          </span>
        </span>
      );
    }

    return (
      <span
        className="inline-flex items-center justify-center w-[17px] h-[17px] rounded-full shrink-0 shadow-[0_1px_2px_rgba(0,0,0,0.4)] select-none"
        style={{ backgroundColor: meta.circleBg, color: meta.symbolColor }}
        title={meta.label}
      >
        <span className="font-mono text-[9px] font-bold leading-none tracking-tighter">
          {meta.symbol}
        </span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border pl-1 pr-2 py-0.5 text-[11px] font-medium tracking-tight shrink-0 ${meta.pillClasses}`}
      title={meta.label}
    >
      <span
        className="inline-flex items-center justify-center w-[17px] h-[17px] rounded-full font-mono text-[9px] font-bold leading-none tracking-tighter"
        style={{ backgroundColor: meta.circleBg, color: meta.symbolColor }}
      >
        {meta.symbol}
      </span>
      <span>{meta.label}</span>
    </span>
  );
}
