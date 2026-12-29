import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGameStore } from '../../store/useGameStore';
import { useAnalysisStore } from '../../store/useAnalysisStore';
import { gameApi } from '../../api/gameApi';
import { GameSummaryDto } from '../../types';
import {
  MoveClassification,
  classifyMove,
  normalizeEval,
  uciLineToSan,
  uciToSan,
} from '../../utils/evalUtils';
import { formatPlayerName, toSanMove } from '../../utils/formatters';
import MoveClassBadge from './MoveClassBadge';

const SAMPLE_PGN = `1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8#`;

interface StockfishPanelProps {
  backendOffline?: boolean;
}

export default function StockfishPanel({ backendOffline = false }: StockfishPanelProps) {
  const navigate = useNavigate();
  const moves = useGameStore((state) => state.moves);
  const fens = useGameStore((state) => state.fens);
  const currentMoveIndex = useGameStore((state) => state.currentMoveIndex);
  const currentFen = useGameStore((state) => state.currentFen);
  const activeVariation = useGameStore((state) => state.activeVariation);
  const goToMove = useGameStore((state) => state.goToMove);
  const loadInput = useGameStore((state) => state.loadInput);

  const displayedFen = activeVariation
    ? activeVariation.fens[activeVariation.stepIndex] || currentFen
    : currentFen;

  const analysesByFen = useAnalysisStore((state) => state.analysesByFen);
  const currentAnalysis = useAnalysisStore((state) => state.currentAnalysis);
  const isAnalyzing = useAnalysisStore((state) => state.isAnalyzing);
  const error = useAnalysisStore((state) => state.error);
  const analyzePosition = useAnalysisStore((state) => state.analyzePosition);

  const [isScanning, setIsScanning] = useState(false);
  const [scanNote, setScanNote] = useState<string | null>(null);
  const [pasteText, setPasteText] = useState('');
  const [pasteError, setPasteError] = useState<string | null>(null);
  const [recentGames, setRecentGames] = useState<GameSummaryDto[]>([]);
  const stopScanRef = useRef(false);

  // Populate quick-links when the move list is empty (fails silently if offline)
  useEffect(() => {
    if (moves.length > 0 || backendOffline) return;
    let cancelled = false;
    gameApi
      .getUserGames()
      .then((list) => {
        if (!cancelled) setRecentGames(list.slice(0, 4));
      })
      .catch(() => {
        if (!cancelled) setRecentGames([]);
      });
    return () => {
      cancelled = true;
    };
  }, [moves.length, backendOffline]);

  // Stop background scan if game changes / unmounts
  useEffect(() => {
    stopScanRef.current = true;
    setIsScanning(false);
    setScanNote(null);
    return () => {
      stopScanRef.current = true;
    };
  }, [fens[0], moves.length]);

  const normalized = useMemo(
    () => normalizeEval(currentAnalysis, displayedFen),
    [currentAnalysis, displayedFen]
  );

  const sanMoves = useMemo(
    () => moves.map((m, idx) => toSanMove(fens[idx], m)),
    [moves, fens]
  );

  const classifications = useMemo<Array<MoveClassification | null>>(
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

  const currentClassification =
    !activeVariation && currentMoveIndex >= 0 ? classifications[currentMoveIndex] ?? null : null;

  // Compute eval swing delta for the active move (e.g. "-0.8")
  const activeDeltaLabel = useMemo(() => {
    if (activeVariation || currentMoveIndex < 0) return null;
    const prevEval = analysesByFen[fens[currentMoveIndex]];
    const currEval = analysesByFen[fens[currentMoveIndex + 1]];
    if (!prevEval || !currEval) return null;
    const prevNorm = normalizeEval(prevEval, fens[currentMoveIndex]);
    const currNorm = normalizeEval(currEval, fens[currentMoveIndex + 1]);
    if (prevNorm.whitePawns === null || currNorm.whitePawns === null) return null;
    const diff = currNorm.whitePawns - prevNorm.whitePawns;
    if (Math.abs(diff) < 0.05) return '0.0';
    return diff > 0 ? `+${diff.toFixed(1)}` : diff.toFixed(1);
  }, [activeVariation, currentMoveIndex, fens, analysesByFen]);

  const classCounts = useMemo(() => {
    const counts = { BEST: 0, GOOD: 0, INACCURACY: 0, MISTAKE: 0, BLUNDER: 0 };
    for (const c of classifications) {
      if (c === 'BEST' || c === 'EXCELLENT') counts.BEST++;
      else if (c === 'GOOD') counts.GOOD++;
      else if (c === 'INACCURACY') counts.INACCURACY++;
      else if (c === 'MISTAKE') counts.MISTAKE++;
      else if (c === 'BLUNDER') counts.BLUNDER++;
    }
    return counts;
  }, [classifications]);

  const uncachedCount = useMemo(
    () => fens.filter((f) => !analysesByFen[f]).length,
    [fens, analysesByFen]
  );

  const cachedCount = fens.length - uncachedCount;
  const annotatedMoveCount =
    classCounts.BEST +
    classCounts.GOOD +
    classCounts.INACCURACY +
    classCounts.MISTAKE +
    classCounts.BLUNDER;

  // Rate-limit-aware sequential review of up to 14 positions per click (respects 20 req / 60s backend limit)
  const handleScanMoves = async () => {
    if (isScanning) {
      stopScanRef.current = true;
      setIsScanning(false);
      return;
    }

    stopScanRef.current = false;
    setIsScanning(true);
    setScanNote(null);

    const targets = fens.filter((f) => !useAnalysisStore.getState().analysesByFen[f]).slice(0, 14);
    if (targets.length === 0) {
      setIsScanning(false);
      setScanNote(`Reviewed ${fens.length}/${fens.length} pos`);
      return;
    }

    let rateLimited = false;
    for (const targetFen of targets) {
      if (stopScanRef.current) break;
      await analyzePosition(targetFen);
      const latestErr = useAnalysisStore.getState().error;
      const totalCachedNow = fens.filter(
        (f) => Boolean(useAnalysisStore.getState().analysesByFen[f])
      ).length;
      if (latestErr && latestErr.includes('429')) {
        rateLimited = true;
        setScanNote(`Rate limit · ${totalCachedNow}/${fens.length} pos`);
        break;
      }
      setScanNote(`Scanning ${totalCachedNow}/${fens.length} pos`);
    }

    const totalCachedEnd = fens.filter(
      (f) => Boolean(useAnalysisStore.getState().analysesByFen[f])
    ).length;
    if (!rateLimited) {
      const remaining = Math.max(0, fens.length - totalCachedEnd);
      setScanNote(
        remaining === 0
          ? `All ${fens.length}/${fens.length} pos scanned`
          : `Scanned ${totalCachedEnd}/${fens.length} pos · ${remaining} left`
      );
    }

    // Always restore active board evaluation from cache after scanning
    const currentBoardFen = useGameStore.getState().activeVariation
      ? useGameStore.getState().activeVariation!.fens[
          useGameStore.getState().activeVariation!.stepIndex
        ] || useGameStore.getState().currentFen
      : useGameStore.getState().currentFen;
    if (useAnalysisStore.getState().analysesByFen[currentBoardFen]) {
      await analyzePosition(currentBoardFen);
    }

    setIsScanning(false);
  };

  const bestMoveSan = useMemo(
    () => uciToSan(displayedFen, currentAnalysis?.bestMove ?? null),
    [displayedFen, currentAnalysis]
  );

  const pvMoves = useMemo(
    () => uciLineToSan(displayedFen, currentAnalysis?.principalVariation ?? null, 6),
    [displayedFen, currentAnalysis]
  );

  const moveRows = useMemo(() => {
    const rows: Array<{
      moveNumber: number;
      whiteIndex: number;
      white: string;
      blackIndex: number | null;
      black: string | null;
    }> = [];

    for (let i = 0; i < moves.length; i += 2) {
      rows.push({
        moveNumber: Math.floor(i / 2) + 1,
        whiteIndex: i,
        white: sanMoves[i],
        blackIndex: i + 1 < moves.length ? i + 1 : null,
        black: i + 1 < moves.length ? sanMoves[i + 1] : null,
      });
    }
    return rows;
  }, [moves, sanMoves]);

  const anyAnnotated =
    classCounts.BEST + classCounts.INACCURACY + classCounts.MISTAKE + classCounts.BLUNDER > 0;

  const activeTurn = (displayedFen.split(' ')[1] || 'w') as 'w' | 'b';

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* 1. Primary Evaluation Readout (single divider below separates live eval from list) */}
      <div className="px-4 pt-1 pb-4 border-b border-line shrink-0 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`font-mono text-[15px] font-semibold tracking-tight tabular-nums px-2 py-0.5 rounded-[6px] border shrink-0 ${
                normalized.whiteWinPercent >= 50
                  ? 'bg-[#d8d1bc] text-[#17191e] border-[#c4bba0]/80'
                  : 'bg-surface text-ivory border-line-strong'
              }`}
            >
              {isAnalyzing ? '…' : normalized.label}
            </span>
            <div className="min-w-0">
              <div className="text-[13px] font-medium text-ivory truncate">
                {currentMoveIndex >= 0
                  ? `${Math.floor(currentMoveIndex / 2) + 1}${
                      currentMoveIndex % 2 === 0 ? '.' : '...'
                    } ${sanMoves[currentMoveIndex]}`
                  : 'Initial position'}
              </div>
              <div className="text-[12px] text-ivory-muted/85 tabular-nums flex items-center gap-1.5">
                <span>{activeTurn === 'w' ? 'White to move' : 'Black to move'}</span>
                {activeDeltaLabel && (
                  <>
                    <span>·</span>
                    <span className="font-mono">Swing {activeDeltaLabel}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <MoveClassBadge classification={currentClassification} />
        </div>

        <div className="flex items-baseline justify-between gap-3 text-[12px]">
          <span className="text-ivory-muted/85 shrink-0">Best move</span>
          <span className="font-mono font-semibold text-accent-soft tabular-nums">
            {isAnalyzing ? '…' : bestMoveSan || '—'}
          </span>
        </div>

        {pvMoves.length > 0 && !isAnalyzing && (
          <div
            className="text-[11px] font-mono text-ivory-muted truncate tabular-nums bg-obsidian/70 border border-line px-2.5 py-1.5 rounded-[6px]"
            title={pvMoves.join(' ')}
          >
            {pvMoves.join(' ')}
          </div>
        )}

        {error && !backendOffline && (
          <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-peach-soft">
            <span className="truncate" title={error}>
              Engine error
            </span>
            <button
              type="button"
              onClick={() => analyzePosition(displayedFen)}
              className="shrink-0 underline underline-offset-2 hover:text-ivory cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}
      </div>

      {/* 2. Annotation Summary Counts + Scan Trigger (spacing instead of extra divider) */}
      {moves.length > 0 && (
        <div className="px-4 pt-3 pb-1 flex items-center justify-between gap-2 shrink-0">
          <div
            className="flex items-center gap-2 text-[10px] font-mono tabular-nums"
            title={`${annotatedMoveCount} graded moves across ${cachedCount}/${fens.length} scanned positions`}
          >
            <span className="inline-flex items-center gap-1 text-[#8ed079]" title="Best / Excellent">
              <span className="w-2 h-2 rounded-full bg-[#5c9c49]" />
              {classCounts.BEST}
            </span>
            <span className="inline-flex items-center gap-1 text-[#a8c69c]" title="Good">
              <span className="w-2 h-2 rounded-full bg-[#7fa072]" />
              {classCounts.GOOD}
            </span>
            <span className="inline-flex items-center gap-1 text-[#f0c969]" title="Inaccuracies">
              <span className="w-2 h-2 rounded-full bg-[#e6b84c]" />
              {classCounts.INACCURACY}
            </span>
            <span className="inline-flex items-center gap-1 text-[#f2a35d]" title="Mistakes">
              <span className="w-2 h-2 rounded-full bg-[#e58a3c]" />
              {classCounts.MISTAKE}
            </span>
            <span className="inline-flex items-center gap-1 text-[#f27878]" title="Blunders">
              <span className="w-2 h-2 rounded-full bg-[#d94848]" />
              {classCounts.BLUNDER}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className="text-[10px] font-mono text-ivory-faint tabular-nums"
              title="Scanned positions / total positions in game (including Start)"
            >
              {cachedCount}/{fens.length} pos
            </span>
            <button
              type="button"
              onClick={() => void handleScanMoves()}
              disabled={uncachedCount === 0 && !isScanning}
              className="text-[11px] font-medium px-2.5 py-1 rounded-[6px] bg-white/[0.045] hover:bg-white/[0.08] text-ivory-muted hover:text-ivory transition cursor-pointer disabled:opacity-40 disabled:cursor-default shrink-0"
              title={
                isScanning
                  ? 'Stop scanning'
                  : 'Analyze up to 14 next uncached positions (respects rate limit)'
              }
            >
              {isScanning ? 'Stop' : uncachedCount === 0 ? 'Done' : 'Scan'}
            </button>
          </div>
        </div>
      )}

      {scanNote && (
        <div className="px-4 py-1 text-[11px] text-ivory-muted/85 tabular-nums shrink-0">
          {scanNote}
        </div>
      )}

      {/* 4. Move Ledger Header */}
      <div className="px-4 pt-4 pb-1.5 flex items-center justify-between shrink-0">
        <span className="text-[11px] font-medium text-ivory-muted tracking-[0.02em]">
          {moveRows.length === 0 ? 'Quick start' : anyAnnotated ? 'Moves · Annotated' : 'Moves'}
        </span>
        {moveRows.length > 0 && (
          <span className="text-[11px] text-ivory-muted/80 tabular-nums">
            {moveRows.length} {moveRows.length === 1 ? 'move' : 'moves'}
          </span>
        )}
      </div>

      {/* 5. Move Ledger OR Utility Empty State */}
      <div className="flex-1 overflow-y-auto py-1">
        {moveRows.length === 0 ? (
          <div className="px-4 pt-1 pb-4 space-y-4">
            <div className="space-y-2.5">
              <label className="block text-[11px] font-medium text-ivory-muted tracking-[0.02em]">
                Paste PGN or FEN
              </label>
              <textarea
                rows={3}
                value={pasteText}
                onChange={(e) => {
                  setPasteText(e.target.value);
                  if (pasteError) setPasteError(null);
                }}
                placeholder="1. e4 e5 2. Nf3 Nc6... or a FEN string"
                className="w-full resize-none rounded-[8px] bg-obsidian/80 border border-line focus:border-line-strong focus:outline-none px-3 py-2 text-[12px] font-mono text-ivory placeholder-ivory-faint select-text transition"
              />
              {pasteError && (
                <div className="text-[12px] text-peach-soft">{pasteError}</div>
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const res = loadInput(pasteText);
                    if (!res.ok) {
                      setPasteError(res.error || 'Invalid input.');
                    } else {
                      setPasteText('');
                      setPasteError(null);
                    }
                  }}
                  disabled={!pasteText.trim()}
                  className="btn-primary-sheen flex-1 h-8 rounded-[8px] bg-accent hover:bg-accent-hover text-accent-ink font-medium text-[12px] transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Load position
                </button>
                <button
                  type="button"
                  onClick={() => {
                    loadInput(SAMPLE_PGN);
                    setPasteError(null);
                  }}
                  className="h-8 px-3 rounded-[8px] bg-white/[0.045] hover:bg-white/[0.08] text-ivory-muted hover:text-ivory font-medium text-[12px] transition cursor-pointer shrink-0"
                  title="Load Morphy's 1858 Opera Game"
                >
                  Sample game
                </button>
              </div>
            </div>

            {recentGames.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <div className="text-[11px] font-medium text-ivory-muted tracking-[0.02em]">
                  Recent saved games
                </div>
                <div className="space-y-1">
                  {recentGames.map((g) => (
                    <button
                      key={g.gameId}
                      type="button"
                      onClick={() => navigate(`/analysis/${g.gameId}`)}
                      className="w-full text-left px-3 py-2 rounded-[8px] bg-white/[0.03] hover:bg-white/[0.06] transition cursor-pointer flex items-center justify-between gap-2"
                    >
                      <span className="truncate text-[12px] text-ivory/90">
                        {formatPlayerName(g.whitePlayer, 'White')}{' '}
                        <span className="text-ivory-faint">vs</span>{' '}
                        {formatPlayerName(g.blackPlayer, 'Black')}
                      </span>
                      <span className="font-mono text-[11px] text-ivory-muted shrink-0 tabular-nums">
                        {g.result}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <p className="text-[12px] text-ivory-muted/85 leading-relaxed">
              Or make moves directly on the board to build a line.
            </p>
          </div>
        ) : (
          <div>
            {moveRows.map((row, rowIdx) => {
              const whiteClass = classifications[row.whiteIndex] ?? null;
              const blackClass =
                row.blackIndex !== null ? classifications[row.blackIndex] ?? null : null;

              return (
                <div
                  key={row.moveNumber}
                  className={`grid grid-cols-12 items-center text-[13px] font-mono tabular-nums px-2 py-[2px] ${
                    rowIdx % 2 === 1 ? 'bg-white/[0.018]' : ''
                  }`}
                >
                  <span className="col-span-2 pl-2 py-1 text-[11px] text-ivory-faint select-none">
                    {row.moveNumber}.
                  </span>

                  <button
                    type="button"
                    onClick={() => goToMove(row.whiteIndex)}
                    className={`col-span-5 flex items-center justify-between gap-1 px-2 py-1 rounded-[4px] text-left transition cursor-pointer ${
                      currentMoveIndex === row.whiteIndex
                        ? 'bg-accent/20 text-ivory font-semibold ring-1 ring-inset ring-accent/45'
                        : 'text-ivory/85 hover:bg-surface'
                    }`}
                  >
                    <span className="truncate">{row.white}</span>
                    <MoveClassBadge classification={whiteClass} compact />
                  </button>

                  {row.blackIndex !== null && row.black !== null ? (
                    <button
                      type="button"
                      onClick={() => goToMove(row.blackIndex!)}
                      className={`col-span-5 flex items-center justify-between gap-1 px-2 py-1 rounded-[4px] text-left transition cursor-pointer ${
                        currentMoveIndex === row.blackIndex
                          ? 'bg-accent/20 text-ivory font-semibold ring-1 ring-inset ring-accent/45'
                          : 'text-ivory/85 hover:bg-surface'
                      }`}
                    >
                      <span className="truncate">{row.black}</span>
                      <MoveClassBadge classification={blackClass} compact />
                    </button>
                  ) : (
                    <div className="col-span-5" />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
