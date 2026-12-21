import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { isAxiosError } from 'axios';
import { gameApi } from '../api/gameApi';
import { useAuthStore } from '../store/useAuthStore';
import { useGameStore } from '../store/useGameStore';
import { useAnalysisStore } from '../store/useAnalysisStore';
import { GameSummaryDto } from '../types';
import UploadModal from '../components/game/UploadModal';
import {
  formatPlayerName,
  formatResultLabel,
  isBlackWin,
  isWhiteWin,
} from '../utils/formatters';
import {
  BrandKnightMark,
  IconArrowRight,
  IconSearch,
  IconUpload,
} from '../components/ui/Icons';

function resultClasses(result: string): string {
  if (isWhiteWin(result)) return 'text-mint-soft border-mint/30 bg-mint/10';
  if (isBlackWin(result)) return 'text-peach-soft border-peach/30 bg-peach/10';
  return 'text-ivory-muted border-line bg-surface';
}

export default function GamesPage() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const resetGame = useGameStore((state) => state.resetGame);
  const clearAnalysis = useAnalysisStore((state) => state.clearAnalysis);

  const [games, setGames] = useState<GameSummaryDto[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isUploadOpen, setIsUploadOpen] = useState(false);

  const fetchGames = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await gameApi.getUserGames();
      setGames(data);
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

  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return games;
    return games.filter(
      (g) =>
        g.whitePlayer.toLowerCase().includes(q) ||
        g.blackPlayer.toLowerCase().includes(q) ||
        (g.event && g.event.toLowerCase().includes(q))
    );
  }, [games, searchQuery]);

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
    <div className="min-h-screen pine-canvas text-ivory flex flex-col p-3 gap-3">
      {/* Floating Header */}
      <header className="h-12 floating-panel rounded-lg px-5 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5">
          <BrandKnightMark className="w-5 h-5 text-board-light" />
          <span className="font-semibold text-sm tracking-tight text-ivory">Chess Coach</span>
        </div>

        <div className="flex items-center gap-4 text-xs">
          <button
            type="button"
            onClick={handleOpenSandbox}
            className="text-ivory-muted hover:text-ivory transition cursor-pointer inline-flex items-center gap-1"
          >
            <span>Open board</span>
            <IconArrowRight className="w-3.5 h-3.5" />
          </button>
          <span className="w-[1px] h-3.5 bg-line" />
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

      {/* Main Content */}
      <main className="flex-1 w-full max-w-4xl mx-auto px-6 py-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-line">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ivory">Games</h1>
            <p className="text-xs text-ivory-faint mt-1">
              {games.length} {games.length === 1 ? 'saved game' : 'saved games'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsUploadOpen(true)}
            className="h-9 px-3.5 rounded bg-mint-deep hover:bg-mint-deep-hover text-xs font-medium text-ivory transition cursor-pointer inline-flex items-center gap-2 shrink-0"
          >
            <IconUpload className="w-3.5 h-3.5" />
            <span>Import PGN</span>
          </button>
        </div>

        {/* Search Input */}
        <div className="relative mt-5 mb-4">
          <IconSearch className="w-4 h-4 text-ivory-faint absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search player or event"
            className="w-full bg-panel border border-line focus:border-line-strong focus:outline-none rounded pl-9 pr-3 py-2 text-[13px] text-ivory placeholder-ivory-faint"
          />
        </div>

        {/* Error Strip */}
        {error && (
          <div className="mb-4 border-l-2 border-peach bg-peach/10 px-3.5 py-2.5 text-xs text-peach-soft flex items-center justify-between gap-3">
            <span>Unable to load games: {error}</span>
            <button
              type="button"
              onClick={() => void fetchGames()}
              className="underline underline-offset-2 hover:text-ivory cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* Games Ledger */}
        {isLoading ? (
          <div className="divide-y divide-line border-y border-line">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-16 bg-panel/40 animate-pulse" />
            ))}
          </div>
        ) : filteredGames.length === 0 ? (
          <div className="border border-dashed border-line rounded-md py-16 px-6 text-center">
            <div className="w-12 h-12 rounded-[6px] bg-peach/90 flex items-center justify-center p-1.5 mx-auto mb-3 border border-ivory/15">
              <img src="/pieces/bK.png" alt="" className="w-full h-full object-contain" />
            </div>
            <div className="text-sm font-medium text-ivory">
              {games.length === 0 ? 'No games yet' : 'No matching games'}
            </div>
            <p className="text-xs text-ivory-faint mt-1 max-w-xs mx-auto">
              {games.length === 0
                ? 'Import a single-game .pgn file to review it with Stockfish and the coach.'
                : 'Clear the search filter or import another game.'}
            </p>
            {games.length === 0 && (
              <button
                type="button"
                onClick={() => setIsUploadOpen(true)}
                className="mt-4 h-9 px-3.5 rounded bg-mint-deep hover:bg-mint-deep-hover text-xs font-medium text-ivory cursor-pointer"
              >
                Import first PGN
              </button>
            )}
          </div>
        ) : (
          <div className="border-y border-line divide-y divide-line">
            {filteredGames.map((game) => (
              <button
                key={game.gameId}
                type="button"
                onClick={() => navigate(`/analysis/${game.gameId}`)}
                className="w-full py-3.5 px-2 flex items-center justify-between gap-4 hover:bg-panel transition cursor-pointer text-left group"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="text-[14px] font-medium text-ivory group-hover:text-mint-soft transition">
                      {formatPlayerName(game.whitePlayer, 'White')}{' '}
                      <span className="text-ivory-faint font-normal">vs</span>{' '}
                      {formatPlayerName(game.blackPlayer, 'Black')}
                    </span>
                    <span
                      className={`text-[10px] font-mono font-medium px-1.5 py-0.5 rounded-[3px] border tabular-nums ${resultClasses(
                        game.result
                      )}`}
                    >
                      {formatResultLabel(game.result)}
                    </span>
                  </div>

                  <div className="text-xs text-ivory-faint mt-1 flex items-center gap-2">
                    <span>{game.event || 'Uploaded game'}</span>
                    <span>·</span>
                    <span className="font-mono tabular-nums">
                      {game.gameDate || new Date(game.uploadedAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>

                <span className="text-xs text-ivory-faint group-hover:text-ivory transition inline-flex items-center gap-1 shrink-0">
                  <span>Analyze</span>
                  <IconArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
            ))}
          </div>
        )}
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
