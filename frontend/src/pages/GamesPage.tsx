import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { isAxiosError } from 'axios';
import { gameApi } from '../api/gameApi';
import { useAuthStore } from '../store/useAuthStore';
import { useGameStore } from '../store/useGameStore';
import { useAnalysisStore } from '../store/useAnalysisStore';
import { GameSummaryDto } from '../types';
import UploadModal from '../components/game/UploadModal';

function resultBadgeClasses(result: string): string {
  if (result === '1-0') return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
  if (result === '0-1') return 'bg-rose-500/15 text-rose-300 border-rose-500/30';
  return 'bg-white/10 text-white/70 border-white/15';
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
    <div className="min-h-screen bg-obsidian text-white flex flex-col font-sans">
      {/* Header */}
      <header className="h-14 border-b border-white/10 px-6 flex items-center justify-between bg-panel shrink-0">
        <div className="flex items-center gap-3">
          <span className="text-xl">♟️</span>
          <span className="font-bold text-base tracking-tight text-white/95">Chess Coach</span>
          <span className="text-xs px-2 py-0.5 rounded-full bg-surface text-white/70 border border-white/10 font-medium">
            Library
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <button
            type="button"
            onClick={handleOpenSandbox}
            className="px-3 py-1.5 rounded-lg bg-surface hover:bg-surface-hover border border-white/10 text-white/80 hover:text-white transition cursor-pointer font-medium"
          >
            Sandbox Board →
          </button>
          <div className="w-[1px] h-4 bg-white/10" />
          <span className="text-white/50">{user?.email || 'Guest'}</span>
          <button
            type="button"
            onClick={handleLogout}
            className="px-2.5 py-1.5 bg-surface hover:bg-surface-hover border border-white/10 rounded-md text-white/70 hover:text-white transition cursor-pointer"
          >
            Logout
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-6 py-8">
        {/* Title & Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">My Games</h1>
            <p className="text-xs text-white/50 mt-1">
              Upload PGN files or select any saved game to launch Stockfish & AI Coach analysis.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsUploadOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-95 text-xs font-semibold text-white transition cursor-pointer shadow-lg shrink-0"
          >
            + Upload PGN
          </button>
        </div>

        {/* Search Filter */}
        <div className="mb-5">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by player name or event..."
            className="w-full bg-panel border border-white/10 focus:border-blue-500/50 focus:outline-none rounded-xl px-4 py-2.5 text-xs text-white placeholder-white/35"
          />
        </div>

        {/* Error Banner */}
        {error && (
          <div className="mb-5 flex items-center justify-between gap-3 rounded-xl bg-rose-500/10 border border-rose-500/25 px-4 py-3 text-xs text-rose-300">
            <span>Unable to load games: {error}</span>
            <button
              type="button"
              onClick={() => void fetchGames()}
              className="px-3 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 font-medium cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* Loading State */}
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-20 rounded-2xl bg-panel border border-white/10 animate-pulse"
              />
            ))}
          </div>
        ) : filteredGames.length === 0 ? (
          <div className="rounded-2xl bg-panel border border-dashed border-white/15 p-12 text-center">
            <div className="text-3xl mb-3">📂</div>
            <div className="text-sm font-semibold text-white/85">
              {games.length === 0 ? 'No PGN games uploaded yet' : 'No games match your search'}
            </div>
            <p className="text-xs text-white/45 mt-1 max-w-sm mx-auto">
              {games.length === 0
                ? 'Import your first `.pgn` file to analyze moves with Stockfish 16 and DeepSeek-R1.'
                : 'Try clearing your search filter or upload a new game.'}
            </p>
            {games.length === 0 && (
              <button
                type="button"
                onClick={() => setIsUploadOpen(true)}
                className="mt-4 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white cursor-pointer"
              >
                Upload First PGN
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredGames.map((game) => (
              <div
                key={game.gameId}
                className="bg-panel border border-white/10 hover:border-white/20 rounded-2xl px-5 py-4 flex items-center justify-between gap-4 transition shadow-lg"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="text-sm font-semibold text-white">
                      {game.whitePlayer} <span className="text-white/40 font-normal">vs</span>{' '}
                      {game.blackPlayer}
                    </span>
                    <span
                      className={`text-[11px] font-mono font-semibold px-2 py-0.5 rounded border ${resultBadgeClasses(
                        game.result
                      )}`}
                    >
                      {game.result}
                    </span>
                  </div>

                  <div className="text-xs text-white/45 mt-1 flex items-center gap-2 flex-wrap">
                    <span>{game.event || 'Casual / Uploaded Game'}</span>
                    <span>•</span>
                    <span className="font-mono">
                      {game.gameDate || new Date(game.uploadedAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => navigate(`/analysis/${game.gameId}`)}
                  className="px-4 py-2 rounded-xl bg-surface hover:bg-blue-600 border border-white/10 hover:border-blue-500 text-xs font-semibold text-white transition cursor-pointer shrink-0"
                >
                  Analyze →
                </button>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* PGN Upload Modal */}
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
