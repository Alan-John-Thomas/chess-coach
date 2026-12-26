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
  const cancelSending = useChatStore((state) => state.cancelSending);
  const clearError = useChatStore((state) => state.clearError);

  const provider = useLlmStore((s) => s.provider);
  const apiKey = useLlmStore((s) => s.apiKey);
  const model = useLlmStore((s) => s.model);
  const serverConfigured = useLlmStore((s) => s.serverConfigured);
  const isSettingsOpen = useLlmStore((s) => s.isSettingsOpen);
  const checkServerStatus = useLlmStore((s) => s.checkServerStatus);
  const toggleSettings = useLlmStore((s) => s.toggleSettings);
  const setSettingsOpen = useLlmStore((s) => s.setSettingsOpen);

  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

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

  const statusText = hasUserKey
    ? `${provider} key`
    : serverConfigured
    ? 'Server ready'
    : serverConfigured === false
    ? 'Not connected'
    : 'Checking…';

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Sub-header Context Strip + BYOK Key Toggle */}
      <div className="px-4 py-2 border-b border-line flex items-center justify-between gap-2 text-[11px] shrink-0">
        <span className="text-ivory-faint truncate">
          {sessionId ? 'Game thread' : 'Position review'} ·{' '}
          <span className="font-mono text-ivory-muted tabular-nums">{contextLabel}</span>
        </span>

        <button
          type="button"
          onClick={toggleSettings}
          className={`shrink-0 inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-[10px] font-mono transition cursor-pointer ${
            hasUserKey
              ? 'border-[#5c9c49]/40 text-[#8ed079] bg-[#5c9c49]/12'
              : needsKey
              ? 'border-peach/45 text-peach-soft bg-peach/12'
              : 'border-line text-ivory-muted hover:text-ivory hover:border-line-strong'
          }`}
          title="Configure API key (BYOK)"
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              hasUserKey || serverConfigured ? 'bg-[#5c9c49]' : needsKey ? 'bg-peach' : 'bg-ivory-faint'
            }`}
          />
          <span>{needsKey ? 'Connect LLM' : statusText}</span>
        </button>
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
              <div className="w-12 h-12 rounded-lg bg-surface border border-line flex items-center justify-center p-2 mb-3">
                <img
                  src="/images/brand-emblem.png"
                  alt="Coach"
                  className="w-full h-full object-contain opacity-90"
                />
              </div>
              <div className="text-sm font-medium text-ivory">
                Ask about this position
              </div>
              <p className="text-xs text-ivory-faint mt-1.5 max-w-[240px] leading-relaxed">
                Questions include the current FEN and Stockfish evaluation automatically.
              </p>
            </div>
          )
        ) : (
          messages.map((msg) => <MessageBubble key={msg.id} message={msg} />)
        )}

        {isSending && (
          <div className="flex items-center justify-between gap-2 text-xs text-ivory-faint font-mono">
            <span className="truncate">
              Evaluating via{' '}
              {hasUserKey
                ? model.trim() ||
                  LLM_PROVIDER_OPTIONS.find((p) => p.id === provider)?.defaultModel ||
                  provider
                : 'server'}
              …
            </span>
            <button
              type="button"
              onClick={cancelSending}
              className="shrink-0 text-[11px] font-sans text-peach-soft hover:text-ivory underline underline-offset-2 cursor-pointer"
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

      {/* Composer Area */}
      <div className="px-4 py-3 border-t border-line/80 space-y-2.5 shrink-0 bg-obsidian/25">
        <QuickChips
          onSelect={handleChipSelect}
          disabled={isSending || isLoadingHistory || needsKey}
          hasMovesPlayed={currentMoveIndex >= 0}
        />

        <form onSubmit={handleSubmit} className="flex items-end gap-2">
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isSending || isLoadingHistory || needsKey}
            placeholder={
              needsKey
                ? 'Connect an LLM above to ask questions…'
                : 'Ask about plans, tactics, or candidate moves…'
            }
            className="flex-1 resize-none bg-obsidian border border-line focus:border-line-strong focus:outline-none rounded px-3 py-2 text-[13px] text-ivory placeholder-ivory-faint disabled:opacity-50 select-text"
          />
          {isSending ? (
            <button
              type="button"
              onClick={cancelSending}
              className="h-9 w-9 flex items-center justify-center bg-peach/20 hover:bg-peach/35 border border-peach/45 text-peach-soft rounded transition cursor-pointer shrink-0"
              title="Stop request"
            >
              <IconStop className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim() || isLoadingHistory || needsKey}
              className="h-9 w-9 flex items-center justify-center bg-accent hover:bg-accent-hover text-accent-ink rounded-md transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed shrink-0"
              title="Send (Enter)"
            >
              <IconSend className="w-4 h-4" />
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
