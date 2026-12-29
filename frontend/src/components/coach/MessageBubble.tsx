import React, { useMemo, useState } from 'react';
import { ChatMessageDto } from '../../types';
import { uciLineToSan } from '../../utils/evalUtils';
import { toSanMove } from '../../utils/formatters';
import { useGameStore } from '../../store/useGameStore';
import { IconChevronDown, IconPlay, IconStop } from '../ui/Icons';

interface MessageBubbleProps {
  message: ChatMessageDto;
  onRetry?: () => void;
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

/**
 * Lightweight, XSS-safe inline renderer for **bold** and `code` tokens inside coach replies.
 */
function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-ivory">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="font-mono text-[12px] text-accent-soft bg-obsidian/70 border border-line px-1 py-0.2 rounded-[3px]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

/**
 * Renders basic markdown blocks (headings, bullet lists, paragraphs) cleanly without extra deps.
 */
function renderFormattedContent(raw: string): React.ReactNode {
  const lines = raw.split(/\r?\n/);
  const nodes: React.ReactNode[] = [];
  let bullets: string[] = [];

  const flushBullets = (keyPrefix: number) => {
    if (bullets.length === 0) return;
    nodes.push(
      <ul key={`ul-${keyPrefix}`} className="list-disc pl-4 space-y-1 text-ivory/90">
        {bullets.map((b, i) => (
          <li key={i} className="leading-relaxed">
            {renderInline(b)}
          </li>
        ))}
      </ul>
    );
    bullets = [];
  };

  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (!trimmed) {
      flushBullets(idx);
      return;
    }

    const headingMatch = trimmed.match(/^#{1,4}\s+(.*)$/);
    if (headingMatch) {
      flushBullets(idx);
      nodes.push(
        <div key={`h-${idx}`} className="text-[12px] font-semibold text-accent-soft pt-1">
          {renderInline(headingMatch[1])}
        </div>
      );
      return;
    }

    const bulletMatch = trimmed.match(/^[-*•]\s+(.*)$/);
    if (bulletMatch) {
      bullets.push(bulletMatch[1]);
      return;
    }

    flushBullets(idx);
    nodes.push(
      <p key={`p-${idx}`} className="leading-relaxed text-ivory/95">
        {renderInline(trimmed)}
      </p>
    );
  });

  flushBullets(lines.length);
  return <div className="space-y-2">{nodes}</div>;
}

export default function MessageBubble({ message, onRetry }: MessageBubbleProps) {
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
  const fens = useGameStore((state) => state.fens);
  const moves = useGameStore((state) => state.moves);
  const goToMove = useGameStore((state) => state.goToMove);
  const startVariation = useGameStore((state) => state.startVariation);
  const stopVariation = useGameStore((state) => state.stopVariation);

  // Anchor each message explicitly to the exact game ply it was asked/answered about
  const plyContext = useMemo<{ label: string; moveIndex: number | null } | null>(() => {
    const fen = message.moveContextFen;
    if (!fen) return null;

    const fenIdx = fens.findIndex((f) => f === fen);
    if (fenIdx === 0) return { label: 'Start', moveIndex: -1 };
    if (fenIdx > 0 && moves[fenIdx - 1]) {
      const moveIdx = fenIdx - 1;
      const moveNo = Math.floor(moveIdx / 2) + 1;
      const prefix = moveIdx % 2 === 0 ? `${moveNo}.` : `${moveNo}...`;
      return {
        label: `${prefix} ${toSanMove(fens[moveIdx], moves[moveIdx])}`,
        moveIndex: moveIdx,
      };
    }

    // Fallback for sandbox / custom variation positions not in loaded game history
    const parts = fen.split(' ');
    const fullMove = Number(parts[5] || '1');
    const side = parts[1] === 'b' ? 'B' : 'W';
    if (!Number.isNaN(fullMove) && fullMove === 1 && side === 'W' && fen.startsWith('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR')) {
      return { label: 'Start', moveIndex: null };
    }
    return { label: `Move ${fullMove} · ${side}`, moveIndex: null };
  }, [message.moveContextFen, fens, moves]);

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
    if (!message.createdAt) return '';
    try {
      const raw = String(message.createdAt).trim();
      // Spring LocalDateTime in Docker runs UTC without 'Z'; append 'Z' so browser displays local time accurately
      const hasZone = /Z$|[+-]\d{2}:\d{2}$/.test(raw);
      const parsed = new Date(hasZone ? raw : `${raw}Z`);
      if (Number.isNaN(parsed.getTime()) || parsed.getFullYear() < 2000) return '';
      return parsed.toLocaleTimeString([], {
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
        <div className="flex items-center gap-1.5 text-[11px] text-ivory-faint flex-wrap justify-end">
          <span>You</span>
          {plyContext &&
            (plyContext.moveIndex !== null ? (
              <button
                type="button"
                onClick={() => goToMove(plyContext.moveIndex!)}
                className={`text-[11px] px-1.5 py-[1px] rounded-[6px] bg-white/[0.045] text-ivory-muted hover:text-ivory transition cursor-pointer tabular-nums ${
                  plyContext.label === 'Start' ? 'font-medium' : 'font-mono'
                }`}
                title="Jump board to this position"
              >
                {plyContext.label}
              </button>
            ) : (
              <span
                className={`text-[11px] px-1.5 py-[1px] rounded-[6px] bg-white/[0.045] text-ivory-muted tabular-nums ${
                  plyContext.label === 'Start' ? 'font-medium' : 'font-mono'
                }`}
              >
                {plyContext.label}
              </span>
            ))}
          {timeLabel && <span className="tabular-nums">{timeLabel}</span>}
        </div>
        <div
          className={`max-w-[90%] px-3 py-2 rounded border text-[13px] text-ivory leading-relaxed whitespace-pre-wrap select-text ${
            message.failedError
              ? 'bg-peach/8 border-peach/45'
              : 'bg-surface border-line'
          }`}
        >
          {answer}
        </div>
        {message.failedError && (
          <div className="max-w-[90%] flex items-center justify-end gap-2 text-[11px] text-peach-soft">
            <span>{message.failedError}</span>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="font-medium underline underline-offset-2 hover:text-ivory cursor-pointer shrink-0"
              >
                Retry
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-start gap-1.5 border-l-2 border-accent/55 pl-3">
      <div className="flex items-center gap-1.5 text-[11px] text-ivory-faint flex-wrap">
        <span className="font-semibold text-accent-soft">Coach</span>
        {plyContext &&
          (plyContext.moveIndex !== null ? (
            <button
              type="button"
              onClick={() => goToMove(plyContext.moveIndex!)}
              className={`text-[11px] px-1.5 py-[1px] rounded-[6px] bg-accent/12 text-accent-soft hover:bg-accent/20 transition cursor-pointer tabular-nums ${
                plyContext.label === 'Start' ? 'font-medium' : 'font-mono'
              }`}
              title="Jump board to the position this reply analyzes"
            >
              {plyContext.label}
            </button>
          ) : (
            <span
              className={`text-[11px] px-1.5 py-[1px] rounded-[6px] bg-white/[0.045] text-ivory-muted tabular-nums ${
                plyContext.label === 'Start' ? 'font-medium' : 'font-mono'
              }`}
            >
              {plyContext.label}
            </span>
          ))}
        {timeLabel && <span className="tabular-nums">{timeLabel}</span>}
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

      <div className="text-[13px] select-text w-full">
        {renderFormattedContent(answer)}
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
                : 'border-accent/40 text-accent-soft hover:bg-accent/12'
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
