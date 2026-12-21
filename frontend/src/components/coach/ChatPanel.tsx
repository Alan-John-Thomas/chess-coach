import React, { useEffect, useRef, useState } from 'react';
import { useGameStore } from '../../store/useGameStore';
import { useChatStore } from '../../store/useChatStore';
import { toSanMove } from '../../utils/formatters';
import MessageBubble from './MessageBubble';
import QuickChips from './QuickChips';
import { IconClose, IconSend } from '../ui/Icons';

export default function ChatPanel() {
  const currentGame = useGameStore((state) => state.currentGame);
  const currentFen = useGameStore((state) => state.currentFen);
  const currentMoveIndex = useGameStore((state) => state.currentMoveIndex);
  const fens = useGameStore((state) => state.fens);
  const rawMove = useGameStore((state) =>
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

  useEffect(() => {
    if (currentGame?.gameId) {
      void initSessionForGame(currentGame.gameId);
    } else {
      enterSandboxMode();
    }
  }, [currentGame?.gameId, initSessionForGame, enterSandboxMode]);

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
    currentMoveIndex >= 0 && rawMove
      ? `${Math.floor(currentMoveIndex / 2) + 1}${
          currentMoveIndex % 2 === 0 ? '.' : '...'
        } ${toSanMove(fens[currentMoveIndex], rawMove)}`
      : 'Start';

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Sub-header Context Strip */}
      <div className="px-4 py-2 border-b border-line flex items-center justify-between text-[11px] shrink-0">
        <span className="text-ivory-faint">
          {sessionId ? 'Game thread' : 'Position review'}
        </span>
        <span className="font-mono text-ivory-muted tabular-nums">
          {contextLabel}
        </span>
      </div>

      {/* Conversation Feed */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-4">
        {isLoadingHistory ? (
          <div className="h-full flex items-center justify-center text-xs text-ivory-faint">
            Loading thread…
          </div>
        ) : messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6">
            <img
              src="/pieces/wN.png"
              alt="Coach"
              className="w-10 h-10 object-contain opacity-65 mb-3"
            />
            <div className="text-sm font-medium text-ivory">
              Ask about this position
            </div>
            <p className="text-xs text-ivory-faint mt-1.5 max-w-[240px] leading-relaxed">
              Questions include the current FEN and Stockfish evaluation automatically.
            </p>
          </div>
        ) : (
          messages.map((msg) => <MessageBubble key={msg.id} message={msg} />)
        )}

        {isSending && (
          <div className="text-xs text-ivory-faint font-mono">
            Evaluating position…
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Error Bar */}
      {error && (
        <div className="mx-4 mb-2 flex items-center justify-between gap-2 border-l-2 border-peach bg-peach/8 px-3 py-1.5 text-[11px] text-peach-soft shrink-0">
          <span className="truncate" title={error}>
            {error}
          </span>
          <button
            type="button"
            onClick={clearError}
            className="shrink-0 hover:text-ivory cursor-pointer"
            title="Dismiss"
          >
            <IconClose className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Composer Area */}
      <div className="px-4 py-3 border-t border-line/80 space-y-2.5 shrink-0 bg-obsidian/25">
        <QuickChips
          onSelect={handleChipSelect}
          disabled={isSending || isLoadingHistory}
          hasMovesPlayed={currentMoveIndex >= 0}
        />

        <form onSubmit={handleSubmit} className="flex items-end gap-2">
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isSending || isLoadingHistory}
            placeholder="Ask about plans, tactics, or candidate moves…"
            className="flex-1 resize-none bg-obsidian border border-line focus:border-line-strong focus:outline-none rounded px-3 py-2 text-[13px] text-ivory placeholder-ivory-faint disabled:opacity-50 select-text"
          />
          <button
            type="submit"
            disabled={!input.trim() || isSending || isLoadingHistory}
            className="h-9 w-9 flex items-center justify-center bg-mint-deep hover:bg-mint-deep-hover text-ivory rounded transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed shrink-0"
            title="Send (Enter)"
          >
            <IconSend className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
