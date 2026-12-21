import React, { useEffect, useMemo, useState } from 'react';
import { Chessboard } from 'react-chessboard';
import { Chess } from 'chess.js';
import { useGameStore } from '../../store/useGameStore';
import { useAnalysisStore } from '../../store/useAnalysisStore';
import { formatPlayerName, toSanMove } from '../../utils/formatters';
import EvalBar from '../stockfish/EvalBar';
import { CUSTOM_CHESS_PIECES } from './customPieces';
import {
  IconChevronLeft,
  IconChevronRight,
  IconClose,
  IconFlipBoard,
  IconPause,
  IconPlay,
  IconSkipEnd,
  IconSkipStart,
} from '../ui/Icons';

export default function ChessboardPanel() {
  const currentGame = useGameStore((state) => state.currentGame);
  const currentFen = useGameStore((state) => state.currentFen);
  const orientation = useGameStore((state) => state.orientation);
  const moves = useGameStore((state) => state.moves);
  const fens = useGameStore((state) => state.fens);
  const currentMoveIndex = useGameStore((state) => state.currentMoveIndex);
  const totalMoves = moves.length;
  const activeVariation = useGameStore((state) => state.activeVariation);
  const currentAnalysis = useAnalysisStore((state) => state.currentAnalysis);
  const isAnalyzing = useAnalysisStore((state) => state.isAnalyzing);

  const makeMove = useGameStore((state) => state.makeMove);
  const nextMove = useGameStore((state) => state.nextMove);
  const prevMove = useGameStore((state) => state.prevMove);
  const firstMove = useGameStore((state) => state.firstMove);
  const lastMove = useGameStore((state) => state.lastMove);
  const flipBoard = useGameStore((state) => state.flipBoard);
  const nextVariationStep = useGameStore((state) => state.nextVariationStep);
  const prevVariationStep = useGameStore((state) => state.prevVariationStep);
  const stopVariation = useGameStore((state) => state.stopVariation);

  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [isPlayingVariation, setIsPlayingVariation] = useState(false);

  const displayedFen = activeVariation
    ? activeVariation.fens[activeVariation.stepIndex] || currentFen
    : currentFen;

  useEffect(() => {
    if (activeVariation && activeVariation.stepIndex === 0) {
      setIsPlayingVariation(true);
      setSelectedSquare(null);
    } else if (!activeVariation) {
      setIsPlayingVariation(false);
    }
  }, [activeVariation?.baseFen, activeVariation?.uciMoves.join(' '), Boolean(activeVariation)]);

  useEffect(() => {
    if (!activeVariation || !isPlayingVariation) return;

    if (activeVariation.stepIndex >= activeVariation.fens.length - 1) {
      setIsPlayingVariation(false);
      return;
    }

    const timer = setTimeout(() => {
      nextVariationStep();
    }, 750);

    return () => clearTimeout(timer);
  }, [activeVariation, isPlayingVariation, nextVariationStep]);

  const chess = useMemo(() => new Chess(displayedFen), [displayedFen]);

  const checkSquare = useMemo(() => {
    if (!chess.inCheck()) return null;
    const turn = chess.turn();
    const board = chess.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = board[r][c];
        if (piece && piece.type === 'k' && piece.color === turn) {
          return `${String.fromCharCode(97 + c)}${8 - r}`;
        }
      }
    }
    return null;
  }, [chess]);

  const legalMoveSquares = useMemo(() => {
    if (!selectedSquare) return [];
    try {
      const legal = chess.moves({ square: selectedSquare as any, verbose: true });
      return legal.map((m) => ({
        square: m.to,
        isCapture: m.captured !== undefined,
      }));
    } catch {
      return [];
    }
  }, [chess, selectedSquare]);

  const handlePieceDrop = ({
    sourceSquare,
    targetSquare,
  }: {
    sourceSquare: string;
    targetSquare: string | null;
  }): boolean => {
    if (activeVariation || !targetSquare) return false;
    const success = makeMove(sourceSquare, targetSquare);
    setSelectedSquare(null);
    return success;
  };

  const handleSquareClick = ({ square }: { square: string }) => {
    if (activeVariation) return;
    if (selectedSquare) {
      const isLegal = legalMoveSquares.some((m) => m.square === square);
      if (isLegal) {
        makeMove(selectedSquare, square);
        setSelectedSquare(null);
        return;
      }
    }

    const piece = chess.get(square as any);
    if (piece && piece.color === chess.turn()) {
      setSelectedSquare(square);
    } else {
      setSelectedSquare(null);
    }
  };

  const lastMoveSquares = useMemo(() => {
    if (activeVariation || currentMoveIndex < 0) return null;
    const prevFen = fens[currentMoveIndex];
    const currMove = moves[currentMoveIndex];
    if (!prevFen || !currMove) return null;
    try {
      const temp = new Chess(prevFen);
      const played =
        currMove.length >= 4 && /^[a-h][1-8][a-h][1-8]/.test(currMove)
          ? temp.move({
              from: currMove.slice(0, 2),
              to: currMove.slice(2, 4),
              promotion: currMove[4] || 'q',
            })
          : temp.move(currMove);
      if (!played) return null;
      return { from: played.from, to: played.to, san: played.san };
    } catch {
      return null;
    }
  }, [activeVariation, currentMoveIndex, fens, moves]);

  const customSquareStyles = useMemo(() => {
    const styles: Record<string, React.CSSProperties> = {};

    if (lastMoveSquares) {
      styles[lastMoveSquares.from] = { backgroundColor: 'rgba(228, 194, 84, 0.44)' };
      styles[lastMoveSquares.to] = { backgroundColor: 'rgba(232, 200, 88, 0.62)' };
    }

    if (checkSquare) {
      styles[checkSquare] = {
        background:
          'radial-gradient(circle, rgba(224, 92, 76, 0.85) 0%, rgba(224, 92, 76, 0.32) 60%, transparent 82%)',
      };
    }

    if (selectedSquare) {
      styles[selectedSquare] = {
        backgroundColor: 'rgba(124, 202, 176, 0.45)',
      };
    }

    for (const { square, isCapture } of legalMoveSquares) {
      styles[square] = isCapture
        ? {
            background:
              'radial-gradient(circle, transparent 58%, rgba(23, 38, 34, 0.42) 59%, rgba(23, 38, 34, 0.42) 72%, transparent 73%)',
            cursor: 'pointer',
          }
        : {
            background:
              'radial-gradient(circle, rgba(17, 29, 25, 0.32) 20%, transparent 21%)',
            cursor: 'pointer',
          };
    }

    return styles;
  }, [lastMoveSquares, checkSquare, selectedSquare, legalMoveSquares]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (activeVariation) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          setIsPlayingVariation(false);
          prevVariationStep();
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          setIsPlayingVariation(false);
          nextVariationStep();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          stopVariation();
        }
        return;
      }

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setSelectedSquare(null);
        prevMove();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setSelectedSquare(null);
        nextMove();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedSquare(null);
        firstMove();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedSquare(null);
        lastMove();
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        flipBoard();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeVariation,
    nextMove,
    prevMove,
    firstMove,
    lastMove,
    flipBoard,
    nextVariationStep,
    prevVariationStep,
    stopVariation,
  ]);

  const isAtStart = currentMoveIndex <= -1;
  const isAtEnd = totalMoves === 0 || currentMoveIndex >= totalMoves - 1;

  const engineArrows = useMemo(() => {
    const best = currentAnalysis?.bestMove;
    if (!best || best.length < 4 || best === '(none)') return [];
    return [
      {
        startSquare: best.slice(0, 2),
        endSquare: best.slice(2, 4),
        color: 'rgba(37, 104, 87, 0.72)',
      },
    ];
  }, [currentAnalysis]);

  const topColor = orientation === 'white' ? 'b' : 'w';
  const bottomColor = orientation === 'white' ? 'w' : 'b';
  const activeTurn = chess.turn();
  const topName =
    topColor === 'b'
      ? formatPlayerName(currentGame?.blackPlayer, 'Black')
      : formatPlayerName(currentGame?.whitePlayer, 'White');
  const bottomName =
    bottomColor === 'w'
      ? formatPlayerName(currentGame?.whitePlayer, 'White')
      : formatPlayerName(currentGame?.blackPlayer, 'Black');
  const topSub = currentGame ? (topColor === 'b' ? 'Black' : 'White') : activeTurn === topColor ? 'To move' : 'Waiting';
  const bottomSub = currentGame ? (bottomColor === 'w' ? 'White' : 'Black') : activeTurn === bottomColor ? 'To move' : 'Waiting';

  const ranks = orientation === 'white' ? ['8', '7', '6', '5', '4', '3', '2', '1'] : ['1', '2', '3', '4', '5', '6', '7', '8'];
  const files = orientation === 'white' ? ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] : ['h', 'g', 'f', 'e', 'd', 'c', 'b', 'a'];

  const latestMoveParts = (color: 'w' | 'b') => {
    for (let i = currentMoveIndex; i >= 0; i--) {
      const moveColor = i % 2 === 0 ? 'w' : 'b';
      if (moveColor === color) {
        const moveNo = Math.floor(i / 2) + 1;
        return {
          prefix: `${moveNo}${color === 'w' ? '.' : '...'}`,
          san: toSanMove(fens[i], moves[i]),
        };
      }
    }
    return null;
  };

  const topLastMove = latestMoveParts(topColor);
  const bottomLastMove = latestMoveParts(bottomColor);

  return (
    <div className="flex flex-col items-center justify-center gap-2.5 w-full max-w-[min(560px,calc(100vh-220px))] mx-auto select-none">
      {/* Variation Preview Strip */}
      {activeVariation && (
        <div className="w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg floating-panel border-mint/35 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-1.5 h-1.5 rounded-full bg-mint shrink-0" />
            <span className="font-medium text-mint-soft truncate">
              {activeVariation.label}
            </span>
            <span className="font-mono text-ivory-muted shrink-0 tabular-nums">
              {activeVariation.stepIndex === 0
                ? 'Start'
                : `${activeVariation.stepIndex}/${activeVariation.sanMoves.length} ${
                    activeVariation.sanMoves[activeVariation.stepIndex - 1]
                  }`}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                setIsPlayingVariation(false);
                prevVariationStep();
              }}
              disabled={activeVariation.stepIndex <= 0}
              className="p-1 rounded hover:bg-surface-hover text-ivory disabled:opacity-30 cursor-pointer"
              title="Previous move"
            >
              <IconChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setIsPlayingVariation((p) => !p)}
              className="px-2 py-1 rounded bg-mint-deep hover:bg-mint-deep-hover text-ivory text-[11px] font-medium cursor-pointer inline-flex items-center gap-1"
            >
              {isPlayingVariation ? <IconPause className="w-3 h-3" /> : <IconPlay className="w-3 h-3" />}
              <span>{isPlayingVariation ? 'Pause' : 'Play'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlayingVariation(false);
                nextVariationStep();
              }}
              disabled={activeVariation.stepIndex >= activeVariation.fens.length - 1}
              className="p-1 rounded hover:bg-surface-hover text-ivory disabled:opacity-30 cursor-pointer"
              title="Next move"
            >
              <IconChevronRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={stopVariation}
              className="ml-1 px-2 py-1 rounded border border-line-strong hover:border-peach/50 text-ivory-muted hover:text-peach-soft text-[11px] cursor-pointer inline-flex items-center gap-1"
              title="Exit variation (Esc)"
            >
              <IconClose className="w-3 h-3" />
              <span>Exit</span>
            </button>
          </div>
        </div>
      )}

      {/* Top Player Bar (aligned cleanly to board edge) */}
      <div className="w-full pl-[54px]">
        <div className="flex items-center justify-between px-3 py-1.5 rounded-lg floating-panel">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-7 h-7 rounded-[4px] flex items-center justify-center overflow-hidden shrink-0 ${
                topColor === 'b' ? 'bg-peach' : 'bg-mint-soft'
              }`}
            >
              <img
                src={topColor === 'b' ? '/pieces/bN.png' : '/pieces/wN.png'}
                alt={topColor === 'b' ? 'Black' : 'White'}
                className="w-6 h-6 object-contain"
              />
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[13px] font-semibold text-ivory truncate">
                {topName}
              </span>
              {activeTurn === topColor && (
                <span className="w-1.5 h-1.5 rounded-full bg-gold shrink-0" title="To move" />
              )}
              <span
                className={`text-[10px] font-medium uppercase tracking-[0.1em] shrink-0 ${
                  topColor === 'b' ? 'text-peach' : 'text-mint'
                }`}
              >
                {topSub}
              </span>
            </div>
          </div>
          {topLastMove && (
            <div className="font-mono text-xs shrink-0 tabular-nums">
              <span className="text-ivory-faint mr-1">{topLastMove.prefix}</span>
              <span className="text-ivory font-semibold">{topLastMove.san}</span>
            </div>
          )}
        </div>
      </div>

      {/* Eval Bar aligned strictly to the 1:1 square board row */}
      <div className="w-full flex items-stretch gap-2.5">
        <div className="pb-5 flex">
          <EvalBar
            evaluation={currentAnalysis}
            fen={displayedFen}
            orientation={orientation}
            isLoading={isAnalyzing}
          />
        </div>

        <div className="flex-1 min-w-0 flex flex-col">
          <div className="flex items-stretch">
            <div className="w-5 shrink-0 grid grid-rows-8 select-none">
              {ranks.map((r) => (
                <div
                  key={r}
                  className="flex items-center justify-center font-mono text-[10px] font-medium text-ivory-faint"
                >
                  {r}
                </div>
              ))}
            </div>
            <div className="flex-1 aspect-square min-w-0 rounded-[4px] overflow-hidden border border-ivory/25 shadow-[0_20px_48px_rgba(0,0,0,0.52)]">
              <Chessboard
                options={{
                  position: displayedFen,
                  boardOrientation: orientation,
                  pieces: CUSTOM_CHESS_PIECES,
                  showNotation: false,
                  darkSquareStyle: { backgroundColor: '#5f9182' },
                  lightSquareStyle: { backgroundColor: '#eee9d5' },
                  boardStyle: {
                    borderRadius: '0px',
                    width: '100%',
                    height: '100%',
                  },
                  squareStyles: customSquareStyles,
                  arrows: engineArrows,
                  arrowOptions: {
                    color: 'rgba(37, 104, 87, 0.85)',
                    secondaryColor: 'rgba(227, 146, 108, 0.85)',
                    tertiaryColor: 'rgba(228, 194, 84, 0.85)',
                    arrowLengthReducerDenominator: 8,
                    sameTargetArrowLengthReducerDenominator: 4,
                    arrowWidthDenominator: 5.2,
                    activeArrowWidthMultiplier: 1,
                    opacity: 0.78,
                    activeOpacity: 0.9,
                    arrowStartOffset: 0,
                  },
                  allowDragging: !activeVariation,
                  animationDurationInMs: 220,
                  onPieceDrop: handlePieceDrop,
                  onSquareClick: handleSquareClick,
                }}
              />
            </div>
          </div>
          <div className="flex h-5">
            <div className="w-5 shrink-0" />
            <div className="flex-1 grid grid-cols-8 select-none">
              {files.map((f) => (
                <div
                  key={f}
                  className="flex items-center justify-center font-mono text-[10px] font-medium text-ivory-faint"
                >
                  {f}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Player Bar (aligned cleanly to board edge) */}
      <div className="w-full pl-[54px]">
        <div className="flex items-center justify-between px-3 py-1.5 rounded-lg floating-panel">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-7 h-7 rounded-[4px] flex items-center justify-center overflow-hidden shrink-0 ${
                bottomColor === 'w' ? 'bg-mint-soft' : 'bg-peach'
              }`}
            >
              <img
                src={bottomColor === 'w' ? '/pieces/wN.png' : '/pieces/bN.png'}
                alt={bottomColor === 'w' ? 'White' : 'Black'}
                className="w-6 h-6 object-contain"
              />
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[13px] font-semibold text-ivory truncate">
                {bottomName}
              </span>
              {activeTurn === bottomColor && (
                <span className="w-1.5 h-1.5 rounded-full bg-gold shrink-0" title="To move" />
              )}
              <span
                className={`text-[10px] font-medium uppercase tracking-[0.1em] shrink-0 ${
                  bottomColor === 'w' ? 'text-mint' : 'text-peach'
                }`}
              >
                {bottomSub}
              </span>
            </div>
          </div>
          {bottomLastMove && (
            <div className="font-mono text-xs shrink-0 tabular-nums">
              <span className="text-ivory-faint mr-1">{bottomLastMove.prefix}</span>
              <span className="text-ivory font-semibold">{bottomLastMove.san}</span>
            </div>
          )}
        </div>
      </div>

      {/* Minimal Floating Transport Bar (aligned cleanly to board edge) */}
      <div className="flex items-center justify-between w-full pl-[54px]">
        <div className="flex items-center gap-1 floating-panel rounded-md p-1">
          <button
            type="button"
            onClick={firstMove}
            disabled={isAtStart}
            className="w-7 h-7 flex items-center justify-center rounded hover:bg-surface-hover text-ivory-muted hover:text-ivory transition disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
            title="Start (Up Arrow)"
          >
            <IconSkipStart className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={prevMove}
            disabled={isAtStart}
            className="w-7 h-7 flex items-center justify-center rounded hover:bg-surface-hover text-ivory-muted hover:text-ivory transition disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
            title="Previous (Left Arrow)"
          >
            <IconChevronLeft className="w-4 h-4" />
          </button>

          <span className="text-xs font-mono text-ivory-muted min-w-[84px] text-center tabular-nums">
            {currentMoveIndex === -1
              ? 'Start'
              : `${Math.floor(currentMoveIndex / 2) + 1}${
                  currentMoveIndex % 2 === 0 ? '.' : '...'
                } ${toSanMove(fens[currentMoveIndex], moves[currentMoveIndex])}`}
          </span>

          <button
            type="button"
            onClick={nextMove}
            disabled={isAtEnd}
            className="w-7 h-7 flex items-center justify-center rounded hover:bg-surface-hover text-ivory-muted hover:text-ivory transition disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
            title="Next (Right Arrow)"
          >
            <IconChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={lastMove}
            disabled={isAtEnd}
            className="w-7 h-7 flex items-center justify-center rounded hover:bg-surface-hover text-ivory-muted hover:text-ivory transition disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
            title="End (Down Arrow)"
          >
            <IconSkipEnd className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={flipBoard}
          className="h-9 px-3 rounded-md floating-panel hover:border-line-strong text-xs text-ivory-muted hover:text-ivory transition cursor-pointer inline-flex items-center gap-1.5"
          title="Flip board (F)"
        >
          <IconFlipBoard className="w-3.5 h-3.5" />
          <span>Flip</span>
        </button>
      </div>
    </div>
  );
}
