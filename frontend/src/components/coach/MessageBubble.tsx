import { useMemo, useState } from 'react';
import { ChatMessageDto } from '../../types';
import { uciLineToSan } from '../../utils/evalUtils';

interface MessageBubbleProps {
  message: ChatMessageDto;
}

function splitThinkingContent(raw: string): { thinking: string | null; answer: string } {
  const match = raw.match(/<think>([\s\S]*?)<\/think>/i);
  if (!match) {
    return { thinking: null, answer: raw.trim() };
  }

  const thinking = match[1].trim();
  const answer = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  return {
    thinking: thinking || null,
    answer: answer || raw.trim(),
  };
}

export default function MessageBubble({ message }: MessageBubbleProps) {
  const [showThinking, setShowThinking] = useState(false);
  const isUser = message.role === 'USER';

  const { thinking, answer } = useMemo(
    () => (isUser ? { thinking: null, answer: message.content } : splitThinkingContent(message.content)),
    [isUser, message.content]
  );

  const variationSan = useMemo(() => {
    if (!message.boardVariation || !message.moveContextFen) return [];
    try {
      const parsed = JSON.parse(message.boardVariation) as unknown;
      if (!Array.isArray(parsed)) return [];
      const uciString = parsed.filter((m): m is string => typeof m === 'string').join(' ');
      return uciLineToSan(message.moveContextFen, uciString, 8);
    } catch {
      return [];
    }
  }, [message.boardVariation, message.moveContextFen]);

  const timeLabel = useMemo(() => {
    try {
      return new Date(message.createdAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  }, [message.createdAt]);

  return (
    <div className={`flex flex-col gap-1 ${isUser ? 'items-end' : 'items-start'}`}>
      {/* Role + Timestamp Header */}
      <div className="flex items-center gap-2 px-1 text-[10px] text-white/40">
        <span className="font-semibold uppercase tracking-wider">
          {isUser ? 'You' : 'Coach'}
        </span>
        {timeLabel && <span>{timeLabel}</span>}
      </div>

      {/* Message Card */}
      <div
        className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap select-text border ${
          isUser
            ? 'bg-blue-600/25 border-blue-500/30 text-white rounded-tr-sm'
            : 'bg-surface border-white/10 text-white/90 rounded-tl-sm'
        }`}
      >
        {/* Optional Collapsible DeepSeek-R1 Reasoning Trace */}
        {thinking && (
          <div className="mb-2 border-b border-white/10 pb-2">
            <button
              type="button"
              onClick={() => setShowThinking((prev) => !prev)}
              className="text-[10px] font-medium text-purple-300/80 hover:text-purple-200 cursor-pointer flex items-center gap-1"
            >
              <span>{showThinking ? '▾' : '▸'}</span>
              <span>{showThinking ? 'Hide Reasoning' : 'View Reasoning'}</span>
            </button>
            {showThinking && (
              <div className="mt-1.5 text-[11px] text-white/50 font-mono whitespace-pre-wrap bg-obsidian/50 rounded-lg p-2 border border-white/5">
                {thinking}
              </div>
            )}
          </div>
        )}

        <div>{answer}</div>

        {/* Engine Variation Preview Pill (wired to animated playback in Day 5) */}
        {!isUser && variationSan.length > 0 && (
          <div className="mt-2.5 pt-2 border-t border-white/10 flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
              Engine Line
            </span>
            <span className="text-[11px] font-mono text-white/75 bg-obsidian/60 px-2 py-0.5 rounded border border-white/10">
              {variationSan.join(' ')}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
