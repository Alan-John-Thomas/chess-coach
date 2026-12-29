import { useMemo, useState } from 'react';
import { EvaluationResult } from '../../types';
import { MoveClassification, normalizeEval } from '../../utils/evalUtils';
import { toSanMove } from '../../utils/formatters';

interface EvalSparklineProps {
  fens: string[];
  moves: string[];
  analysesByFen: Record<string, EvaluationResult>;
  classifications: Array<MoveClassification | null>;
  currentMoveIndex: number;
  onJumpToMove: (moveIndex: number) => void;
}

const DOT_COLOR: Partial<Record<MoveClassification, string>> = {
  INACCURACY: '#e6b84c',
  MISTAKE: '#e58a3c',
  BLUNDER: '#d94848',
};

export default function EvalSparkline({
  fens,
  moves,
  analysesByFen,
  classifications,
  currentMoveIndex,
  onJumpToMove,
}: EvalSparklineProps) {
  const width = 420;
  const height = 54;
  const midY = height / 2;

  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const { points, hasEnoughData, areaPath, linePath, evalCount, peakWhite, peakBlack } =
    useMemo(() => {
      const pts: Array<{
        x: number;
        y: number;
        fenIndex: number;
        moveIndex: number;
        cls: MoveClassification | null;
        evaluated: boolean;
        evalLabel: string;
      }> = [];

      const total = Math.max(1, fens.length - 1);
      let count = 0;
      let maxW = 0;
      let minB = 0;

      for (let i = 0; i < fens.length; i++) {
        const ev = analysesByFen[fens[i]];
        let pct = 50;
        let label = '—';
        if (ev) {
          count++;
          const norm = normalizeEval(ev, fens[i]);
          pct = norm.whiteWinPercent;
          label = norm.label;
          if (norm.whitePawns !== null) {
            if (norm.whitePawns > maxW) maxW = norm.whitePawns;
            if (norm.whitePawns < minB) minB = norm.whitePawns;
          }
        }
        const x = (i / total) * width;
        const y = height - (pct / 100) * (height - 8) - 4;
        pts.push({
          x,
          y,
          fenIndex: i,
          moveIndex: i - 1,
          cls: i > 0 ? classifications[i - 1] ?? null : null,
          evaluated: Boolean(ev),
          evalLabel: label,
        });
      }

      if (count < 2) {
        return {
          points: pts,
          hasEnoughData: false,
          areaPath: '',
          linePath: '',
          evalCount: count,
          peakWhite: maxW,
          peakBlack: minB,
        };
      }

      let lastY = midY;
      const smooth = pts.map((p) => {
        if (p.evaluated) lastY = p.y;
        return { ...p, y: lastY };
      });

      const lp = smooth
        .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
        .join(' ');
      const ap = `${lp} L ${width} ${height} L 0 ${height} Z`;

      return {
        points: smooth,
        hasEnoughData: true,
        areaPath: ap,
        linePath: lp,
        evalCount: count,
        peakWhite: maxW,
        peakBlack: minB,
      };
    }, [fens, analysesByFen, classifications, midY]);

  const activeFenIdx = Math.max(0, Math.min(fens.length - 1, currentMoveIndex + 1));
  const activePoint = points[activeFenIdx];
  const hoveredPoint = hoverIdx !== null ? points[hoverIdx] : null;

  const hoverLabel = useMemo(() => {
    if (!hoveredPoint) return null;
    if (hoveredPoint.moveIndex < 0) return `Start · ${hoveredPoint.evalLabel}`;
    const mvNo = Math.floor(hoveredPoint.moveIndex / 2) + 1;
    const prefix = hoveredPoint.moveIndex % 2 === 0 ? `${mvNo}.` : `${mvNo}...`;
    const san = toSanMove(fens[hoveredPoint.moveIndex], moves[hoveredPoint.moveIndex]);
    return `${prefix} ${san} · ${hoveredPoint.evalLabel}`;
  }, [hoveredPoint, fens, moves]);

  return (
    <div className="flex-1 min-w-0 flex flex-col gap-1">
      {/* Compact Insights Row */}
      <div className="flex items-center justify-between gap-2 text-[10px] font-mono tabular-nums px-0.5">
        <div className="flex items-center gap-2.5 text-ivory-faint truncate">
          <span className="uppercase tracking-[0.1em] font-sans font-semibold text-ivory-muted">
            Advantage
          </span>
          {hasEnoughData && (
            <>
              <span className="text-ivory-faint/80" title="Peak White / Black evaluation across scanned positions">
                Peak:
              </span>
              <span className="text-board-light" title="Peak White eval">
                W +{peakWhite.toFixed(1)}
              </span>
              <span className="text-ivory-faint/50">/</span>
              <span className="text-peach-soft" title="Peak Black eval">
                B {peakBlack.toFixed(1)}
              </span>
            </>
          )}
        </div>

        <span className="text-ivory-faint shrink-0">
          {hoverLabel ?? (fens.length > 1 ? `${evalCount}/${fens.length} pos` : 'Start')}
        </span>
      </div>

      {/* Wide Interactive SVG Advantage Graph */}
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="w-full h-[50px] rounded-[5px] bg-[#14161b] border border-line overflow-hidden cursor-pointer"
        onMouseMove={(e) => {
          if (fens.length <= 1) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
          setHoverIdx(Math.round(ratio * (fens.length - 1)));
        }}
        onMouseLeave={() => setHoverIdx(null)}
        onClick={(e) => {
          if (fens.length <= 1) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
          onJumpToMove(Math.round(ratio * (fens.length - 1)) - 1);
        }}
      >
        <line
          x1="0"
          y1={midY}
          x2={width}
          y2={midY}
          stroke="#3b404e"
          strokeWidth="0.9"
          strokeDasharray="3 3"
        />

        {hasEnoughData && (
          <>
            <path d={areaPath} fill="rgba(238, 233, 213, 0.19)" />
            <path d={linePath} fill="none" stroke="#eee9d5" strokeWidth="1.5" />
          </>
        )}

        {/* Hover scrub guide */}
        {hoveredPoint && fens.length > 1 && (
          <line
            x1={hoveredPoint.x}
            y1="0"
            x2={hoveredPoint.x}
            y2={height}
            stroke="rgba(241, 238, 229, 0.35)"
            strokeWidth="1"
          />
        )}

        {/* Active move brass crosshair */}
        {activePoint && fens.length > 1 && (
          <>
            <line
              x1={activePoint.x}
              y1="0"
              x2={activePoint.x}
              y2={height}
              stroke="#c99a49"
              strokeWidth="1.4"
              opacity="0.9"
            />
            <circle
              cx={activePoint.x}
              cy={activePoint.y}
              r="3.2"
              fill="#c99a49"
              stroke="#111215"
              strokeWidth="1"
            />
          </>
        )}

        {/* Error marker dots */}
        {points.map((p) => {
          const color = p.cls ? DOT_COLOR[p.cls] : undefined;
          if (!color || !p.evaluated) return null;
          return (
            <circle
              key={p.fenIndex}
              cx={p.x}
              cy={p.y}
              r="2.5"
              fill={color}
              stroke="#111215"
              strokeWidth="0.8"
            />
          );
        })}
      </svg>
    </div>
  );
}
