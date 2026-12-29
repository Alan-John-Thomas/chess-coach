import React, { useEffect, useMemo, useState } from 'react';
import { Chessboard } from 'react-chessboard';
import { Chess } from 'chess.js';
import { useGameStore } from '../../store/useGameStore';
import { useAnalysisStore } from '../../store/useAnalysisStore';
import { classifyMove } from '../../utils/evalUtils';
import { toSanMove } from '../../utils/formatters';
import EvalBar from '../stockfish/EvalBar';
import EvalSparkline from '../stockfish/EvalSparkline';
import { CUSTOM_CHESS_PIECES } from './customPieces';
import {
  IconChevronDown,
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
  const nextVariationStep = useGameStore((state) => state.nextVariationStep);
  const prevVariationStep = useGameStore((state) => state.prevVariationStep);
  const stopVariation = useGameStore((state) => state.stopVariation);

  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [isPlayingVariation, setIsPlayingVariation] = useState(false);
  const [isGraphExpanded, setIsGraphExpanded] = useState(
    () => typeof window === 'undefined' || window.innerWidth >= 1024
  );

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

  const customSquareStyles = useMemo(() => {
    const styles: Record<string, React.CSSProperties> = {};

    if (lastMoveSquares) {
      styles[lastMoveSquares.from] = { backgroundColor: 'rgba(228, 194, 84, 0.44)' };
      styles[lastMoveSquares.to] = { backgroundColor: 'rgba(232, 200, 88, 0.62)' };
    }

    if (checkSquare) {
      styles[checkSquare] = {
        background:
          'radial-gradient(circle, rgba(217, 72, 72, 0.88) 0%, rgba(217, 72, 72, 0.32) 60%, transparent 82%)',
      };
    }

    if (selectedSquare) {
      styles[selectedSquare] = {
        backgroundColor: 'rgba(201, 154, 73, 0.48)',
      };
    }

    for (const { square, isCapture } of legalMoveSquares) {
      styles[square] = isCapture
        ? {
            background:
              'radial-gradient(circle, transparent 58%, rgba(23, 25, 30, 0.45) 59%, rgba(23, 25, 30, 0.45) 72%, transparent 73%)',
            cursor: 'pointer',
          }
        : {
            background:
              'radial-gradient(circle, rgba(17, 19, 23, 0.34) 20%, transparent 21%)',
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
        color: 'rgba(92, 156, 73, 0.88)',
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

  const ranks =
    orientation === 'white'
      ? ['8', '7', '6', '5', '4', '3', '2', '1']
      : ['1', '2', '3', '4', '5', '6', '7', '8'];
  const files =
    orientation === 'white'
      ? ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
      : ['h', 'g', 'f', 'e', 'd', 'c', 'b', 'a'];

  const activeMoveLabel =
    currentMoveIndex === -1
      ? 'Start'
      : `${Math.floor(currentMoveIndex / 2) + 1}${
          currentMoveIndex % 2 === 0 ? '.' : '...'
        } ${toSanMove(fens[currentMoveIndex], moves[currentMoveIndex])}`;

  // Dynamic size cap keeps the board + EvalBar + pullable bottom drawer 100% inside any laptop viewport
  const boardMaxClass = isGraphExpanded
    ? activeVariation
      ? 'max-w-[min(680px,calc(100vh-260px))]'
      : 'max-w-[min(680px,calc(100vh-215px))]'
    : activeVariation
    ? 'max-w-[min(700px,calc(100vh-205px))]'
    : 'max-w-[min(700px,calc(100vh-160px))]';

  return (
    <div className="flex flex-col items-center justify-between gap-2 w-full h-full min-h-0 select-none">
      {/* Top Centered Board Area (no player strips stealing vertical height) */}
      <div className="flex-1 min-h-0 w-full flex flex-col items-center justify-center gap-2">
        {activeVariation && (
          <div className={`w-full ${boardMaxClass} lg:pl-[56px]`}>
            <div className="w-full flex items-center justify-between gap-2 px-3 py-1 rounded-lg floating-panel border-accent/40 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-1.5 h-1.5 rounded-full bg-accent shrink-0" />
                <span className="font-medium text-accent-soft truncate">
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

        {/* Eval Bar aligned strictly to the 1:1 square board */}
        <div className={`w-full ${boardMaxClass} flex items-stretch gap-1.5 sm:gap-2.5`}>
          <div className="mb-5 flex self-stretch">
            <EvalBar
              evaluation={currentAnalysis}
              fen={displayedFen}
              orientation={orientation}
              isLoading={isAnalyzing}
            />
          </div>

          <div className="flex-1 min-w-0 flex flex-col">
            <div className="flex items-stretch">
              <div className="w-4 sm:w-5 shrink-0 grid grid-rows-8 select-none">
                {ranks.map((r) => (
                  <div
                    key={r}
                    className="flex items-center justify-center font-mono text-[10px] font-medium text-ivory-muted/75"
                  >
                    {r}
                  </div>
                ))}
              </div>
              <div className="flex-1 aspect-square min-w-0 rounded-[4px] overflow-hidden border border-ivory/25 shadow-[0_22px_52px_rgba(0,0,0,0.55)]">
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
                      color: 'rgba(92, 156, 73, 0.9)',
                      secondaryColor: 'rgba(229, 138, 60, 0.85)',
                      tertiaryColor: 'rgba(230, 184, 76, 0.85)',
                      arrowLengthReducerDenominator: isShortArrow ? 14 : 8,
                      sameTargetArrowLengthReducerDenominator: 4,
                      arrowWidthDenominator: isShortArrow ? 7.2 : 5.8,
                      activeArrowWidthMultiplier: 1,
                      opacity: 0.84,
                      activeOpacity: 0.92,
                      arrowStartOffset: isShortArrow ? 0.14 : 0,
                    },
                    allowDragging: !activeVariation || activeVariation.label === 'Custom line',
                    animationDurationInMs: 220,
                    onPieceDrop: handlePieceDrop,
                    onSquareClick: handleSquareClick,
                  }}
                />
              </div>
            </div>
            <div className="flex h-5">
              <div className="w-4 sm:w-5 shrink-0" />
              <div className="flex-1 grid grid-cols-8 select-none">
                {files.map((f) => (
                  <div
                    key={f}
                    className="flex items-center justify-center font-mono text-[10px] font-medium text-ivory-muted/75"
                  >
                    {f}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Pullable / Collapsible Advantage Graph + Controls Drawer (default expanded on desktop, compact on mobile) */}
      <div className="w-full max-w-[680px] lg:pl-[56px] shrink-0">
        <div className="floating-panel rounded-lg overflow-hidden">
          {/* Pullable Handle Strip (click to expand / collapse) */}
          <button
            type="button"
            onClick={() => setIsGraphExpanded((v) => !v)}
            className="w-full h-5 flex items-center justify-center gap-1.5 hover:bg-white/[0.03] transition cursor-pointer border-b border-line/60 group"
            title={isGraphExpanded ? 'Collapse advantage graph' : 'Expand advantage graph'}
          >
            <span className="w-8 h-[3px] rounded-full bg-line-strong group-hover:bg-accent/75 transition" />
            <IconChevronDown
              className={`w-3 h-3 text-ivory-faint group-hover:text-ivory-muted transition-transform ${
                isGraphExpanded ? '' : 'rotate-180'
              }`}
            />
          </button>

          {isGraphExpanded ? (
            <div className="px-2.5 py-2 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-2.5">
              {/* Grouped 4-Button Transport Cluster + Flip (no 400px mouse sweep) */}
              <div className="flex sm:flex-col items-center sm:items-stretch justify-between sm:justify-start gap-1.5 sm:gap-1 shrink-0 sm:w-[132px]">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={firstMove}
                    disabled={isAtStart}
                    className="w-[30px] h-7 flex items-center justify-center rounded border border-line bg-obsidian/60 hover:bg-surface-hover text-ivory-muted hover:text-ivory transition disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                    title="Start (Up Arrow)"
                  >
                    <IconSkipStart className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={prevMove}
                    disabled={isAtStart}
                    className="w-[30px] h-7 flex items-center justify-center rounded border border-line bg-obsidian/60 hover:bg-surface-hover text-ivory-muted hover:text-ivory transition disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                    title="Previous (Left Arrow)"
                  >
                    <IconChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={nextMove}
                    disabled={isAtEnd}
                    className="w-[30px] h-7 flex items-center justify-center rounded border border-line bg-obsidian/60 hover:bg-surface-hover text-ivory-muted hover:text-ivory transition disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                    title="Next (Right Arrow)"
                  >
                    <IconChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={lastMove}
                    disabled={isAtEnd}
                    className="w-[30px] h-7 flex items-center justify-center rounded border border-line bg-obsidian/60 hover:bg-surface-hover text-ivory-muted hover:text-ivory transition disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                    title="End (Down Arrow)"
                  >
                    <IconSkipEnd className="w-3.5 h-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={flipBoard}
                  className="h-7 px-2.5 rounded border border-line bg-obsidian/60 hover:bg-surface-hover text-[11px] text-ivory-muted hover:text-ivory transition cursor-pointer inline-flex items-center justify-center gap-1"
                  title="Flip board (F)"
                >
                  <IconFlipBoard className="w-3 h-3" />
                  <span>Flip</span>
                </button>
              </div>

              {/* Wide Advantage Graph */}
              <EvalSparkline
                fens={fens}
                moves={moves}
                analysesByFen={analysesByFen}
                classifications={classifications}
                currentMoveIndex={currentMoveIndex}
                onJumpToMove={(idx) => goToMove(idx)}
              />
            </div>
          ) : (
            /* Collapsed Single-Row Compact Transport */
            <div className="px-2.5 py-1.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={firstMove}
                  disabled={isAtStart}
                  className="w-7 h-7 flex items-center justify-center rounded hover:bg-surface-hover text-ivory-muted hover:text-ivory disabled:opacity-30 cursor-pointer"
                  title="Start (Up Arrow)"
                >
                  <IconSkipStart className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={prevMove}
                  disabled={isAtStart}
                  className="w-7 h-7 flex items-center justify-center rounded hover:bg-surface-hover text-ivory-muted hover:text-ivory disabled:opacity-30 cursor-pointer"
                  title="Previous (Left Arrow)"
                >
                  <IconChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-mono text-ivory-muted min-w-[78px] text-center tabular-nums">
                  {activeMoveLabel}
                </span>
                <button
                  type="button"
                  onClick={nextMove}
                  disabled={isAtEnd}
                  className="w-7 h-7 flex items-center justify-center rounded hover:bg-surface-hover text-ivory-muted hover:text-ivory disabled:opacity-30 cursor-pointer"
                  title="Next (Right Arrow)"
                >
                  <IconChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={lastMove}
                  disabled={isAtEnd}
                  className="w-7 h-7 flex items-center justify-center rounded hover:bg-surface-hover text-ivory-muted hover:text-ivory disabled:opacity-30 cursor-pointer"
                  title="End (Down Arrow)"
                >
                  <IconSkipEnd className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={flipBoard}
                className="h-7 px-2.5 rounded border border-line bg-obsidian/60 hover:bg-surface-hover text-[11px] text-ivory-muted hover:text-ivory transition cursor-pointer inline-flex items-center gap-1"
                title="Flip board (F)"
              >
                <IconFlipBoard className="w-3 h-3" />
                <span>Flip</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
