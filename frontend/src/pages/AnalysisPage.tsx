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
      {/* Blended Borderless Top Bar (Lichess-style: no hard dividing line) */}
      <header className="h-12 px-3 sm:px-5 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0 text-[13px]">
          <button
            type="button"
            onClick={() => navigate('/games')}
            className="flex items-center gap-1.5 text-ivory-muted hover:text-ivory transition cursor-pointer shrink-0 font-medium"
          >
            <IconArrowLeft className="w-3.5 h-3.5" />
            <span>Library</span>
          </button>

          <span className="text-ivory-faint/40 shrink-0">/</span>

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
            <span className="font-semibold text-[14px] tracking-[-0.01em]">Chess Coach</span>
          </button>

          {currentGame ? (
            <>
              <span className="hidden sm:inline text-ivory-faint/40 shrink-0">/</span>
              <div className="hidden sm:flex items-center gap-2 min-w-0 text-[12px]">
                <span className="text-ivory-muted truncate">
                  {formatPlayerName(currentGame.whitePlayer, 'White')}{' '}
                  <span className="text-ivory-faint">vs</span>{' '}
                  {formatPlayerName(currentGame.blackPlayer, 'Black')}
                </span>
                <span className="text-[11px] font-semibold text-ivory-muted px-2 py-0.5 rounded-full bg-surface shrink-0 tabular-nums">
                  {formatResultLabel(currentGame.result)}
                </span>
              </div>
            </>
          ) : (
            isLoadingGame && (
              <span className="hidden sm:inline text-[12px] text-ivory-faint">Loading game…</span>
            )
          )}
        </div>

        {(gameLoadError || backendOffline) && (
          <div className="hidden lg:flex items-center gap-2.5 h-8 pl-3 pr-1.5 rounded-full bg-panel ring-1 ring-white/[0.08] text-[12px] font-medium text-ivory tracking-[-0.005em] shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-[#d45252] shrink-0" />
            <span className="truncate max-w-[260px]">
              {gameLoadError
                ? `Unable to load game: ${gameLoadError}`
                : 'Analysis server unreachable'}
            </span>
            {gameLoadError ? (
              <button
                type="button"
                onClick={() => navigate('/games')}
                className="h-6 px-2.5 rounded-full bg-surface hover:bg-surface-hover text-[11px] font-semibold text-ivory transition cursor-pointer shrink-0"
              >
                Library
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void analyzePosition(displayedFen)}
                className="h-6 px-2.5 rounded-full bg-surface hover:bg-surface-hover text-[11px] font-semibold text-ivory transition cursor-pointer shrink-0"
              >
                Retry
              </button>
            )}
          </div>
        )}

        <div className="flex items-center gap-2.5 text-[12px] shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileTab('coach');
              toggleSettings();
            }}
            className={`relative h-8 px-2.5 rounded-[8px] flex items-center gap-1.5 transition cursor-pointer ${
              isSettingsOpen
                ? 'bg-surface text-ivory'
                : 'text-ivory-muted hover:text-ivory hover:bg-surface/70'
            }`}
            title="AI provider & API key settings"
          >
            <IconSettings className="w-3.5 h-3.5" />
            <span className="hidden md:inline font-medium">Settings</span>
            {needsKey && (
              <span className="w-1.5 h-1.5 rounded-full bg-peach shrink-0" />
            )}
          </button>
          <span className="text-ivory-faint hidden md:inline">{user?.email || ''}</span>
          <button
            type="button"
            onClick={handleLogout}
            className="h-8 px-2 rounded-[8px] text-ivory-muted hover:text-ivory hover:bg-surface/70 transition cursor-pointer"
          >
            Sign out
          </button>
        </div>
      </header>

      {/* Compact Mobile Match Strip */}
      {currentGame && (
        <div className="sm:hidden mx-2 mb-1 bg-panel rounded-[10px] px-3 py-1.5 flex items-center justify-between gap-2 text-xs shrink-0">
          <span className="text-ivory truncate min-w-0">
            {formatPlayerName(currentGame.whitePlayer, 'White')}{' '}
            <span className="text-ivory-faint mx-0.5">vs</span>{' '}
            {formatPlayerName(currentGame.blackPlayer, 'Black')}
          </span>
          <span className="text-[11px] font-semibold text-ivory-muted px-2 py-0.5 rounded-full bg-surface shrink-0 tabular-nums">
            {formatResultLabel(currentGame.result)}
          </span>
        </div>
      )}

      {/* Mobile Status Banner (never overlaps the board) */}
      {(gameLoadError || backendOffline) && (
        <div className="lg:hidden mx-2.5 mb-2 h-9 pl-3 pr-1.5 rounded-[10px] bg-panel ring-1 ring-white/[0.08] text-[12px] font-medium text-ivory flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-1.5 h-1.5 rounded-full bg-[#d45252] shrink-0" />
            <span className="truncate">
              {gameLoadError
                ? `Unable to load game: ${gameLoadError}`
                : 'Analysis server unreachable'}
            </span>
          </div>
          {gameLoadError ? (
            <button
              type="button"
              onClick={() => navigate('/games')}
              className="h-6 px-2.5 rounded-[6px] bg-surface hover:bg-surface-hover text-[11px] font-semibold text-ivory transition cursor-pointer shrink-0"
            >
              Library
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void analyzePosition(displayedFen)}
              className="h-6 px-2.5 rounded-[6px] bg-surface hover:bg-surface-hover text-[11px] font-semibold text-ivory transition cursor-pointer shrink-0"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {/* Soft Tonal 3-Column Workbench (no full-height vertical grid walls) */}
      <main className="relative flex-1 flex flex-col lg:grid lg:grid-cols-[276px_minmax(0,1fr)_344px] xl:grid-cols-[296px_minmax(0,1fr)_372px] gap-3 px-2.5 pb-3 pt-1 lg:px-4 lg:pb-4 lg:pt-1 lg:overflow-hidden min-h-0">

        {/* Left: Soft Borderless Engine & Moves Panel */}
        <aside
          className={`order-3 lg:order-1 ${
            mobileTab === 'engine' ? 'flex' : 'hidden'
          } lg:flex bg-panel rounded-[12px] shadow-[0_2px_14px_rgba(0,0,0,0.24)] flex-col overflow-hidden h-[58vh] min-h-[380px] lg:h-auto lg:min-h-0`}
        >
          <div className="px-4 pt-3.5 pb-2 flex items-center justify-between shrink-0">
            <span className="text-[14px] font-semibold text-ivory tracking-[-0.01em]">Engine</span>
            <span
              className={`w-2 h-2 rounded-full ${
                analysisError
                  ? 'bg-[#d45252]'
                  : isAnalyzing
                  ? 'bg-gold animate-pulse'
                  : 'bg-[#5fa853]'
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
        <section className="order-1 lg:order-2 flex flex-col items-center justify-center lg:overflow-hidden min-h-0 shrink-0 lg:shrink">
          <ChessboardPanel />
        </section>

        {/* Mobile Tab Switcher (< lg only) */}
        <div className="order-2 lg:hidden bg-panel rounded-[10px] p-1 grid grid-cols-2 gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setMobileTab('engine')}
            className={`h-9 rounded-[8px] text-[12px] font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer ${
              mobileTab === 'engine'
                ? 'bg-surface-hover text-ivory'
                : 'text-ivory-muted hover:text-ivory'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                analysisError
                  ? 'bg-[#d45252]'
                  : isAnalyzing
                  ? 'bg-gold animate-pulse'
                  : 'bg-[#5fa853]'
              }`}
            />
            <span>Engine & Moves</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('coach')}
            className={`h-9 rounded-[8px] text-[12px] font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer ${
              mobileTab === 'coach'
                ? 'bg-surface-hover text-ivory'
                : 'text-ivory-muted hover:text-ivory'
            }`}
          >
            <span>Coach</span>
          </button>
        </div>

        {/* Right: Soft Borderless Coach Panel */}
        <aside
          className={`order-4 lg:order-3 ${
            mobileTab === 'coach' ? 'flex' : 'hidden'
          } lg:flex bg-panel rounded-[12px] shadow-[0_2px_14px_rgba(0,0,0,0.24)] flex-col overflow-hidden h-[62vh] min-h-[420px] lg:h-auto lg:min-h-0`}
        >
          <div className="px-4 pt-3.5 pb-2 flex items-center justify-between shrink-0">
            <span className="text-[14px] font-semibold text-ivory tracking-[-0.01em]">Coach</span>
          </div>
          <ChatPanel />
        </aside>
      </main>
    </div>
  );
}
