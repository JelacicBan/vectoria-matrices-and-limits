import React, { useEffect, useRef } from 'react';
import {
  checkEigenvectorAlignment,
  determinant,
  eigenvalues2x2,
  fmtNum,
  formatMatrixLatex,
  frobeniusNorm,
  isSingular,
  matrixRank,
  nullity,
  type Mat2,
  type Vec2,
} from '../math/linalg';
import type { LinAlgStageState } from '../game/types';
import { KaTeXMath } from './KaTeXMath';

interface MathStageLinAlgProps {
  stage: LinAlgStageState;
  bossMatrix: Mat2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpMat(A: Mat2, B: Mat2, t: number): Mat2 {
  return [
    [lerp(A[0][0], B[0][0], t), lerp(A[0][1], B[0][1], t)],
    [lerp(A[1][0], B[1][0], t), lerp(A[1][1], B[1][1], t)],
  ];
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

export const MathStageLinAlg: React.FC<MathStageLinAlgProps> = ({ stage, bossMatrix }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const currentMatRef = useRef<Mat2>(stage.matrix);
  const targetMatRef = useRef<Mat2>(stage.matrix);
  const animStartRef = useRef<number>(0);
  const startMatRef = useRef<Mat2>(stage.matrix);

  const det = determinant(stage.matrix);
  const singular = isSingular(stage.matrix, 1e-2);
  const rk = matrixRank(stage.matrix, 1e-2);
  const nul = nullity(stage.matrix, 1e-2);
  const normF = frobeniusNorm(stage.matrix);
  const bossEig = eigenvalues2x2(bossMatrix);
  const align = checkEigenvectorAlignment(bossMatrix, stage.activeVector, 16);

  useEffect(() => {
    startMatRef.current = currentMatRef.current;
    targetMatRef.current = stage.matrix;
    animStartRef.current = performance.now();
  }, [stage.matrix]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const drawArrow = (
      x0: number,
      y0: number,
      x1: number,
      y1: number,
      color: string,
      width: number,
      glow?: string,
      label?: string,
    ) => {
      ctx.save();
      if (glow) {
        ctx.shadowColor = glow;
        ctx.shadowBlur = 12;
      }
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';

      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();

      const angle = Math.atan2(y1 - y0, x1 - x0);
      const headLen = 9 + width;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(
        x1 - headLen * Math.cos(angle - Math.PI / 6),
        y1 - headLen * Math.sin(angle - Math.PI / 6),
      );
      ctx.lineTo(
        x1 - headLen * Math.cos(angle + Math.PI / 6),
        y1 - headLen * Math.sin(angle + Math.PI / 6),
      );
      ctx.closePath();
      ctx.fill();

      if (label) {
        ctx.shadowBlur = 0;
        ctx.font = '600 11px "JetBrains Mono", monospace';
        ctx.fillStyle = color;
        ctx.fillText(label, x1 + 8, y1 - 6);
      }
      ctx.restore();
    };

    const render = (now: number) => {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) {
        rafId = requestAnimationFrame(render);
        return;
      }
      if (canvas.width !== Math.round(rect.width * dpr) || canvas.height !== Math.round(rect.height * dpr)) {
        canvas.width = Math.round(rect.width * dpr);
        canvas.height = Math.round(rect.height * dpr);
      }

      const elapsed = now - animStartRef.current;
      const t = Math.min(1, elapsed / 440);
      const eased = easeOutCubic(t);
      const M = lerpMat(startMatRef.current, targetMatRef.current, eased);
      currentMatRef.current = M;

      ctx.save();
      ctx.scale(dpr, dpr);
      const w = rect.width;
      const h = rect.height;
      const cx = w * 0.5;
      const cy = h * 0.52;
      const scale = Math.min(w, h) * 0.145;

      const toScreen = (vx: number, vy: number): [number, number] => [
        cx + vx * scale,
        cy - vy * scale,
      ];

      const transform = (x: number, y: number): [number, number] => [
        M[0][0] * x + M[0][1] * y,
        M[1][0] * x + M[1][1] * y,
      ];

      // Clear background
      ctx.clearRect(0, 0, w, h);

      // 1. Faint original Cartesian grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1;
      for (let i = -5; i <= 5; i += 1) {
        const [gx0, gy0] = toScreen(i, -5);
        const [gx1, gy1] = toScreen(i, 5);
        ctx.beginPath();
        ctx.moveTo(gx0, gy0);
        ctx.lineTo(gx1, gy1);
        ctx.stroke();

        const [hx0, hy0] = toScreen(-5, i);
        const [hx1, hy1] = toScreen(5, i);
        ctx.beginPath();
        ctx.moveTo(hx0, hy0);
        ctx.lineTo(hx1, hy1);
        ctx.stroke();
      }

      // 2. Transformed grid lines (Cyan or Crimson if singular)
      const isLiveSingular = Math.abs(determinant(M)) < 0.04;
      ctx.strokeStyle = isLiveSingular
        ? 'rgba(244, 63, 94, 0.24)'
        : 'rgba(34, 211, 238, 0.18)';
      ctx.lineWidth = 1;

      for (let i = -4; i <= 4; i += 1) {
        const [ax0, ay0] = transform(i, -4);
        const [ax1, ay1] = transform(i, 4);
        const [sx0, sy0] = toScreen(ax0, ay0);
        const [sx1, sy1] = toScreen(ax1, ay1);
        ctx.beginPath();
        ctx.moveTo(sx0, sy0);
        ctx.lineTo(sx1, sy1);
        ctx.stroke();

        const [bx0, by0] = transform(-4, i);
        const [bx1, by1] = transform(4, i);
        const [tx0, ty0] = toScreen(bx0, by0);
        const [tx1, ty1] = toScreen(bx1, by1);
        ctx.beginPath();
        ctx.moveTo(tx0, ty0);
        ctx.lineTo(tx1, ty1);
        ctx.stroke();
      }

      // 3. Axes
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.26)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(0, cy);
      ctx.lineTo(w, cy);
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, h);
      ctx.stroke();

      // 4. Boss Eigenvector Rays (dashed Emerald/Gold invariant lines)
      if (bossEig.hasRealEigenvalues) {
        bossEig.eigenvectors.forEach((ev: Vec2, idx: number) => {
          const [rx0, ry0] = toScreen(-ev[0] * 4.5, -ev[1] * 4.5);
          const [rx1, ry1] = toScreen(ev[0] * 4.5, ev[1] * 4.5);
          ctx.save();
          ctx.setLineDash([6, 6]);
          ctx.strokeStyle =
            idx === 0 ? 'rgba(16, 185, 129, 0.45)' : 'rgba(52, 211, 153, 0.25)';
          ctx.lineWidth = idx === 0 ? 1.6 : 1.2;
          ctx.beginPath();
          ctx.moveTo(rx0, ry0);
          ctx.lineTo(rx1, ry1);
          ctx.stroke();
          ctx.restore();

          // Label ray
          const [lx, ly] = toScreen(ev[0] * 2.55, ev[1] * 2.55);
          ctx.font = '600 10px "JetBrains Mono", monospace';
          ctx.fillStyle = 'rgba(52, 211, 153, 0.78)';
          ctx.fillText(`λ=${fmtNum(bossEig.eigenvalues[idx] ?? 0, 1)}`, lx + 4, ly - 4);
        });
      }

      // 5. Determinant Parallelogram spanned by Ae₁ and Ae₂
      const [e1x, e1y] = transform(1, 0);
      const [e2x, e2y] = transform(0, 1);
      const [oX, oY] = toScreen(0, 0);
      const [p1X, p1Y] = toScreen(e1x, e1y);
      const [p2X, p2Y] = toScreen(e2x, e2y);
      const [p12X, p12Y] = toScreen(e1x + e2x, e1y + e2y);

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(oX, oY);
      ctx.lineTo(p1X, p1Y);
      ctx.lineTo(p12X, p12Y);
      ctx.lineTo(p2X, p2Y);
      ctx.closePath();
      ctx.fillStyle = isLiveSingular
        ? 'rgba(244, 63, 94, 0.28)'
        : 'rgba(6, 182, 212, 0.19)';
      ctx.fill();
      ctx.strokeStyle = isLiveSingular
        ? 'rgba(244, 63, 94, 0.85)'
        : 'rgba(34, 211, 238, 0.65)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();

      // 6. Transformed basis vectors Aê₁ & Aê₂
      drawArrow(oX, oY, p1X, p1Y, '#22d3ee', 2.4, 'rgba(34, 211, 238, 0.5)', 'Ae₁');
      drawArrow(oX, oY, p2X, p2Y, '#38bdf8', 2.4, 'rgba(56, 189, 248, 0.5)', 'Ae₂');

      // 7. Enemy Skew Debuff vector (Crimson)
      if (stage.debuffVector) {
        const [dx, dy] = toScreen(stage.debuffVector[0], stage.debuffVector[1]);
        drawArrow(oX, oY, dx, dy, '#fb7185', 2.5, 'rgba(244, 63, 94, 0.7)', 'v_err');
      }

      // 8. Player Active Vector v (glowing Emerald if Eigen-aligned, Amber/White otherwise)
      const [vx, vy] = toScreen(stage.activeVector[0], stage.activeVector[1]);
      const vecColor = align.aligned ? '#34d399' : '#f8fafc';
      const vecGlow = align.aligned ? 'rgba(52, 211, 153, 0.9)' : 'rgba(248, 250, 252, 0.45)';
      drawArrow(
        oX,
        oY,
        vx,
        vy,
        vecColor,
        3.0,
        vecGlow,
        align.aligned ? 'v ★ EIGEN' : 'v',
      );

      // Origin node
      ctx.beginPath();
      ctx.arc(oX, oY, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = '#e2e8f0';
      ctx.fill();

      ctx.restore();

      if (t < 1) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [stage.matrix, stage.activeVector, stage.debuffVector, bossMatrix, align.aligned, bossEig]);

  return (
    <div className="relative h-full w-full overflow-hidden rounded-xl bg-[#090d16]">
      <canvas
        ref={canvasRef}
        className="block h-full w-full"
        aria-label="Live Linear Algebra 2D Transformation Viewport"
      />

      {/* Top-Left Matrix Readout */}
      <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-3 rounded-lg border border-cyan-500/25 bg-slate-950/85 px-3 py-1.5 backdrop-blur-md">
        <div className="katex-compact text-cyan-200">
          <KaTeXMath latex={`A = ${formatMatrixLatex(stage.matrix, 2)}`} />
        </div>
      </div>

      {/* Top-Right Invariants HUD */}
      <div className="pointer-events-none absolute right-3 top-3 flex flex-wrap items-center justify-end gap-1.5 font-mono text-[11px]">
        <span
          className={`rounded-md border px-2 py-0.5 font-semibold backdrop-blur-md ${
            singular
              ? 'animate-pulse border-rose-500/60 bg-rose-950/80 text-rose-300'
              : 'border-cyan-500/30 bg-slate-950/85 text-cyan-300'
          }`}
        >
          det(A) = {fmtNum(det, 2)}
        </span>
        <span className="rounded-md border border-slate-700/70 bg-slate-950/85 px-2 py-0.5 text-slate-300 backdrop-blur-md">
          rg={rk} · ker={nul}
        </span>
        <span className="rounded-md border border-slate-700/70 bg-slate-950/85 px-2 py-0.5 text-slate-400 backdrop-blur-md">
          ‖A‖={fmtNum(normF, 1)}
        </span>
      </div>

      {/* Bottom-Left Live Status Badges */}
      <div className="pointer-events-none absolute bottom-2.5 left-3 flex flex-wrap items-center gap-2 font-mono text-[11px]">
        {stage.singularLock && (
          <span className="animate-pulse rounded border border-rose-500/70 bg-rose-950/90 px-2 py-0.5 font-bold text-rose-200 shadow-[0_0_12px_rgba(244,63,94,0.45)]">
            ⚠ SINGULAR LOCK · RESTORE det(A) ≠ 0
          </span>
        )}
        {align.aligned && (
          <span className="rounded border border-emerald-500/60 bg-emerald-950/85 px-2 py-0.5 font-semibold text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.35)]">
            ★ EIGENVECTOR ALIGNED (λ≈{fmtNum(align.eigenvalue ?? 1, 1)})
          </span>
        )}
        {stage.debuffVector && (
          <span className="rounded border border-rose-500/50 bg-rose-950/80 px-2 py-0.5 text-rose-300">
            SKEW VECTOR ACTIVE · USE GRAM-SCHMIDT
          </span>
        )}
      </div>

      {/* Bottom-Right Legend */}
      <div className="pointer-events-none absolute bottom-2.5 right-3 hidden items-center gap-3 font-mono text-[10px] text-slate-400 sm:flex">
        <span className="flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-cyan-400" /> Basis Ae₁,Ae₂
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-emerald-400" /> Eigen-Rays
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-slate-100" /> Active v
        </span>
      </div>
    </div>
  );
};
