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
      className={`relative w-[26px] h-full rounded-[5px] overflow-hidden bg-[#22262f] border border-line-strong flex flex-col shrink-0 select-none shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)] ${
        orientation === 'white' ? 'justify-end' : 'justify-start'
      }`}
      title={`Evaluation: ${label}`}
    >
      {/* Subtle 0.0 equilibrium tick line */}
      <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-[1px] bg-[#6e7585]/45 z-10 pointer-events-none" />

      {/* Warm cream White fill */}
      <div
        className="w-full bg-board-light transition-all duration-500 ease-out"
        style={{ height: `${whiteWinPercent}%` }}
      />

      {!isWhiteAdvantage && (
        <span
          className={`absolute left-0 right-0 text-center font-mono text-[9px] font-semibold tracking-tighter text-ivory tabular-nums z-20 ${
            orientation === 'white' ? 'top-1.5' : 'bottom-1.5'
          }`}
        >
          {isLoading ? '…' : label}
        </span>
      )}

      {isWhiteAdvantage && (
        <span
          className={`absolute left-0 right-0 text-center font-mono text-[9px] font-semibold tracking-tighter text-[#181b22] tabular-nums z-20 ${
            orientation === 'white' ? 'bottom-1.5' : 'top-1.5'
          }`}
        >
          {isLoading ? '…' : label}
        </span>
      )}
    </div>
  );
}
