import { MoveClassification } from '../../utils/evalUtils';

interface MoveClassBadgeProps {
  classification: MoveClassification | null;
  compact?: boolean;
}

export const CLASSIFICATION_META: Record<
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
    circleBg: '#5fa853',
    symbolColor: '#ffffff',
    pillClasses: 'text-[#9bd890] bg-[#5fa853]/18',
  },
  EXCELLENT: {
    label: 'Excellent',
    symbol: '!',
    circleBg: '#36a9c9',
    symbolColor: '#ffffff',
    pillClasses: 'text-[#7fd5ed] bg-[#36a9c9]/18',
  },
  GOOD: {
    label: 'Good',
    symbol: '✓',
    circleBg: '#8ea885',
    symbolColor: '#131712',
    pillClasses: 'text-[#b7ccb0] bg-[#8ea885]/16',
  },
  INACCURACY: {
    label: 'Inaccuracy',
    symbol: '?!',
    circleBg: '#e0b44c',
    symbolColor: '#1d1607',
    pillClasses: 'text-[#f0c969] bg-[#e0b44c]/18',
  },
  MISTAKE: {
    label: 'Mistake',
    symbol: '?',
    circleBg: '#de863c',
    symbolColor: '#1d0f05',
    pillClasses: 'text-[#f2a35d] bg-[#de863c]/18',
  },
  BLUNDER: {
    label: 'Blunder',
    symbol: '??',
    circleBg: '#d45252',
    symbolColor: '#ffffff',
    pillClasses: 'text-[#f28a8a] bg-[#d45252]/20',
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
          className="inline-flex items-center justify-center w-[15px] h-[15px] shrink-0 text-[#8ea885]/65 select-none"
          title={meta.label}
        >
          <span className="text-[11px] font-semibold leading-none">
            {meta.symbol}
          </span>
        </span>
      );
    }

    if (classification === 'BEST' || classification === 'EXCELLENT') {
      return (
        <span
          className="inline-flex items-center justify-center w-[16px] h-[16px] rounded-full shrink-0 select-none"
          style={{
            backgroundColor: `${meta.circleBg}28`,
            color: meta.circleBg,
          }}
          title={meta.label}
        >
          <span className="text-[9px] font-bold leading-none">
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
        <span className="text-[9px] font-bold leading-none tracking-tight">
          {meta.symbol}
        </span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full pl-1 pr-2.5 py-0.5 text-[11px] font-semibold tracking-tight shrink-0 ${meta.pillClasses}`}
      title={meta.label}
    >
      <span
        className="inline-flex items-center justify-center w-[17px] h-[17px] rounded-full text-[9px] font-bold leading-none tracking-tight"
        style={{ backgroundColor: meta.circleBg, color: meta.symbolColor }}
      >
        {meta.symbol}
      </span>
      <span>{meta.label}</span>
    </span>
  );
}
