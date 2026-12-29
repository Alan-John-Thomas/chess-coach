import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { isAxiosError } from 'axios';
import ChessboardPanel from '../components/board/ChessboardPanel';
import StockfishPanel from '../components/stockfish/StockfishPanel';
import ChatPanel from '../components/coach/ChatPanel';
import { useAuthStore } from '../store/useAuthStore';
import { useGameStore } from '../store/useGameStore';
import { useAnalysisStore } from '../store/useAnalysisStore';
import { useLlmStore } from '../store/useLlmStore';
import { gameApi } from '../api/gameApi';
import { formatPlayerName, formatResultLabel } from '../utils/formatters';
import { IconArrowLeft, IconSettings } from '../components/ui/Icons';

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

  const apiKey = useLlmStore((state) => state.apiKey);
  const serverConfigured = useLlmStore((state) => state.serverConfigured);
  const isSettingsOpen = useLlmStore((state) => state.isSettingsOpen);
  const toggleSettings = useLlmStore((state) => state.toggleSettings);

  const needsKey = serverConfigured === false && !(apiKey && apiKey.trim());
  const backendOffline = Boolean(
    analysisError && /network error|unable to reach|timeout|failed to fetch|econn/i.test(analysisError)
  );

  const [isLoadingGame, setIsLoadingGame] = useState(false);
  const [gameLoadError, setGameLoadError] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<'engine' | 'coach'>('engine');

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
    <div className="flex flex-col min-h-screen lg:h-screen w-full lg:w-screen studio-canvas text-ivory lg:overflow-hidden select-none">
      {/* Docked Full-Width Top Bar: Nav left, Account & Settings right */}
      <header className="h-11 bg-panel border-b border-line px-3 sm:px-4 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0 text-xs">
          <button
            type="button"
            onClick={() => navigate('/games')}
            className="flex items-center gap-1.5 text-ivory-muted hover:text-ivory transition cursor-pointer shrink-0 font-medium"
          >
            <IconArrowLeft className="w-3.5 h-3.5" />
            <span>Library</span>
          </button>

          <span className="text-line-strong shrink-0">/</span>

          <button
            type="button"
            onClick={() => navigate('/games')}
            className="flex items-center gap-1.5 text-ivory hover:text-accent-soft transition cursor-pointer shrink-0"
          >
            <img
              src="/images/brand-emblem.png"
              alt="Chess Coach"
              className="w-5 h-5 object-contain"
            />
            <span className="font-semibold text-[13px] tracking-[-0.01em]">Chess Coach</span>
          </button>

          {currentGame ? (
            <>
              <span className="hidden sm:inline text-line-strong shrink-0">/</span>
              <div className="hidden sm:flex items-center gap-2 min-w-0">
                <span className="text-ivory-muted truncate">
                  {formatPlayerName(currentGame.whitePlayer, 'White')}{' '}
                  <span className="text-ivory-faint">vs</span>{' '}
                  {formatPlayerName(currentGame.blackPlayer, 'Black')}
                </span>
                <span className="font-mono text-[11px] text-ivory-muted border border-line px-1.5 py-0.5 rounded bg-obsidian/50 shrink-0 tabular-nums">
                  {formatResultLabel(currentGame.result)}
                </span>
              </div>
            </>
          ) : (
            isLoadingGame && (
              <span className="hidden sm:inline text-ivory-faint">Loading game…</span>
            )
          )}
        </div>

        <div className="flex items-center gap-3 text-xs shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileTab('coach');
              toggleSettings();
            }}
            className={`relative h-7 px-2 rounded-[8px] flex items-center gap-1.5 transition cursor-pointer ${
              isSettingsOpen
                ? 'bg-surface text-ivory'
                : 'text-ivory-muted hover:text-ivory hover:bg-white/[0.055]'
            }`}
            title="AI provider & API key settings"
          >
            <IconSettings className="w-3.5 h-3.5" />
            <span className="hidden md:inline">AI settings</span>
            {needsKey && (
              <span className="w-1.5 h-1.5 rounded-full bg-peach shrink-0" />
            )}
          </button>
          <span className="w-[1px] h-3.5 bg-line" />
          <span className="text-ivory-faint hidden md:inline">{user?.email || ''}</span>
          <button
            type="button"
            onClick={handleLogout}
            className="text-ivory-muted hover:text-ivory transition cursor-pointer"
          >
            Sign out
          </button>
        </div>
      </header>

      {/* Compact Mobile Match Strip */}
      {currentGame && (
        <div className="sm:hidden bg-panel border-b border-line px-3 py-1.5 flex items-center justify-between gap-2 text-xs shrink-0">
          <span className="text-ivory truncate min-w-0">
            {formatPlayerName(currentGame.whitePlayer, 'White')}{' '}
            <span className="text-ivory-faint mx-0.5">vs</span>{' '}
            {formatPlayerName(currentGame.blackPlayer, 'Black')}
          </span>
          <span className="font-mono text-[11px] text-ivory-muted border border-line px-1.5 py-0.5 rounded bg-obsidian/50 shrink-0 tabular-nums">
            {formatResultLabel(currentGame.result)}
          </span>
        </div>
      )}

      {/* Edge-to-Edge Docked 3-Column Workbench (Stacked + Tabbed on < lg) */}
      <main className="relative flex-1 flex flex-col lg:grid lg:grid-cols-[276px_minmax(0,1fr)_340px] xl:grid-cols-[296px_minmax(0,1fr)_368px] lg:overflow-hidden min-h-0">
        {/* Subtle Floating Status Pill (replaces full-width layout-shifting banner) */}
        {(gameLoadError || backendOffline) && (
          <div className="fixed lg:absolute top-14 lg:top-2.5 left-1/2 -translate-x-1/2 z-30 max-w-[calc(100%-24px)] px-3.5 py-1.5 rounded-full border border-peach/35 bg-panel/95 backdrop-blur-md shadow-[0_8px_24px_rgba(0,0,0,0.45)] text-xs text-peach-soft flex items-center gap-2.5">
            <span className="w-1.5 h-1.5 rounded-full bg-peach shrink-0" />
            <span className="truncate">
              {gameLoadError
                ? `Unable to load game: ${gameLoadError}`
                : 'Analysis server unreachable'}
            </span>
            {gameLoadError ? (
              <button
                type="button"
                onClick={() => navigate('/games')}
                className="font-medium underline underline-offset-2 hover:text-ivory cursor-pointer shrink-0"
              >
                Library
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void analyzePosition(displayedFen)}
                className="font-medium underline underline-offset-2 hover:text-ivory cursor-pointer shrink-0"
              >
                Retry
              </button>
            )}
          </div>
        )}

        {/* Left: Docked Engine & Moves */}
        <aside
          className={`order-3 lg:order-1 ${
            mobileTab === 'engine' ? 'flex' : 'hidden'
          } lg:flex bg-panel border-t lg:border-t-0 lg:border-r border-line flex-col overflow-hidden h-[58vh] min-h-[380px] lg:h-auto lg:min-h-0`}
        >
          <div className="px-4 h-10 flex items-center justify-between shrink-0">
            <span className="text-[13px] font-semibold text-ivory tracking-[-0.01em]">Engine</span>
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
          <StockfishPanel backendOffline={backendOffline} />
        </aside>

        {/* Center: Open Board Stage (First on mobile, center on desktop) */}
        <section className="order-1 lg:order-2 px-2 sm:px-4 lg:px-5 pt-2.5 pb-2 flex flex-col items-center justify-start lg:overflow-hidden min-h-0 shrink-0 lg:shrink">
          <ChessboardPanel />
        </section>

        {/* Mobile Tab Switcher (< lg only) */}
        <div className="order-2 lg:hidden bg-panel border-y border-line p-1 grid grid-cols-2 gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setMobileTab('engine')}
            className={`h-9 rounded text-xs font-medium inline-flex items-center justify-center gap-2 transition cursor-pointer ${
              mobileTab === 'engine'
                ? 'bg-accent text-accent-ink font-semibold'
                : 'text-ivory-muted hover:text-ivory'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                analysisError
                  ? 'bg-[#d94848]'
                  : isAnalyzing
                  ? 'bg-gold animate-pulse'
                  : mobileTab === 'engine'
                  ? 'bg-accent-ink/70'
                  : 'bg-[#5c9c49]'
              }`}
            />
            <span>Engine & Moves</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('coach')}
            className={`h-9 rounded text-xs font-medium inline-flex items-center justify-center gap-2 transition cursor-pointer ${
              mobileTab === 'coach'
                ? 'bg-accent text-accent-ink font-semibold'
                : 'text-ivory-muted hover:text-ivory'
            }`}
          >
            <span>Coach</span>
          </button>
        </div>

        {/* Right: Docked Coach Thread */}
        <aside
          className={`order-4 lg:order-3 ${
            mobileTab === 'coach' ? 'flex' : 'hidden'
          } lg:flex bg-panel border-t lg:border-t-0 lg:border-l border-line flex-col overflow-hidden h-[62vh] min-h-[420px] lg:h-auto lg:min-h-0`}
        >
          <div className="px-4 h-10 flex items-center justify-between shrink-0">
            <span className="text-[13px] font-semibold text-ivory tracking-[-0.01em]">Coach</span>
          </div>
          <ChatPanel />
        </aside>
      </main>
    </div>
  );
}
