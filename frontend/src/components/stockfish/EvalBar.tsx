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
      className={`relative w-7 h-full min-h-[360px] rounded-md overflow-hidden bg-[#1A1D26] border border-white/15 flex flex-col shrink-0 select-none shadow-inner ${
        orientation === 'white' ? 'justify-end' : 'justify-start'
      }`}
      title={`Evaluation: ${label}`}
    >
      {/* White Advantage Bar Fill */}
      <div
        className="w-full bg-[#ECEEF2] transition-all duration-500 ease-out"
        style={{ height: `${whiteWinPercent}%` }}
      />

      {/* Label pinned to Black's side when Black has the advantage */}
      {!isWhiteAdvantage && (
        <span
          className={`absolute left-0 right-0 text-center text-[10px] font-bold tracking-tight text-white/90 px-0.5 ${
            orientation === 'white' ? 'top-1.5' : 'bottom-1.5'
          }`}
        >
          {isLoading ? '···' : label}
        </span>
      )}

      {/* Label pinned to White's side when White has the advantage or game is equal */}
      {isWhiteAdvantage && (
        <span
          className={`absolute left-0 right-0 text-center text-[10px] font-bold tracking-tight text-[#11131A] px-0.5 ${
            orientation === 'white' ? 'bottom-1.5' : 'top-1.5'
          }`}
        >
          {isLoading ? '···' : label}
        </span>
      )}
    </div>
  );
}
