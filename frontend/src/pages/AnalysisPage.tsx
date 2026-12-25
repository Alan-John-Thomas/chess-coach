import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { isAxiosError } from 'axios';
import ChessboardPanel from '../components/board/ChessboardPanel';
import StockfishPanel from '../components/stockfish/StockfishPanel';
import ChatPanel from '../components/coach/ChatPanel';
import { useAuthStore } from '../store/useAuthStore';
import { useGameStore } from '../store/useGameStore';
import { useAnalysisStore } from '../store/useAnalysisStore';
import { gameApi } from '../api/gameApi';
import { formatPlayerName, formatResultLabel } from '../utils/formatters';
import { IconArrowLeft } from '../components/ui/Icons';

export default function AnalysisPage() {
  const { gameId } = useParams<{ gameId?: string }>();
  const navigate = useNavigate();
  const logout = useAuthStore((state) => state.logout);
  const user = useAuthStore((state) => state.user);

  const currentGame = useGameStore((state) => state.currentGame);
  const currentFen = useGameStore((state) => state.currentFen);
  const activeVariation = useGameStore((state) => state.activeVariation);
  const setGame = useGameStore((state) => state.setGame);

  const analyzePosition = useAnalysisStore((state) => state.analyzePosition);
  const clearAnalysis = useAnalysisStore((state) => state.clearAnalysis);
  const isAnalyzing = useAnalysisStore((state) => state.isAnalyzing);
  const analysisError = useAnalysisStore((state) => state.error);

  const [isLoadingGame, setIsLoadingGame] = useState(false);
  const [gameLoadError, setGameLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!gameId || currentGame?.gameId === gameId) return;

    let cancelled = false;
    setIsLoadingGame(true);
    setGameLoadError(null);
    clearAnalysis();

    gameApi
      .getGameDetail(gameId)
      .then((detail) => {
        if (!cancelled) {
          setGame(detail);
          setIsLoadingGame(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          const message = isAxiosError(err)
            ? err.response?.data?.message || err.message
            : 'Failed to load game';
          setGameLoadError(message);
          setIsLoadingGame(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [gameId, currentGame?.gameId, setGame, clearAnalysis]);

  const displayedFen = activeVariation
    ? activeVariation.fens[activeVariation.stepIndex] || currentFen
    : currentFen;

  useEffect(() => {
    const isCached = Boolean(useAnalysisStore.getState().analysesByFen[displayedFen]);
    if (isCached) {
      void analyzePosition(displayedFen);
      return;
    }

    const timer = setTimeout(() => {
      void analyzePosition(displayedFen);
    }, 250);

    return () => clearTimeout(timer);
  }, [displayedFen, analyzePosition]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="flex flex-col h-screen w-screen studio-canvas text-ivory overflow-hidden select-none p-3 gap-3">
      {/* Floating Header Bar */}
      <header className="h-12 floating-panel rounded-lg px-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate('/games')}
            className="flex items-center gap-2 text-ivory hover:text-accent-soft transition cursor-pointer shrink-0"
          >
            <img
              src="/images/brand-emblem.png"
              alt="Chess Coach"
              className="w-6 h-6 object-contain"
            />
            <span className="font-display font-semibold text-[16px] tracking-tight">Chess Coach</span>
          </button>

          <span className="w-[1px] h-4 bg-line shrink-0" />

          {currentGame ? (
            <div className="flex items-center gap-2 min-w-0 text-xs">
              <span className="text-ivory truncate">
                {formatPlayerName(currentGame.whitePlayer, 'White')}{' '}
                <span className="text-ivory-faint mx-0.5">vs</span>{' '}
                {formatPlayerName(currentGame.blackPlayer, 'Black')}
              </span>
              <span className="font-mono text-[11px] text-ivory-muted border border-line px-1.5 py-0.5 rounded-[4px] bg-obsidian/50 shrink-0 tabular-nums">
                {formatResultLabel(currentGame.result)}
              </span>
            </div>
          ) : (
            <span className="text-xs text-ivory-faint">
              {isLoadingGame ? 'Loading game…' : 'Analysis board'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-4 text-xs shrink-0">
          <button
            type="button"
            onClick={() => navigate('/games')}
            className="text-ivory-muted hover:text-ivory transition cursor-pointer inline-flex items-center gap-1"
          >
            <IconArrowLeft className="w-3.5 h-3.5" />
            <span>Library</span>
          </button>
          <span className="w-[1px] h-3.5 bg-line" />
          <span className="text-ivory-faint hidden sm:inline font-mono">{user?.email || ''}</span>
          <button
            type="button"
            onClick={handleLogout}
            className="text-ivory-muted hover:text-ivory transition cursor-pointer"
          >
            Sign out
          </button>
        </div>
      </header>

      {/* Error Strip */}
      {gameLoadError && (
        <div className="px-4 py-2 rounded-lg border border-[#d94848]/40 bg-[#d94848]/10 text-xs text-[#f28b8b] flex items-center justify-between shrink-0">
          <span>Unable to load game: {gameLoadError}</span>
          <button
            type="button"
            onClick={() => navigate('/games')}
            className="underline underline-offset-2 hover:text-ivory cursor-pointer"
          >
            Back to library
          </button>
        </div>
      )}

      {/* Subtle Floating 3-Column Workbench */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-[276px_minmax(0,1fr)_344px] xl:grid-cols-[296px_minmax(0,1fr)_372px] gap-3 overflow-hidden min-h-0">
        {/* Left: Floating Engine, Graph & Chess.com-style Annotated Moves */}
        <aside className="floating-panel rounded-lg flex flex-col overflow-hidden min-h-0">
          <div className="px-4 h-9 border-b border-line/80 flex items-center justify-between shrink-0">
            <span className="text-[10px] font-semibold text-ivory-faint uppercase tracking-[0.12em]">
              Engine
            </span>
            <span
              className={`w-2 h-2 rounded-full ${
                analysisError
                  ? 'bg-[#d94848]'
                  : isAnalyzing
                  ? 'bg-gold animate-pulse'
                  : 'bg-[#5c9c49]'
              }`}
              title={
                analysisError
                  ? 'Engine unavailable'
                  : isAnalyzing
                  ? 'Calculating'
                  : 'Ready'
              }
            />
          </div>
          <StockfishPanel />
        </aside>

        {/* Center: Open Board Stage shifted slightly upward for fuller hero presence */}
        <section className="px-4 pt-1 pb-2 flex flex-col items-center justify-start overflow-hidden min-h-0">
          <ChessboardPanel />
        </section>

        {/* Right: Floating Coach Thread */}
        <aside className="floating-panel rounded-lg flex flex-col overflow-hidden min-h-0">
          <div className="px-4 h-9 border-b border-line/80 flex items-center justify-between shrink-0">
            <span className="text-[10px] font-semibold text-ivory-faint uppercase tracking-[0.12em]">
              Coach
            </span>
            <span className="text-[10px] font-mono text-ivory-faint">Stockfish + LLM</span>
          </div>
          <ChatPanel />
        </aside>
      </main>
    </div>
  );
}
