import { BOSSES } from '../data/bosses';
import {
  checkExtrema,
  checkIVT,
  computeDeltaForEpsilon,
  getAnalysisFunctionById,
} from '../math/analysis';
import {
  checkEigenvectorAlignment,
  determinant,
  fmtNum,
  frobeniusNorm,
  isSingular,
  isSymmetric,
  matrixRank,
  vecNorm,
} from '../math/linalg';
import type { GameState } from './types';

export interface LiveCardPreview {
  label: string;
  tone: 'cyan' | 'amber' | 'crimson' | 'emerald';
  highlight?: boolean;
}

/**
 * Computes live, deterministic status badges shown directly on each card in hand
 * so players immediately see when Eigen-Strike will CRIT, Inverse will FIZZLE, etc.
 */
export function getLiveCardPreview(cardDefId: string, state: GameState): LiveCardPreview | null {
  const bossId = state.bossOrder[state.bossIndex] ?? 'singular_determinant';
  const boss = BOSSES[bossId] ?? BOSSES.singular_determinant;
  const A = state.linalg.matrix;
  const v = state.linalg.activeVector;
  const fn = getAnalysisFunctionById(state.analysis.functionId);
  const x0 = state.analysis.x0;
  const chainMult = state.analysis.chainRuleActive ? 2 : 1;
  const diffBuff = state.analysis.derivativeBuff;

  switch (cardDefId) {
    case 'determinant_burst': {
      const det = Math.abs(determinant(A));
      const dmg = Math.round(8 + 7 * det);
      return det < 0.05
        ? { label: 'det=0 · 8 DMG', tone: 'crimson' }
        : { label: `|det|=${fmtNum(det, 1)} → ${dmg} DMG`, tone: 'cyan', highlight: det >= 1.8 };
    }
    case 'inverse_matrix': {
      if (isSingular(A, 1e-2)) {
        return { label: 'FIZZLE (det = 0!)', tone: 'crimson', highlight: true };
      }
      return { label: '16 DMG · +8 SHD', tone: 'cyan' };
    }
    case 'eigen_strike': {
      const bossAlign = checkEigenvectorAlignment(boss.bossMatrix, v, 15);
      const arenaAlign = checkEigenvectorAlignment(A, v, 15);
      if (bossAlign.aligned || arenaAlign.aligned) {
        return { label: 'EIGEN CRIT → 23 DMG!', tone: 'emerald', highlight: true };
      }
      return { label: 'Off-axis · 9 DMG', tone: 'cyan' };
    }
    case 'rank_restore': {
      return state.linalg.singularLock || isSingular(A, 1e-2)
        ? { label: 'BREAKS LOCK!', tone: 'emerald', highlight: true }
        : { label: '+10 SHD · 8 DMG', tone: 'cyan' };
    }
    case 'subspace_shield': {
      const rk = matrixRank(A, 1e-2);
      const shd = rk < 2 ? 21 : 7 + 5 * rk;
      return { label: `rg=${rk} → +${shd} SHD`, tone: 'emerald', highlight: rk < 2 };
    }
    case 'gram_schmidt': {
      return state.linalg.debuffVector
        ? { label: 'CLEANSE → +16 SHD', tone: 'emerald', highlight: true }
        : { label: '+10 SHD', tone: 'emerald' };
    }
    case 'shear_matrix': {
      const dmg = Math.round(4 * frobeniusNorm(A));
      return { label: `~${dmg} DMG · det inv.`, tone: 'cyan' };
    }
    case 'scaling_matrix': {
      const dmg = Math.round(5 * frobeniusNorm(A));
      return { label: `×2.08 det · ~${dmg} DMG`, tone: 'cyan' };
    }
    case 'matrix_product': {
      return state.linalg.lastMatrixPlayed
        ? { label: `CHAIN × ${state.linalg.lastMatrixPlayed.name}`, tone: 'emerald', highlight: true }
        : { label: 'Play matrix first', tone: 'cyan' };
    }
    case 'transpose_matrix': {
      return isSymmetric(A, 0.08)
        ? { label: 'Aᵀ=A SYM → 14 DMG!', tone: 'emerald', highlight: true }
        : { label: '+9 SHD · Mirror', tone: 'cyan' };
    }
    case 'linear_combination': {
      const dmg = Math.round(7 + 3 * vecNorm(v));
      return { label: `‖v‖=${fmtNum(vecNorm(v), 1)} → ${dmg} DMG`, tone: 'cyan' };
    }
    case 'extrema_hunter': {
      const ext = checkExtrema(fn, x0, 0.38);
      if (ext.isExtremum) {
        const dmg = Math.round((27 + diffBuff) * chainMult);
        return { label: `f'=0 CRIT → ${dmg} DMG!`, tone: 'emerald', highlight: true };
      }
      return { label: `f'=${fmtNum(ext.slope, 1)} · ${Math.round((9 + diffBuff) * chainMult)} DMG`, tone: 'amber' };
    }
    case 'ivt_strike': {
      const ivt = checkIVT(fn, x0 - 1.35, x0 + 1.35);
      if (ivt.hasZeroCrossing) {
        const dmg = Math.round((16 + diffBuff) * chainMult);
        return { label: `ROOT c≈${fmtNum(ivt.rootApprox ?? 0, 1)} · ${dmg} PIERCE!`, tone: 'emerald', highlight: true };
      }
      return { label: 'No 0-cross · 8 DMG', tone: 'amber' };
    }
    case 'differentiate': {
      const slope = Math.abs(fn.derivative(x0));
      const dmg = Math.round((5 + 3 * slope) * chainMult);
      const buff = Math.round(Math.max(3, slope * 4));
      return { label: `${dmg} DMG · +${buff} Next`, tone: 'amber', highlight: slope >= 1.5 };
    }
    case 'epsilon_delta_ward': {
      const delta = computeDeltaForEpsilon(fn, x0, 1.35);
      return { label: `δ=${fmtNum(delta, 2)} Ward · +7 SHD`, tone: 'emerald', highlight: delta >= 0.55 };
    }
    case 'ratio_root_test': {
      const stacks = state.analysis.divergenceStacks;
      if (stacks > 0) {
        return { label: `CLEANSE ×${stacks} → ${stacks * 7} DMG!`, tone: 'emerald', highlight: true };
      }
      return { label: 'No Divergence · +6 SHD', tone: 'amber' };
    }
    case 'limit_surge': {
      const nextN = state.analysis.limitSurgeN + 1;
      return nextN >= 3
        ? { label: `n=${nextN} → 26 LIMIT BURST!`, tone: 'emerald', highlight: true }
        : { label: `Charge n=${nextN}/3`, tone: 'amber' };
    }
    case 'partial_sum': {
      const total = Math.round(
        (8 + state.cardsPlayedThisTurn * 6 + state.analysis.partialSumCharge + diffBuff) * chainMult,
      );
      return { label: `S_${state.cardsPlayedThisTurn + 1} → ${total} DMG`, tone: 'amber', highlight: total >= 20 };
    }
    case 'geometric_series': {
      const total = Math.round((15 + 6 + diffBuff) * chainMult);
      return { label: `|q|=0.6 → ${total} DMG`, tone: 'amber' };
    }
    default:
      return null;
  }
}
