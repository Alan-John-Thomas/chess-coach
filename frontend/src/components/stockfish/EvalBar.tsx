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
      className={`relative w-6 h-full rounded-[3px] overflow-hidden bg-[#162520] border border-line-strong flex flex-col shrink-0 select-none ${
        orientation === 'white' ? 'justify-end' : 'justify-start'
      }`}
      title={`Evaluation: ${label}`}
    >
      {/* White Advantage Bar Fill */}
      <div
        className="w-full bg-board-light transition-all duration-500 ease-out"
        style={{ height: `${whiteWinPercent}%` }}
      />

      {!isWhiteAdvantage && (
        <span
          className={`absolute left-0 right-0 text-center font-mono text-[9px] font-semibold tracking-tighter text-ivory tabular-nums ${
            orientation === 'white' ? 'top-1.5' : 'bottom-1.5'
          }`}
        >
          {isLoading ? '…' : label}
        </span>
      )}

      {isWhiteAdvantage && (
        <span
          className={`absolute left-0 right-0 text-center font-mono text-[9px] font-semibold tracking-tighter text-[#111d19] tabular-nums ${
            orientation === 'white' ? 'bottom-1.5' : 'top-1.5'
          }`}
        >
          {isLoading ? '…' : label}
        </span>
      )}
    </div>
  );
}
