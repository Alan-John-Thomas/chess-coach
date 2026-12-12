import React, { useEffect, useRef, useState } from 'react';
import { useGameStore } from '../../store/useGameStore';
import { useChatStore } from '../../store/useChatStore';
import MessageBubble from './MessageBubble';
import QuickChips from './QuickChips';

export default function ChatPanel() {
  const currentGame = useGameStore((state) => state.currentGame);
  const currentFen = useGameStore((state) => state.currentFen);
  const currentMoveIndex = useGameStore((state) => state.currentMoveIndex);
  const currentMoveSan = useGameStore((state) =>
    state.currentMoveIndex >= 0 ? state.moves[state.currentMoveIndex] : null
  );

  const sessionId = useChatStore((state) => state.sessionId);
  const messages = useChatStore((state) => state.messages);
  const isLoadingHistory = useChatStore((state) => state.isLoadingHistory);
  const isSending = useChatStore((state) => state.isSending);
  const error = useChatStore((state) => state.error);
  const initSessionForGame = useChatStore((state) => state.initSessionForGame);
  const enterSandboxMode = useChatStore((state) => state.enterSandboxMode);
  const sendMessage = useChatStore((state) => state.sendMessage);
  const clearError = useChatStore((state) => state.clearError);

  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Sync chat session whenever the loaded game changes
  useEffect(() => {
    if (currentGame?.gameId) {
      void initSessionForGame(currentGame.gameId);
    } else {
      enterSandboxMode();
    }
  }, [currentGame?.gameId, initSessionForGame, enterSandboxMode]);

  // Keep newest messages scrolled into view
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isSending) return;
    setInput('');
    await sendMessage(trimmed, currentFen);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSubmit();
    }
  };

  const handleChipSelect = (prompt: string) => {
    void sendMessage(prompt, currentFen);
  };

  const contextLabel =
    currentMoveIndex >= 0 && currentMoveSan
      ? `Move ${Math.floor(currentMoveIndex / 2) + 1}${currentMoveIndex % 2 === 0 ? '.' : '...'} ${currentMoveSan}`
      : 'Start Position';

  return (
    <div className="flex flex-col h-full min-h-0 gap-3">
      {/* 1. Mode & Position Context Strip */}
      <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-surface/60 border border-white/10 text-[11px] shrink-0">
        <span className="text-white/55 font-medium truncate">
          {sessionId ? 'Game Session Active' : 'Sandbox Quick Explain'}
        </span>
        <span className="font-mono text-blue-300 bg-blue-500/10 border border-blue-500/20 px-2 py-0.5 rounded">
          {contextLabel}
        </span>
      </div>

      {/* 2. Scrollable Conversation Feed */}
      <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-3">
        {isLoadingHistory ? (
          <div className="h-full flex items-center justify-center text-xs text-white/40">
            Loading conversation history...
          </div>
        ) : messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-5 border border-dashed border-white/10 rounded-xl bg-surface/20">
            <div className="text-2xl mb-2">♟️</div>
            <div className="text-xs font-semibold text-white/80">
              Ask About This Position
            </div>
            <p className="text-[11px] text-white/45 mt-1 max-w-[260px]">
              Your question automatically attaches the current board FEN and Stockfish evaluation.
            </p>
          </div>
        ) : (
          messages.map((msg) => <MessageBubble key={msg.id} message={msg} />)
        )}

        {isSending && (
          <div className="flex items-start gap-2 text-xs text-white/50 px-1">
            <span className="inline-block w-2 h-2 mt-1 rounded-full bg-purple-400 animate-ping" />
            <span>Analyzing with Stockfish & DeepSeek-R1...</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* 3. Non-Blocking Error Banner */}
      {error && (
        <div className="flex items-center justify-between gap-2 rounded-lg bg-rose-500/10 border border-rose-500/20 px-3 py-1.5 text-[11px] text-rose-300 shrink-0">
          <span className="truncate" title={error}>
            {error}
          </span>
          <button
            type="button"
            onClick={clearError}
            className="shrink-0 text-rose-200 hover:text-white cursor-pointer font-medium"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 4. Quick Prompt Suggestions */}
      <QuickChips
        onSelect={handleChipSelect}
        disabled={isSending || isLoadingHistory}
        hasMovesPlayed={currentMoveIndex >= 0}
      />

      {/* 5. Composer Form */}
      <form onSubmit={handleSubmit} className="flex items-end gap-2 shrink-0">
        <textarea
          rows={2}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={isSending || isLoadingHistory}
          placeholder="Ask coach about plans, tactics, or mistakes..."
          className="flex-1 resize-none bg-surface border border-white/10 focus:border-blue-500/50 focus:outline-none rounded-xl px-3 py-2 text-xs text-white placeholder-white/35 disabled:opacity-50 select-text"
        />
        <button
          type="submit"
          disabled={!input.trim() || isSending || isLoadingHistory}
          className="px-3.5 py-2.5 bg-blue-600 hover:bg-blue-500 active:scale-95 text-white text-xs font-semibold rounded-xl transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
        >
          {isSending ? '...' : 'Ask'}
        </button>
      </form>
    </div>
  );
}
