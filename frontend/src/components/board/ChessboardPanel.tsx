import React, { useEffect, useMemo, useState } from 'react';
import { Chessboard } from 'react-chessboard';
import { Chess } from 'chess.js';
import { useGameStore } from '../../store/useGameStore';
import { useAnalysisStore } from '../../store/useAnalysisStore';
import { classifyMove } from '../../utils/evalUtils';
import EvalBar from '../stockfish/EvalBar';
import EvalSparkline from '../stockfish/EvalSparkline';
import { CLASSIFICATION_META } from '../stockfish/MoveClassBadge';
import { CUSTOM_CHESS_PIECES } from './customPieces';
import {
  IconChart,
  IconChevronLeft,
  IconChevronRight,
  IconClose,
  IconCopy,
  IconFlipBoard,
  IconPause,
  IconPlay,
  IconReset,
  IconSkipEnd,
  IconSkipStart,
} from '../ui/Icons';

export default function ChessboardPanel() {
  const currentFen = useGameStore((state) => state.currentFen);
  const orientation = useGameStore((state) => state.orientation);
  const moves = useGameStore((state) => state.moves);
  const fens = useGameStore((state) => state.fens);
  const currentMoveIndex = useGameStore((state) => state.currentMoveIndex);
  const totalMoves = moves.length;
  const activeVariation = useGameStore((state) => state.activeVariation);

  const analysesByFen = useAnalysisStore((state) => state.analysesByFen);
  const currentAnalysis = useAnalysisStore((state) => state.currentAnalysis);
  const isAnalyzing = useAnalysisStore((state) => state.isAnalyzing);

  const makeMove = useGameStore((state) => state.makeMove);
  const goToMove = useGameStore((state) => state.goToMove);
  const nextMove = useGameStore((state) => state.nextMove);
  const prevMove = useGameStore((state) => state.prevMove);
  const firstMove = useGameStore((state) => state.firstMove);
  const lastMove = useGameStore((state) => state.lastMove);
  const flipBoard = useGameStore((state) => state.flipBoard);
  const resetGame = useGameStore((state) => state.resetGame);
  const nextVariationStep = useGameStore((state) => state.nextVariationStep);
  const prevVariationStep = useGameStore((state) => state.prevVariationStep);
  const stopVariation = useGameStore((state) => state.stopVariation);

  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [isPlayingVariation, setIsPlayingVariation] = useState(false);
  const [isGraphExpanded, setIsGraphExpanded] = useState(
    () => typeof window === 'undefined' || window.innerWidth >= 1024
  );
  const [copiedFen, setCopiedFen] = useState(false);

  const displayedFen = activeVariation
    ? activeVariation.fens[activeVariation.stepIndex] || currentFen
    : currentFen;

  const classifications = useMemo(
    () =>
      moves.map((rawMove, idx) =>
        classifyMove(
          analysesByFen[fens[idx]],
          fens[idx],
          analysesByFen[fens[idx + 1]],
          fens[idx + 1],
          rawMove
        )
      ),
    [moves, fens, analysesByFen]
  );

  useEffect(() => {
    if (
      activeVariation &&
      activeVariation.stepIndex === 0 &&
      activeVariation.label !== 'Custom line'
    ) {
      setIsPlayingVariation(true);
      setSelectedSquare(null);
    } else if (!activeVariation) {
      setIsPlayingVariation(false);
    }
  }, [
    activeVariation?.baseFen,
    activeVariation?.uciMoves.join(' '),
    activeVariation?.label,
    Boolean(activeVariation),
  ]);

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
    if ((activeVariation && activeVariation.label !== 'Custom line') || !targetSquare) {
      return false;
    }
    const success = makeMove(sourceSquare, targetSquare);
    setSelectedSquare(null);
    return success;
  };

  const handleSquareClick = ({ square }: { square: string }) => {
    if (activeVariation && activeVariation.label !== 'Custom line') return;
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

  const activeClassification =
    !activeVariation && currentMoveIndex >= 0
      ? classifications[currentMoveIndex] ?? null
      : null;

  const customSquareStyles = useMemo(() => {
    const styles: Record<string, React.CSSProperties> = {};

    if (lastMoveSquares) {
      const clsBg = activeClassification
        ? `${CLASSIFICATION_META[activeClassification].circleBg}3d`
        : 'rgba(46, 162, 223, 0.24)';
      const clsToBg = activeClassification
        ? `${CLASSIFICATION_META[activeClassification].circleBg}5c`
        : 'rgba(46, 162, 223, 0.36)';
      styles[lastMoveSquares.from] = { backgroundColor: clsBg };
      styles[lastMoveSquares.to] = { backgroundColor: clsToBg };
    }

    if (checkSquare) {
      styles[checkSquare] = {
        background:
          'radial-gradient(circle, rgba(212, 82, 82, 0.9) 0%, rgba(212, 82, 82, 0.35) 60%, transparent 82%)',
      };
    }

    if (selectedSquare) {
      styles[selectedSquare] = {
        backgroundColor: 'rgba(46, 162, 223, 0.42)',
      };
    }

    for (const { square, isCapture } of legalMoveSquares) {
      styles[square] = isCapture
        ? {
            background:
              'radial-gradient(circle, transparent 58%, rgba(20, 20, 19, 0.46) 59%, rgba(20, 20, 19, 0.46) 72%, transparent 73%)',
            cursor: 'pointer',
          }
        : {
            background:
              'radial-gradient(circle, rgba(20, 20, 19, 0.36) 20%, transparent 21%)',
            cursor: 'pointer',
          };
    }

    return styles;
  }, [lastMoveSquares, activeClassification, checkSquare, selectedSquare, legalMoveSquares]);

  const onBoardBadge = useMemo(() => {
    if (!lastMoveSquares?.to || !activeClassification) return null;
    const sq = lastMoveSquares.to;
    const fileIdx = sq.charCodeAt(0) - 97; // 0..7
    const rankIdx = Number(sq[1]) - 1; // 0..7
    if (fileIdx < 0 || fileIdx > 7 || rankIdx < 0 || rankIdx > 7) return null;

    const col = orientation === 'white' ? fileIdx : 7 - fileIdx;
    const row = orientation === 'white' ? 7 - rankIdx : rankIdx;

    // Anchor on top-right corner of destination square; tuck inward on edge squares so badge never clips
    const tx = col === 7 ? '-92%' : '-50%';
    const ty = row === 0 ? '8%' : '-40%';

    return {
      left: `${(col + 1) * 12.5}%`,
      top: `${row * 12.5}%`,
      transform: `translate(${tx}, ${ty})`,
      meta: CLASSIFICATION_META[activeClassification],
    };
  }, [lastMoveSquares, activeClassification, orientation]);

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
        color: 'rgba(46, 162, 223, 0.88)',
      },
    ];
  }, [currentAnalysis]);

  const isShortArrow = useMemo(() => {
    const arrow = engineArrows[0];
    if (!arrow) return false;
    const df = Math.abs(arrow.startSquare.charCodeAt(0) - arrow.endSquare.charCodeAt(0));
    const dr = Math.abs(arrow.startSquare.charCodeAt(1) - arrow.endSquare.charCodeAt(1));
    return Math.max(df, dr) <= 1;
  }, [engineArrows]);

  const handleCopyFen = async () => {
    try {
      await navigator.clipboard.writeText(displayedFen);
      setCopiedFen(true);
      setTimeout(() => setCopiedFen(false), 1500);
    } catch {
      setCopiedFen(false);
    }
  };

  // Keep board + flush eval bar + toolbar cleanly inside any desktop viewport
  const hasMoves = moves.length > 0;
  const showGraphPanel = hasMoves && isGraphExpanded;
  const boardMaxClass = showGraphPanel
    ? activeVariation
      ? 'max-w-[min(700px,calc(100dvh-235px))]'
      : 'max-w-[min(700px,calc(100dvh-195px))]'
    : activeVariation
    ? 'max-w-[min(740px,calc(100dvh-165px))]'
    : 'max-w-[min(740px,calc(100dvh-125px))]';

  return (
    <div className="flex flex-col items-center justify-between gap-2.5 w-full h-full min-h-0 select-none">
      {/* Top Centered Board Stage (coordinates inside edge squares; eval bar flush to board) */}
      <div className="flex-1 min-h-0 w-full flex flex-col items-center justify-center gap-2">
        {activeVariation && (
          <div className={`w-full ${boardMaxClass}`}>
            <div className="w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-[8px] bg-panel text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-1.5 h-1.5 rounded-full bg-accent shrink-0" />
                <span className="font-semibold text-accent-soft truncate">
                  {activeVariation.label}
                </span>
                <span className="text-ivory-muted font-medium shrink-0 tabular-nums">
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
                  className="px-2 py-0.5 rounded bg-accent hover:bg-accent-hover text-accent-ink text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
                >
                  {isPlayingVariation ? (
                    <IconPause className="w-3 h-3" />
                  ) : (
                    <IconPlay className="w-3 h-3" />
                  )}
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
                  className="ml-1 px-2 py-0.5 rounded border border-line-strong hover:border-peach/50 text-ivory-muted hover:text-peach-soft text-[11px] cursor-pointer inline-flex items-center gap-1"
                  title="Exit variation (Esc)"
                >
                  <IconClose className="w-3 h-3" />
                  <span>Exit</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Eval Bar tucked flush against the monochrome marble board */}
        <div className={`w-full ${boardMaxClass} flex items-stretch gap-1.5`}>
          <div className="flex self-stretch">
            <EvalBar
              evaluation={currentAnalysis}
              fen={displayedFen}
              orientation={orientation}
              isLoading={isAnalyzing}
            />
          </div>

          <div className="relative flex-1 aspect-square min-w-0 rounded-[5px] overflow-hidden shadow-[0_14px_38px_rgba(0,0,0,0.48)]">
            <Chessboard
              options={{
                position: displayedFen,
                boardOrientation: orientation,
                pieces: CUSTOM_CHESS_PIECES,
                showNotation: true,
                darkSquareStyle: {
                  backgroundColor: '#666562',
                  backgroundImage:
                    'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'120\' height=\'120\' viewBox=\'0 0 120 120\'%3E%3Cpath d=\'M-5 24 L26 42 L58 31 L89 63 L125 54 M18 125 L41 88 L72 79 L98 110 M62 -5 L76 28 L108 16\' fill=\'none\' stroke=\'rgba(255,255,255,0.08)\' stroke-width=\'0.9\'/%3E%3Cpath d=\'M10 92 L46 68 L84 96\' fill=\'none\' stroke=\'rgba(210,185,140,0.09)\' stroke-width=\'0.75\'/%3E%3C/svg%3E")',
                  backgroundSize: '150px 150px',
                },
                lightSquareStyle: {
                  backgroundColor: '#dfded9',
                  backgroundImage:
                    'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'120\' height=\'120\' viewBox=\'0 0 120 120\'%3E%3Cpath d=\'M-6 68 L29 52 L54 74 L92 49 L126 62 M44 -6 L56 32 L38 66 L64 126\' fill=\'none\' stroke=\'rgba(40,38,34,0.075)\' stroke-width=\'0.8\'/%3E%3C/svg%3E")',
                  backgroundSize: '150px 150px',
                },
                darkSquareNotationStyle: { color: 'rgba(236, 234, 229, 0.85)' },
                lightSquareNotationStyle: { color: 'rgba(58, 56, 52, 0.82)' },
                alphaNotationStyle: {
                  fontFamily: 'var(--font-sans)',
                  fontSize: '10px',
                  fontWeight: 700,
                },
                numericNotationStyle: {
                  fontFamily: 'var(--font-sans)',
                  fontSize: '10px',
                  fontWeight: 700,
                },
                boardStyle: {
                  borderRadius: '0px',
                  width: '100%',
                  height: '100%',
                },
                squareStyles: customSquareStyles,
                arrows: engineArrows,
                arrowOptions: {
                  color: 'rgba(46, 162, 223, 0.88)',
                  secondaryColor: 'rgba(222, 134, 60, 0.86)',
                  tertiaryColor: 'rgba(224, 180, 76, 0.86)',
                  arrowLengthReducerDenominator: isShortArrow ? 14 : 8,
                  sameTargetArrowLengthReducerDenominator: 4,
                  arrowWidthDenominator: isShortArrow ? 7.2 : 5.8,
                  activeArrowWidthMultiplier: 1,
                  opacity: 0.86,
                  activeOpacity: 0.94,
                  arrowStartOffset: isShortArrow ? 0.14 : 0,
                },
                allowDragging: !activeVariation || activeVariation.label === 'Custom line',
                animationDurationInMs: 220,
                onPieceDrop: handlePieceDrop,
                onSquareClick: handleSquareClick,
              }}
            />

            {/* Chess.com-style On-Board Move Quality Badge */}
            {onBoardBadge && (
              <div
                className="pointer-events-none absolute z-20 w-[22px] h-[22px] sm:w-[27px] sm:h-[27px] rounded-full flex items-center justify-center shadow-[0_2px_8px_rgba(0,0,0,0.55)] ring-2 ring-[#1b1b1a]/85"
                style={{
                  left: onBoardBadge.left,
                  top: onBoardBadge.top,
                  transform: onBoardBadge.transform,
                  backgroundColor: onBoardBadge.meta.circleBg,
                  color: onBoardBadge.meta.symbolColor,
                }}
                title={onBoardBadge.meta.label}
              >
                <span className="text-[10px] sm:text-[12px] font-bold leading-none tracking-tight">
                  {onBoardBadge.meta.symbol}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Borderless Bottom Playback & Utility Strip (sits cleanly under board; graph hidden at Move 0) */}
      <div className={`w-full ${boardMaxClass} shrink-0 space-y-2`}>
        {showGraphPanel && (
          <div className="bg-panel rounded-[10px] px-2.5 py-2 shadow-[0_2px_12px_rgba(0,0,0,0.22)]">
            <EvalSparkline
              fens={fens}
              moves={moves}
              analysesByFen={analysesByFen}
              classifications={classifications}
              currentMoveIndex={currentMoveIndex}
              onJumpToMove={(idx) => goToMove(idx)}
            />
          </div>
        )}

        <div className="px-0.5 py-1 flex items-center justify-between gap-2 flex-wrap">
          {/* Ghost 4-button transport cluster */}
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={firstMove}
              disabled={isAtStart}
              className="btn-ghost w-9 h-8 flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
              title="Start (Up Arrow)"
            >
              <IconSkipStart className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={prevMove}
              disabled={isAtStart}
              className="btn-ghost w-9 h-8 flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
              title="Previous (Left Arrow)"
            >
              <IconChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={nextMove}
              disabled={isAtEnd}
              className="btn-ghost w-9 h-8 flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
              title="Next (Right Arrow)"
            >
              <IconChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={lastMove}
              disabled={isAtEnd}
              className="btn-ghost w-9 h-8 flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
              title="End (Down Arrow)"
            >
              <IconSkipEnd className="w-4 h-4" />
            </button>
          </div>

          {/* Ghost analysis utilities */}
          <div className="flex items-center gap-0.5 text-[12px] font-medium">
            {hasMoves && (
              <button
                type="button"
                onClick={() => setIsGraphExpanded((v) => !v)}
                className={`h-8 px-2.5 rounded-[8px] transition cursor-pointer inline-flex items-center gap-1.5 ${
                  isGraphExpanded
                    ? 'bg-accent/14 text-accent-soft'
                    : 'btn-ghost'
                }`}
                title="Toggle advantage graph"
              >
                <IconChart className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Graph</span>
              </button>
            )}
            <button
              type="button"
              onClick={flipBoard}
              className="btn-ghost h-8 px-2.5 cursor-pointer inline-flex items-center gap-1.5"
              title="Flip board (F)"
            >
              <IconFlipBoard className="w-3.5 h-3.5" />
              <span>Flip</span>
            </button>
            <button
              type="button"
              onClick={() => void handleCopyFen()}
              className="btn-ghost h-8 px-2.5 cursor-pointer inline-flex items-center gap-1.5"
              title="Copy current FEN"
            >
              <IconCopy className="w-3.5 h-3.5" />
              <span>{copiedFen ? 'Copied' : 'FEN'}</span>
            </button>
            <button
              type="button"
              onClick={resetGame}
              className="btn-ghost h-8 px-2.5 cursor-pointer inline-flex items-center gap-1.5"
              title="Reset board to starting position"
            >
              <IconReset className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
