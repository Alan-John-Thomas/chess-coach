import React, { useEffect, useRef, useState } from 'react';
import { useGameStore } from '../../store/useGameStore';
import { useChatStore } from '../../store/useChatStore';
import { LLM_PROVIDER_OPTIONS, useLlmStore } from '../../store/useLlmStore';
import { toSanMove } from '../../utils/formatters';
import MessageBubble from './MessageBubble';
import QuickChips from './QuickChips';
import LlmConnectPanel from './LlmConnectPanel';
import { IconClose, IconSend, IconStop } from '../ui/Icons';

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
  const retryMessage = useChatStore((state) => state.retryMessage);
  const cancelSending = useChatStore((state) => state.cancelSending);
  const clearError = useChatStore((state) => state.clearError);

  const provider = useLlmStore((s) => s.provider);
  const apiKey = useLlmStore((s) => s.apiKey);
  const model = useLlmStore((s) => s.model);
  const serverConfigured = useLlmStore((s) => s.serverConfigured);
  const isSettingsOpen = useLlmStore((s) => s.isSettingsOpen);
  const checkServerStatus = useLlmStore((s) => s.checkServerStatus);
  const setSettingsOpen = useLlmStore((s) => s.setSettingsOpen);

  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    void checkServerStatus();
  }, [checkServerStatus]);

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

  // Auto-expand composer textarea up to ~120px
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [input]);

  const hasUserKey = Boolean(apiKey && apiKey.trim());
  const needsKey = serverConfigured === false && !hasUserKey;

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isSending || needsKey) return;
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
    if (needsKey) {
      setSettingsOpen(true);
      return;
    }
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
      {/* Sub-header Context Strip (Start stays sans-serif; mono only for SAN) */}
      <div className="px-4 pb-2.5 pt-0.5 border-b border-line flex items-center justify-between gap-2 text-[12px] shrink-0">
        <span className="text-ivory-muted/85 truncate">
          {sessionId ? 'Game thread' : 'Position review'} ·{' '}
          <span
            className={`text-ivory ${
              currentMoveIndex >= 0 ? 'font-mono tabular-nums' : 'font-medium'
            }`}
          >
            {contextLabel}
          </span>
        </span>
        {needsKey && (
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="shrink-0 text-[11px] font-medium text-peach-soft hover:text-ivory underline underline-offset-2 cursor-pointer"
          >
            Add API key
          </button>
        )}
      </div>

      {/* Inline BYOK Connect Form */}
      {(isSettingsOpen || needsKey) && (
        <LlmConnectPanel
          onCancel={needsKey ? undefined : () => setSettingsOpen(false)}
        />
      )}

      {/* Conversation Feed */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-4">
        {isLoadingHistory ? (
          <div className="h-full flex items-center justify-center text-xs text-ivory-faint">
            Loading thread…
          </div>
        ) : messages.length === 0 ? (
          isSettingsOpen || needsKey ? null : (
            <div className="h-full flex flex-col items-center justify-center text-center px-6">
              <div className="w-9 h-9 rounded-[10px] bg-white/[0.045] flex items-center justify-center p-1.5 mb-3">
                <img
                  src="/images/brand-emblem.png"
                  alt="Coach"
                  className="w-full h-full object-contain opacity-90"
                />
              </div>
              <div className="text-[13px] font-medium text-ivory">
                Ask about this position
              </div>
              <p className="text-[12px] text-ivory-muted/85 mt-1.5 max-w-[240px] leading-relaxed">
                Questions include the current FEN and Stockfish evaluation automatically.
              </p>
            </div>
          )
        ) : (
          messages.map((msg) => (
            <MessageBubble
              key={msg.id}
              message={msg}
              onRetry={
                msg.retryable
                  ? () => void retryMessage(msg.id, currentFen)
                  : undefined
              }
            />
          ))
        )}

        {isSending && (
          <div className="flex items-center justify-between gap-2 text-xs text-ivory-faint">
            <span className="truncate">
              Thinking via{' '}
              {hasUserKey
                ? model.trim() ||
                  LLM_PROVIDER_OPTIONS.find((p) => p.id === provider)?.defaultModel ||
                  provider
                : 'coach'}
              …
            </span>
            <button
              type="button"
              onClick={cancelSending}
              className="shrink-0 text-[11px] text-peach-soft hover:text-ivory underline underline-offset-2 cursor-pointer"
            >
              Cancel
            </button>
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

      {/* Composer Area (starter chips disappear once thread starts; concentric 10px/6px radii) */}
      <div className="px-3.5 py-3 space-y-2.5 shrink-0">
        {messages.length === 0 && (
          <QuickChips
            onSelect={handleChipSelect}
            disabled={isSending || isLoadingHistory || needsKey}
            hasMovesPlayed={currentMoveIndex >= 0}
          />
        )}

        <form
          onSubmit={handleSubmit}
          className="composer-shell relative bg-obsidian/85 p-1.5"
        >
          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isSending || isLoadingHistory || needsKey}
            placeholder={
              needsKey
                ? 'Add an API key in AI settings to chat…'
                : 'Ask about plans, tactics, or candidate moves…'
            }
            className="w-full resize-none bg-transparent focus:outline-none pl-2 pr-10 py-1.5 text-[13px] text-ivory placeholder-ivory-faint disabled:opacity-50 select-text leading-snug min-h-[34px] max-h-[120px]"
          />
          {isSending ? (
            <button
              type="button"
              onClick={cancelSending}
              className="absolute right-1.5 bottom-1.5 h-7 w-7 rounded-[6px] flex items-center justify-center bg-peach/20 hover:bg-peach/35 border border-peach/45 text-peach-soft transition cursor-pointer"
              title="Stop request"
            >
              <IconStop className="w-3 h-3" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim() || isLoadingHistory || needsKey}
              className="btn-primary-sheen absolute right-1.5 bottom-1.5 h-7 w-7 rounded-[6px] flex items-center justify-center bg-accent hover:bg-accent-hover text-accent-ink transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
              title="Send (Enter)"
            >
              <IconSend className="w-3.5 h-3.5" />
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
