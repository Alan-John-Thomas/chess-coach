import { EvaluationResult } from '../../types';
import { normalizeEval } from '../../utils/evalUtils';

interface EvalBarProps {
  evaluation: EvaluationResult | null;
  fen: string;
  orientation?: 'white' | 'black';
  isLoading?: boolean;
}

export default function EvalBar({
  evaluation,
  fen,
  orientation = 'white',
  isLoading = false,
}: EvalBarProps) {
  const { whiteWinPercent, label } = normalizeEval(evaluation, fen);
  const isWhiteAdvantage = whiteWinPercent >= 50;

  return (
    <div
      className={`relative w-[22px] sm:w-[26px] h-full rounded-[4px] overflow-hidden bg-[#2b2a27] flex flex-col shrink-0 select-none ${
        orientation === 'white' ? 'justify-end' : 'justify-start'
      }`}
      title={`Evaluation: ${label}`}
    >
      {/* Subtle 0.0 equilibrium tick line */}
      <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-[1px] bg-white/20 z-10 pointer-events-none" />

      {/* Warm marble light fill */}
      <div
        className="w-full bg-board-light transition-all duration-500 ease-out"
        style={{ height: `${whiteWinPercent}%` }}
      />

      {!isWhiteAdvantage && (
        <span
          className={`absolute left-0 right-0 text-center text-[9px] font-bold tracking-tight text-ivory tabular-nums z-20 ${
            orientation === 'white' ? 'top-1.5' : 'bottom-1.5'
          }`}
        >
          {isLoading ? '…' : label}
        </span>
      )}

      {isWhiteAdvantage && (
        <span
          className={`absolute left-0 right-0 text-center text-[9px] font-bold tracking-tight text-[#1b1b1a] tabular-nums z-20 ${
            orientation === 'white' ? 'bottom-1.5' : 'top-1.5'
          }`}
        >
          {isLoading ? '…' : label}
        </span>
      )}
    </div>
  );
}
