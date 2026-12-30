import React, { useMemo } from 'react';
import {
  checkExtrema,
  getAnalysisFunctionById,
  tangentLineAt,
} from '../math/analysis';
import { fmtNum } from '../math/linalg';
import type { AnalysisStageState } from '../game/types';
import { KaTeXMath } from './KaTeXMath';

interface MathStageAnalysisProps {
  stage: AnalysisStageState;
  interactive?: boolean;
  onSelectX0?: (x0: number) => void;
}

export const MathStageAnalysis: React.FC<MathStageAnalysisProps> = ({
  stage,
  interactive = false,
  onSelectX0,
}) => {
  const fn = getAnalysisFunctionById(stage.functionId);
  const [xMin, xMax] = fn.domain;
  const yMin = -3.4;
  const yMax = 3.4;

  const W = 640;
  const H = 260;

  const toX = (x: number) => ((x - xMin) / (xMax - xMin)) * W;
  const toY = (y: number) => H - ((y - yMin) / (yMax - yMin)) * H;

  const curvePath = useMemo(() => {
    const steps = 140;
    const pts: string[] = [];
    for (let i = 0; i <= steps; i += 1) {
      const x = xMin + (i / steps) * (xMax - xMin);
      const y = fn.evaluate(x);
      const sx = toX(x);
      const sy = toY(Math.max(yMin - 1, Math.min(yMax + 1, y)));
      pts.push(`${i === 0 ? 'M' : 'L'} ${sx.toFixed(1)} ${sy.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [fn, xMin, xMax]);

  const tangent = tangentLineAt(fn, stage.x0);
  const extrema = checkExtrema(fn, stage.x0, 0.38);
  const px = toX(stage.x0);
  const py = toY(tangent.y0);

  // Tangent segment extending +-1.15 around x0
  const tx1 = stage.x0 - 1.25;
  const tx2 = stage.x0 + 1.25;
  const ty1 = tangent.evalTangent(tx1);
  const ty2 = tangent.evalTangent(tx2);

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!interactive || !onSelectX0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    const worldX = xMin + relX * (xMax - xMin);
    onSelectX0(Math.max(xMin + 0.2, Math.min(xMax - 0.2, worldX)));
  };

  return (
    <div className="relative h-full w-full overflow-hidden rounded-xl bg-[#090d16]">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        onClick={handleSvgClick}
        className={`h-full w-full ${interactive ? 'cursor-crosshair' : ''}`}
        role="img"
        aria-label="Live Analysis Function Plot, Tangent Line, and Epsilon-Delta Shield"
      >
        <defs>
          <linearGradient id="curveGlowGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#f59e0b" />
            <stop offset="50%" stopColor="#fbbf24" />
            <stop offset="100%" stopColor="#f59e0b" />
          </linearGradient>
          <filter id="amberGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Coordinate Grid */}
        {[-3, -2, -1, 0, 1, 2, 3].map((gx) => (
          <line
            key={`gx_${gx}`}
            x1={toX(gx)}
            y1={0}
            x2={toX(gx)}
            y2={H}
            stroke={gx === 0 ? 'rgba(148,163,184,0.34)' : 'rgba(148,163,184,0.08)'}
            strokeWidth={gx === 0 ? 1.3 : 1}
          />
        ))}
        {[-3, -2, -1, 0, 1, 2, 3].map((gy) => (
          <line
            key={`gy_${gy}`}
            x1={0}
            y1={toY(gy)}
            x2={W}
            y2={toY(gy)}
            stroke={gy === 0 ? 'rgba(148,163,184,0.34)' : 'rgba(148,163,184,0.08)'}
            strokeWidth={gy === 0 ? 1.3 : 1}
          />
        ))}

        {/* Epsilon-Delta Ward Bands (Emerald!) */}
        {stage.epsilonWard && (
          <g>
            {/* Horizontal ε band around f(x0) */}
            <rect
              x={0}
              y={toY(tangent.y0 + stage.epsilonWard.epsilon)}
              width={W}
              height={Math.abs(
                toY(tangent.y0 - stage.epsilonWard.epsilon) -
                  toY(tangent.y0 + stage.epsilonWard.epsilon),
              )}
              fill="rgba(16, 185, 129, 0.12)"
            />
            <line
              x1={0}
              y1={toY(tangent.y0 + stage.epsilonWard.epsilon)}
              x2={W}
              y2={toY(tangent.y0 + stage.epsilonWard.epsilon)}
              stroke="rgba(52, 211, 153, 0.55)"
              strokeDasharray="5 5"
              strokeWidth={1.2}
            />
            <line
              x1={0}
              y1={toY(tangent.y0 - stage.epsilonWard.epsilon)}
              x2={W}
              y2={toY(tangent.y0 - stage.epsilonWard.epsilon)}
              stroke="rgba(52, 211, 153, 0.55)"
              strokeDasharray="5 5"
              strokeWidth={1.2}
            />
            {/* Vertical δ window around x0 */}
            <rect
              x={toX(stage.x0 - stage.epsilonWard.delta)}
              y={0}
              width={Math.abs(
                toX(stage.x0 + stage.epsilonWard.delta) -
                  toX(stage.x0 - stage.epsilonWard.delta),
              )}
              height={H}
              fill="rgba(16, 185, 129, 0.14)"
              stroke="rgba(52, 211, 153, 0.7)"
              strokeWidth={1.2}
            />
          </g>
        )}

        {/* Root markers f(c) = 0 */}
        {fn.roots.map((r, i) => (
          <g key={`root_${i}`}>
            <circle
              cx={toX(r)}
              cy={toY(0)}
              r={4}
              fill="rgba(15, 23, 42, 0.9)"
              stroke="#38bdf8"
              strokeWidth={1.5}
            />
          </g>
        ))}

        {/* Local Extrema markers f'(x*) = 0 */}
        {fn.criticalPoints.map((cp, i) => {
          const cy = fn.evaluate(cp);
          return (
            <g key={`cp_${i}`}>
              <circle
                cx={toX(cp)}
                cy={toY(cy)}
                r={5}
                fill="none"
                stroke="rgba(52, 211, 153, 0.65)"
                strokeDasharray="2 2"
                strokeWidth={1.4}
              />
            </g>
          );
        })}

        {/* Main Curve f(x) */}
        <path
          d={curvePath}
          fill="none"
          stroke="url(#curveGlowGrad)"
          strokeWidth={2.8}
          filter="url(#amberGlow)"
        />

        {/* Animated Tangent Line at x0 */}
        <line
          x1={toX(tx1)}
          y1={toY(ty1)}
          x2={toX(tx2)}
          y2={toY(ty2)}
          stroke={extrema.isExtremum ? '#34d399' : '#fde68a'}
          strokeWidth={2.2}
          strokeDasharray={extrema.isExtremum ? undefined : '6 4'}
          style={{ transition: 'all 320ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />

        {/* Projection dashed line to x-axis */}
        <line
          x1={px}
          y1={py}
          x2={px}
          y2={toY(0)}
          stroke="rgba(251, 191, 36, 0.38)"
          strokeDasharray="3 3"
          strokeWidth={1.1}
          style={{ transition: 'all 320ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />

        {/* Moving point (x0, f(x0)) */}
        <circle
          cx={px}
          cy={py}
          r={8}
          fill={extrema.isExtremum ? 'rgba(52, 211, 153, 0.25)' : 'rgba(251, 191, 36, 0.25)'}
          style={{ transition: 'all 320ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
        <circle
          cx={px}
          cy={py}
          r={4.5}
          fill={extrema.isExtremum ? '#34d399' : '#fbbf24'}
          stroke="#090d16"
          strokeWidth={1.5}
          style={{ transition: 'all 320ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />

        {/* Last IVT Root Highlight */}
        {stage.lastIVTRoot !== null && (
          <circle
            cx={toX(stage.lastIVTRoot)}
            cy={toY(0)}
            r={7}
            fill="rgba(52, 211, 153, 0.3)"
            stroke="#34d399"
            strokeWidth={2}
          />
        )}
      </svg>

      {/* Top-Left Function Expression */}
      <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-2 rounded-lg border border-amber-500/30 bg-slate-950/85 px-3 py-1.5 backdrop-blur-md">
        <div className="katex-compact text-amber-200">
          <KaTeXMath latex={fn.latex} />
        </div>
      </div>

      {/* Top-Right Slope & Point Readout */}
      <div className="pointer-events-none absolute right-3 top-3 flex flex-wrap items-center justify-end gap-1.5 font-mono text-[11px]">
        <span className="rounded-md border border-amber-500/30 bg-slate-950/85 px-2 py-0.5 text-amber-300 backdrop-blur-md">
          x₀ = {fmtNum(stage.x0, 2)}
        </span>
        <span
          className={`rounded-md border px-2 py-0.5 font-semibold backdrop-blur-md ${
            extrema.isExtremum
              ? 'border-emerald-500/60 bg-emerald-950/85 text-emerald-300'
              : 'border-slate-700/70 bg-slate-950/85 text-slate-200'
          }`}
        >
          f&apos;(x₀) = {fmtNum(tangent.slope, 2)}
        </span>
        {stage.derivativeBuff > 0 && (
          <span className="rounded-md border border-amber-400/60 bg-amber-950/85 px-2 py-0.5 font-bold text-amber-200">
            +{stage.derivativeBuff} NEXT
          </span>
        )}
        {stage.chainRuleActive && (
          <span className="rounded-md border border-emerald-400/60 bg-emerald-950/85 px-2 py-0.5 font-bold text-emerald-200">
            ×2 CHAIN
          </span>
        )}
      </div>

      {/* Bottom-Left Status Badges */}
      <div className="pointer-events-none absolute bottom-2.5 left-3 flex flex-wrap items-center gap-2 font-mono text-[11px]">
        {stage.divergenceStacks > 0 && (
          <span className="animate-pulse rounded border border-rose-500/70 bg-rose-950/90 px-2 py-0.5 font-bold text-rose-200 shadow-[0_0_12px_rgba(244,63,94,0.45)]">
            ⚠ DIVERGENCE ×{stage.divergenceStacks} · USE RATIO TEST
          </span>
        )}
        {stage.epsilonWard && (
          <span className="rounded border border-emerald-500/60 bg-emerald-950/85 px-2 py-0.5 font-semibold text-emerald-300">
            ε-δ WARD ACTIVE (δ={fmtNum(stage.epsilonWard.delta, 2)})
          </span>
        )}
        {extrema.isExtremum && (
          <span className="rounded border border-emerald-500/60 bg-emerald-950/85 px-2 py-0.5 font-semibold text-emerald-300">
            ★ LOCAL {extrema.kind.toUpperCase()} READY
          </span>
        )}
        {stage.monotoneActive && (
          <span className="rounded border border-cyan-500/40 bg-slate-950/85 px-2 py-0.5 text-cyan-300">
            MONOTONE ({stage.monotoneHistory.join('≤')})
          </span>
        )}
      </div>

      {/* Bottom-Right Animated Partial Sum / Series Bars */}
      {stage.seriesBars.length > 0 && (
        <div className="pointer-events-none absolute bottom-2.5 right-3 flex flex-col items-end rounded-lg border border-amber-500/25 bg-slate-950/85 px-2.5 py-1.5 backdrop-blur-md">
          <div className="mb-1 flex items-center gap-2 font-mono text-[10px] text-amber-300">
            <span>PARTIAL SUMS Sₙ</span>
            {stage.seriesLimit !== null && (
              <span className="text-emerald-300">→ {fmtNum(stage.seriesLimit, 1)}</span>
            )}
          </div>
          <div className="flex h-9 items-end gap-1">
            {stage.seriesBars.map((val, idx) => {
              const maxVal = Math.max(stage.seriesLimit ?? 0, ...stage.seriesBars, 1);
              const pct = Math.max(15, Math.min(100, (val / maxVal) * 100));
              return (
                <div key={idx} className="flex h-full flex-col items-center justify-end">
                  <div
                    className="w-3.5 rounded-t bg-gradient-to-t from-amber-600 to-amber-300 transition-all duration-300"
                    style={{ height: `${pct}%` }}
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
