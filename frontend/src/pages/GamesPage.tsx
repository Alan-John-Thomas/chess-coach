import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { isAxiosError } from 'axios';
import { Chessboard } from 'react-chessboard';
import { gameApi } from '../api/gameApi';
import { useAuthStore } from '../store/useAuthStore';
import { START_FEN, useGameStore } from '../store/useGameStore';
import { useAnalysisStore } from '../store/useAnalysisStore';
import { GameDetailDto, GameSummaryDto } from '../types';
import UploadModal from '../components/game/UploadModal';
import { CUSTOM_CHESS_PIECES } from '../components/board/customPieces';
import {
  formatPlayerName,
  formatResultLabel,
  isBlackWin,
  isWhiteWin,
  toSanMove,
} from '../utils/formatters';
import { IconArrowRight, IconSearch, IconUpload } from '../components/ui/Icons';

type ResultFilter = 'ALL' | 'WHITE' | 'BLACK' | 'DRAW';

const MARBLE_DARK_BG =
  `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Cpath d='M-5 24 L26 42 L58 31 L89 63 L125 54 M18 125 L41 88 L72 79 L98 110 M62 -5 L76 28 L108 16' fill='none' stroke='rgba(255,255,255,0.09)' stroke-width='0.9'/%3E%3Cpath d='M10 92 L46 68 L84 96' fill='none' stroke='rgba(214,190,148,0.08)' stroke-width='0.75'/%3E%3C/svg%3E")`;
const MARBLE_LIGHT_BG =
  `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Cpath d='M-5 36 L34 22 L68 48 L125 30 M24 125 L52 84 L96 74' fill='none' stroke='rgba(70,68,62,0.065)' stroke-width='0.8'/%3E%3C/svg%3E")`;

function resultClasses(result: string): string {
  if (isWhiteWin(result)) return 'text-ivory bg-white/12';
  if (isBlackWin(result)) return 'text-[#e8a49c] bg-cls-blunder/18';
  return 'text-ivory-muted bg-surface';
}

export default function GamesPage() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const resetGame = useGameStore((state) => state.resetGame);
  const clearAnalysis = useAnalysisStore((state) => state.clearAnalysis);

  const [games, setGames] = useState<GameSummaryDto[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [resultFilter, setResultFilter] = useState<ResultFilter>('ALL');
  const [selectedGameId, setSelectedGameId] = useState<string | null>(null);
  const [previewDetail, setPreviewDetail] = useState<GameDetailDto | null>(null);
  const [previewAtEnd, setPreviewAtEnd] = useState(true);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const detailCacheRef = useRef<Record<string, GameDetailDto>>({});

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isUploadOpen, setIsUploadOpen] = useState(false);

  const fetchGames = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await gameApi.getUserGames();
      setGames(data);
      if (data.length > 0) {
        setSelectedGameId((prev) =>
          prev && data.some((g) => g.gameId === prev) ? prev : data[0].gameId
        );
      } else {
        setSelectedGameId(null);
      }
    } catch (err: unknown) {
      const message = isAxiosError(err)
        ? err.response?.data?.message || err.message
        : 'Failed to load games';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchGames();
  }, [fetchGames]);

  // Lazily fetch real PGN detail (moves + final board snapshot) for the Inspector panel
  useEffect(() => {
    if (!selectedGameId) {
      setPreviewDetail(null);
      return;
    }

    const cached = detailCacheRef.current[selectedGameId];
    if (cached) {
      setPreviewDetail(cached);
      return;
    }

    let cancelled = false;
    setIsLoadingPreview(true);
    gameApi
      .getGameDetail(selectedGameId)
      .then((detail) => {
        detailCacheRef.current[selectedGameId] = detail;
        if (!cancelled) {
          setPreviewDetail(detail);
          setIsLoadingPreview(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPreviewDetail(null);
          setIsLoadingPreview(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedGameId]);

  const stats = useMemo(() => {
    let white = 0;
    let black = 0;
    let draw = 0;
    for (const g of games) {
      if (isWhiteWin(g.result)) white++;
      else if (isBlackWin(g.result)) black++;
      else draw++;
    }
    const total = games.length || 1;
    return {
      total: games.length,
      white,
      black,
      draw,
      whitePct: Math.round((white / total) * 100),
      blackPct: Math.round((black / total) * 100),
      drawPct: Math.round((draw / total) * 100),
    };
  }, [games]);

  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return games.filter((g) => {
      if (resultFilter === 'WHITE' && !isWhiteWin(g.result)) return false;
      if (resultFilter === 'BLACK' && !isBlackWin(g.result)) return false;
      if (resultFilter === 'DRAW' && (isWhiteWin(g.result) || isBlackWin(g.result))) return false;
      if (!q) return true;
      return (
        g.whitePlayer.toLowerCase().includes(q) ||
        g.blackPlayer.toLowerCase().includes(q) ||
        (g.event && g.event.toLowerCase().includes(q))
      );
    });
  }, [games, searchQuery, resultFilter]);

  const selectedSummary = useMemo(
    () => games.find((g) => g.gameId === selectedGameId) ?? null,
    [games, selectedGameId]
  );

  const openingLine = useMemo(() => {
    if (!previewDetail || !previewDetail.moves || previewDetail.moves.length === 0) return '';
    const slice = previewDetail.moves.slice(0, 8);
    const parts: string[] = [];
    for (let i = 0; i < slice.length; i++) {
      const san = toSanMove(previewDetail.fens[i], slice[i]);
      if (i % 2 === 0) parts.push(`${Math.floor(i / 2) + 1}. ${san}`);
      else parts.push(san);
    }
    return parts.join(' ');
  }, [previewDetail]);

  const previewFen = useMemo(() => {
    if (!previewDetail || !previewDetail.fens || previewDetail.fens.length === 0) {
      return START_FEN;
    }
    if (previewAtEnd) {
      return previewDetail.fens[previewDetail.fens.length - 1] || START_FEN;
    }
    // Show position after move 4 (opening snapshot)
    const idx = Math.min(8, previewDetail.fens.length - 1);
    return previewDetail.fens[idx] || START_FEN;
  }, [previewDetail, previewAtEnd]);

  const handleOpenSandbox = () => {
    resetGame();
    clearAnalysis();
    navigate('/analysis');
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen studio-canvas text-ivory flex flex-col">
      {/* Seamless Borderless Top Bar */}
      <header className="h-12 px-4 sm:px-6 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <img
            src="/images/brand-emblem.png"
            alt="Chess Coach"
            className="w-5 h-5 object-contain"
          />
          <span className="font-semibold text-[14px] tracking-tight text-ivory">Chess Coach</span>
        </div>

        <div className="flex items-center gap-3 text-[12px]">
          <button
            type="button"
            onClick={handleOpenSandbox}
            className="btn-ghost h-8 px-2.5 inline-flex items-center gap-1 cursor-pointer"
          >
            <span>Analysis board</span>
            <IconArrowRight className="w-3.5 h-3.5" />
          </button>
          <span className="text-ivory-faint hidden sm:inline">{user?.email || ''}</span>
          <button
            type="button"
            onClick={handleLogout}
            className="text-ivory-muted hover:text-ivory transition cursor-pointer"
          >
            Sign out
          </button>
        </div>
      </header>

      {/* Main Balanced Dashboard */}
      <main className="flex-1 w-full max-w-6xl mx-auto py-4 px-4 sm:px-6 flex flex-col gap-4">
        {/* Title + CTA */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-ivory">Library</h1>
            <p className="text-[12px] text-ivory-muted mt-1">
              Select a game to preview its structure or open Stockfish and Coach review.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleOpenSandbox}
              className="h-9 px-3.5 rounded-[10px] bg-surface hover:bg-surface-hover text-[12px] font-semibold text-ivory-muted hover:text-ivory transition cursor-pointer"
            >
              Open sandbox
            </button>
            <button
              type="button"
              onClick={() => setIsUploadOpen(true)}
              className="btn-primary-sheen h-9 px-4 rounded-[10px] bg-accent hover:bg-accent-hover text-[12px] font-semibold text-accent-ink transition cursor-pointer inline-flex items-center gap-2"
            >
              <IconUpload className="w-3.5 h-3.5" />
              <span>Import PGN</span>
            </button>
          </div>
        </div>

        {/* Real Stats Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="floating-panel rounded-[12px] px-4 py-3.5">
            <div className="text-[12px] text-ivory-muted font-medium">
              Saved games
            </div>
            <div className="text-2xl font-bold text-ivory tabular-nums mt-1">
              {stats.total}
            </div>
          </div>

          <div className="floating-panel rounded-[12px] px-4 py-3.5">
            <div className="text-[12px] text-ivory-muted font-medium flex items-center justify-between">
              <span>White wins</span>
              <span className="tabular-nums text-ivory-faint">{stats.total ? `${stats.whitePct}%` : '—'}</span>
            </div>
            <div className="text-2xl font-bold text-board-light tabular-nums mt-1">
              {stats.white}
            </div>
          </div>

          <div className="floating-panel rounded-[12px] px-4 py-3.5">
            <div className="text-[12px] text-ivory-muted font-medium flex items-center justify-between">
              <span>Black wins</span>
              <span className="tabular-nums text-ivory-faint">{stats.total ? `${stats.blackPct}%` : '—'}</span>
            </div>
            <div
              className={`text-2xl font-bold tabular-nums mt-1 ${
                stats.black > 0 ? 'text-[#e8a49c]' : 'text-ivory'
              }`}
            >
              {stats.black}
            </div>
          </div>

          <div className="floating-panel rounded-[12px] px-4 py-3.5 flex flex-col justify-between">
            <div className="text-[12px] text-ivory-muted font-medium flex items-center justify-between">
              <span>Draws</span>
              <span className="tabular-nums text-ivory-faint">{stats.total ? `${stats.drawPct}%` : '—'}</span>
            </div>
            <div className="text-2xl font-bold text-ivory-muted tabular-nums mt-1">
              {stats.draw}
            </div>
          </div>
        </div>

        {/* Proportional W / D / L Bar */}
        {stats.total > 0 && (
          <div className="h-1.5 w-full rounded-full overflow-hidden bg-surface flex">
            <div
              className="bg-board-light transition-all duration-500"
              style={{ width: `${stats.whitePct}%` }}
              title={`White wins: ${stats.white}`}
            />
            <div
              className="bg-ivory-faint/70 transition-all duration-500"
              style={{ width: `${stats.drawPct}%` }}
              title={`Draws: ${stats.draw}`}
            />
            <div
              className="bg-cls-blunder transition-all duration-500"
              style={{ width: `${stats.blackPct}%` }}
              title={`Black wins: ${stats.black}`}
            />
          </div>
        )}

        {/* Error Strip */}
        {error && (
          <div className="rounded-[10px] bg-[#362825] px-4 py-2.5 text-[12px] text-[#e8a49c] flex items-center justify-between gap-3">
            <span>Unable to load games: {error}</span>
            <button
              type="button"
              onClick={() => void fetchGames()}
              className="font-medium underline underline-offset-2 hover:text-ivory cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* Two-Column Library + Live Board Inspector */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_350px] gap-4 items-start">
          {/* Left: Search + Filter + Games Table */}
          <div className="floating-panel rounded-[12px] overflow-hidden">
            <div className="p-3 flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <IconSearch className="w-3.5 h-3.5 text-ivory-faint absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search player or event…"
                  className="w-full bg-obsidian shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)] focus:shadow-[0_0_0_2px_rgba(46,162,223,0.45)] focus:outline-none rounded-[8px] pl-8.5 pr-3 py-2 text-[12px] text-ivory placeholder-ivory-faint transition"
                />
              </div>

              <div className="flex items-center gap-1 bg-obsidian rounded-[8px] p-1 shrink-0">
                {(
                  [
                    { id: 'ALL', label: 'All' },
                    { id: 'WHITE', label: '1–0' },
                    { id: 'BLACK', label: '0–1' },
                    { id: 'DRAW', label: '½' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setResultFilter(tab.id)}
                    className={`px-2.5 py-1 rounded-[6px] text-[11px] font-semibold tabular-nums transition cursor-pointer ${
                      resultFilter === tab.id
                        ? 'bg-surface text-ivory'
                        : 'text-ivory-faint hover:text-ivory-muted'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {isLoading ? (
              <div className="p-3 space-y-2">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-14 rounded-[10px] bg-surface/40 animate-pulse" />
                ))}
              </div>
            ) : filteredGames.length === 0 ? (
              <div className="py-16 px-6 text-center">
                <div className="w-12 h-12 rounded-[12px] bg-surface flex items-center justify-center p-2 mx-auto mb-3">
                  <img src="/pieces/wN.png" alt="" className="w-full h-full object-contain opacity-85" />
                </div>
                <div className="text-sm font-semibold text-ivory">
                  {games.length === 0 ? 'No games imported yet' : 'No matching games'}
                </div>
                <p className="text-[12px] text-ivory-muted mt-1 max-w-xs mx-auto leading-relaxed">
                  {games.length === 0
                    ? 'Import a single-game .pgn file to preview positions, scan moves with Stockfish, and chat with the coach.'
                    : 'Clear your search query or change the result filter.'}
                </p>
                {games.length === 0 && (
                  <button
                    type="button"
                    onClick={() => setIsUploadOpen(true)}
                    className="btn-primary-sheen mt-4 h-9 px-4 rounded-[10px] bg-accent hover:bg-accent-hover text-[12px] font-semibold text-accent-ink cursor-pointer"
                  >
                    Import first PGN
                  </button>
                )}
              </div>
            ) : (
              <div className="px-2 pb-2 space-y-1">
                {filteredGames.map((game) => {
                  const isSelected = selectedGameId === game.gameId;
                  return (
                    <div
                      key={game.gameId}
                      onClick={() => setSelectedGameId(game.gameId)}
                      onDoubleClick={() => navigate(`/analysis/${game.gameId}`)}
                      className={`px-3.5 py-3 rounded-[10px] flex items-center justify-between gap-4 cursor-pointer transition ${
                        isSelected
                          ? 'bg-accent/14'
                          : 'hover:bg-surface/65'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[13px] font-semibold text-ivory truncate">
                            {formatPlayerName(game.whitePlayer, 'White')}{' '}
                            <span className="text-ivory-faint font-normal">vs</span>{' '}
                            {formatPlayerName(game.blackPlayer, 'Black')}
                          </span>
                          <span
                            className={`text-[11px] font-semibold px-1.5 py-0.5 rounded-[5px] tabular-nums ${resultClasses(
                              game.result
                            )}`}
                          >
                            {formatResultLabel(game.result)}
                          </span>
                        </div>
                        <div className="text-[11px] text-ivory-faint mt-1 flex items-center gap-2">
                          <span className="truncate">{game.event || 'Uploaded game'}</span>
                          <span>·</span>
                          <span className="tabular-nums shrink-0">
                            {game.gameDate || new Date(game.uploadedAt).toLocaleDateString()}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/analysis/${game.gameId}`);
                        }}
                        className="shrink-0 h-8 px-3 rounded-[8px] bg-surface hover:bg-accent text-[12px] font-semibold text-ivory-muted hover:text-accent-ink transition cursor-pointer inline-flex items-center gap-1"
                      >
                        <span>Analyze</span>
                        <IconArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Live Mini-Board Game Inspector */}
          <aside className="floating-panel rounded-[12px] p-4 space-y-3.5 w-full max-w-[360px] mx-auto lg:max-w-none lg:mx-0 lg:sticky lg:top-4">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-semibold text-ivory">
                Inspector
              </span>
              {selectedSummary && (
                <div className="flex items-center gap-0.5 bg-obsidian rounded-[8px] p-0.5 text-[11px] font-medium">
                  <button
                    type="button"
                    onClick={() => setPreviewAtEnd(false)}
                    className={`px-2 py-1 rounded-[6px] cursor-pointer transition ${
                      !previewAtEnd ? 'bg-surface text-ivory' : 'text-ivory-faint hover:text-ivory-muted'
                    }`}
                  >
                    Opening
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewAtEnd(true)}
                    className={`px-2 py-1 rounded-[6px] cursor-pointer transition ${
                      previewAtEnd ? 'bg-surface text-ivory' : 'text-ivory-faint hover:text-ivory-muted'
                    }`}
                  >
                    Final
                  </button>
                </div>
              )}
            </div>

            <div className="w-full aspect-square rounded-[5px] overflow-hidden shadow-[0_8px_24px_rgba(0,0,0,0.45)]">
              <Chessboard
                options={{
                  position: previewFen,
                  pieces: CUSTOM_CHESS_PIECES,
                  showNotation: false,
                  allowDragging: false,
                  allowDrawingArrows: false,
                  darkSquareStyle: {
                    backgroundColor: '#666562',
                    backgroundImage: MARBLE_DARK_BG,
                    backgroundSize: '160px 160px',
                  },
                  lightSquareStyle: {
                    backgroundColor: '#d1d0cb',
                    backgroundImage: MARBLE_LIGHT_BG,
                    backgroundSize: '160px 160px',
                  },
                  boardStyle: { borderRadius: '0px', width: '100%', height: '100%' },
                }}
              />
            </div>

            {selectedSummary ? (
              <div className="space-y-3">
                <div>
                  <div className="text-[14px] font-semibold text-ivory leading-snug">
                    {formatPlayerName(selectedSummary.whitePlayer, 'White')}{' '}
                    <span className="text-ivory-faint font-normal">vs</span>{' '}
                    {formatPlayerName(selectedSummary.blackPlayer, 'Black')}
                  </div>
                  <div className="text-[12px] text-ivory-faint mt-1 flex items-center gap-2 flex-wrap">
                    <span>{selectedSummary.event || 'Uploaded game'}</span>
                    <span>·</span>
                    <span className="tabular-nums">
                      {formatResultLabel(selectedSummary.result)}
                    </span>
                    {previewDetail && (
                      <>
                        <span>·</span>
                        <span className="tabular-nums">
                          {Math.ceil((previewDetail.moves?.length || 0) / 2)} moves
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {isLoadingPreview ? (
                  <div className="h-8 rounded-[8px] bg-surface/60 animate-pulse" />
                ) : (
                  openingLine && (
                    <div className="text-[12px] text-ivory-muted bg-obsidian rounded-[8px] px-3 py-2 leading-relaxed tabular-nums">
                      {openingLine}
                    </div>
                  )
                )}

                <button
                  type="button"
                  onClick={() => navigate(`/analysis/${selectedSummary.gameId}`)}
                  className="btn-primary-sheen w-full h-9 rounded-[10px] bg-accent hover:bg-accent-hover text-[12px] font-semibold text-accent-ink transition cursor-pointer inline-flex items-center justify-center gap-1.5"
                >
                  <span>Open in Studio</span>
                  <IconArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="text-[12px] text-ivory-faint text-center py-2">
                Import or select a game to preview its board and move summary.
              </div>
            )}
          </aside>
        </div>
      </main>

      <UploadModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onUploadSuccess={() => {
          void fetchGames();
        }}
      />
    </div>
  );
}
