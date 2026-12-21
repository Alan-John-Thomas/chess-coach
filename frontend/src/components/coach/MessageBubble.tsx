import { useMemo, useState } from 'react';
import { ChatMessageDto } from '../../types';
import { uciLineToSan } from '../../utils/evalUtils';
import { useGameStore } from '../../store/useGameStore';
import { IconChevronDown, IconPlay, IconStop } from '../ui/Icons';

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
    () =>
      isUser
        ? { thinking: null, answer: message.content }
        : splitThinkingContent(message.content),
    [isUser, message.content]
  );

  const activeVariation = useGameStore((state) => state.activeVariation);
  const startVariation = useGameStore((state) => state.startVariation);
  const stopVariation = useGameStore((state) => state.stopVariation);

  const variationUci = useMemo(() => {
    if (!message.boardVariation) return [];
    try {
      const parsed = JSON.parse(message.boardVariation) as unknown;
      if (!Array.isArray(parsed)) return [];
      return parsed.filter((m): m is string => typeof m === 'string');
    } catch {
      return [];
    }
  }, [message.boardVariation]);

  const variationSan = useMemo(() => {
    if (variationUci.length === 0 || !message.moveContextFen) return [];
    return uciLineToSan(message.moveContextFen, variationUci.join(' '), 8);
  }, [variationUci, message.moveContextFen]);

  const isPlayingThisVariation =
    Boolean(activeVariation) &&
    activeVariation?.baseFen === message.moveContextFen &&
    activeVariation?.uciMoves.join(' ') ===
      variationUci.slice(0, activeVariation?.uciMoves.length ?? 0).join(' ');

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

  if (isUser) {
    return (
      <div className="flex flex-col items-end gap-1">
        <div className="flex items-center gap-2 text-[10px] text-ivory-faint">
          <span>You</span>
          {timeLabel && <span className="font-mono tabular-nums">{timeLabel}</span>}
        </div>
        <div className="max-w-[90%] px-3 py-2 rounded bg-surface border border-line text-[13px] text-ivory leading-relaxed whitespace-pre-wrap select-text">
          {answer}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-start gap-1.5 border-l-2 border-mint/45 pl-3">
      <div className="flex items-center gap-2 text-[10px] text-ivory-faint">
        <span className="uppercase tracking-[0.1em] font-medium text-mint-soft">Coach</span>
        {timeLabel && <span className="font-mono tabular-nums">{timeLabel}</span>}
      </div>

      {thinking && (
        <div className="w-full">
          <button
            type="button"
            onClick={() => setShowThinking((prev) => !prev)}
            className="text-[11px] text-ivory-faint hover:text-ivory-muted cursor-pointer inline-flex items-center gap-1"
          >
            <IconChevronDown
              className={`w-3 h-3 transition-transform ${showThinking ? 'rotate-180' : ''}`}
            />
            <span>{showThinking ? 'Hide reasoning' : 'Show reasoning'}</span>
          </button>
          {showThinking && (
            <div className="mt-1.5 text-[11px] text-ivory-faint font-mono whitespace-pre-wrap bg-obsidian border border-line rounded p-2.5">
              {thinking}
            </div>
          )}
        </div>
      )}

      <div className="text-[13px] text-ivory/95 leading-relaxed whitespace-pre-wrap select-text">
        {answer}
      </div>

      {variationSan.length > 0 && message.moveContextFen && (
        <div className="mt-1 pt-2 border-t border-line w-full flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono text-ivory-muted truncate tabular-nums">
            {variationSan.join(' ')}
          </span>
          <button
            type="button"
            onClick={() => {
              if (isPlayingThisVariation) {
                stopVariation();
              } else if (message.moveContextFen) {
                startVariation(message.moveContextFen, variationUci, 'Variation');
              }
            }}
            className={`shrink-0 text-[11px] font-medium px-2 py-1 rounded border transition cursor-pointer inline-flex items-center gap-1 ${
              isPlayingThisVariation
                ? 'border-peach/45 text-peach-soft hover:bg-peach/10'
                : 'border-mint/35 text-mint-soft hover:bg-mint/10'
            }`}
          >
            {isPlayingThisVariation ? (
              <>
                <IconStop className="w-2.5 h-2.5" />
                <span>Stop</span>
              </>
            ) : (
              <>
                <IconPlay className="w-2.5 h-2.5" />
                <span>Play line</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
