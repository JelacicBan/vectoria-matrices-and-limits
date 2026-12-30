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
  frobeniusNorm,
  isSingular,
  isSymmetric,
  matrixRank,
  vecNorm,
} from '../math/linalg';
import type { GameState } from './types';

export interface LiveCardPreview {
  /** Big unmistakable action readout (e.g. "⚔️ 16 DMG", "💥 23 CRIT!", "🛡️ +17 SCHILD") */
  label: string;
  /** Optional tiny combo callout badge shown on top of the card */
  badge?: string;
  tone: 'cyan' | 'amber' | 'crimson' | 'emerald' | 'gold';
  highlight?: boolean;
}

export function getLiveCardPreview(
  cardDefId: string,
  state: GameState,
  upgraded = false,
): LiveCardPreview | null {
  const bossId = state.bossOrder[state.bossIndex] ?? 'nullspace_golem';
  const boss = BOSSES[bossId] ?? BOSSES.nullspace_golem;
  const A = state.linalg.matrix;
  const v = state.linalg.activeVector;
  const fn = getAnalysisFunctionById(state.analysis.functionId);
  const x0 = state.analysis.x0;
  const chainMult = state.analysis.chainRuleActive ? 2 : 1;
  const diffBuff = state.analysis.derivativeBuff;

  const handIds = new Set(state.hand.map((c) => c.defId));

  const relicAtk = state.rpg.relics.includes('blade_of_eigen') ? 4 : 0;
  const comboFire =
    state.rpg.relics.includes('gauss_gauntlet') && state.rpg.comboCount >= 3 ? 5 : 0;
  const upgDmg = upgraded ? 5 : 0;
  const upgShd = upgraded ? 4 : 0;
  const flatAtk = state.rpg.attackBonus + relicAtk + comboFire + upgDmg;
  const flatShd = (state.rpg.relics.includes('aegis_rank_two') ? 2 : 0) + upgShd;

  switch (cardDefId) {
    case 'determinant_burst': {
      const det = Math.abs(determinant(A));
      const dmg = Math.round(8 + 7 * det + flatAtk);
      if (det < 0.05) {
        return { label: `⚔️ ${8 + flatAtk} DMG (schwach)`, tone: 'crimson' };
      }
      const boosted = det >= 1.8;
      return {
        label: boosted ? `💥 ${dmg} MEGA-DMG!` : `⚔️ ${dmg} DMG`,
        badge: boosted ? '🔥 COMBO!' : undefined,
        tone: boosted ? 'gold' : 'cyan',
        highlight: boosted,
      };
    }

    case 'inverse_matrix': {
      if (isSingular(A, 1e-2)) {
        return {
          label: '🚫 GESPERRT (det=0)',
          badge: '⚠️ ERST RETTEN',
          tone: 'crimson',
          highlight: true,
        };
      }
      return {
        label: `⚔️ ${16 + flatAtk} DMG · 🛡️ +${8 + flatShd}`,
        tone: 'cyan',
      };
    }

    case 'eigen_strike': {
      const bossAlign = checkEigenvectorAlignment(boss.bossMatrix, v, 16);
      const arenaAlign = checkEigenvectorAlignment(A, v, 16);
      if (bossAlign.aligned || arenaAlign.aligned) {
        const critBonus = state.rpg.relics.includes('blade_of_eigen') ? 6 : 0;
        return {
          label: `💥 ${23 + flatAtk + critBonus} CRIT!`,
          badge: '★ CRIT BEREIT!',
          tone: 'gold',
          highlight: true,
        };
      }
      return {
        label: `⚔️ ${9 + flatAtk} DMG`,
        tone: 'cyan',
      };
    }

    case 'basis_change': {
      const hasEigen = handIds.has('eigen_strike');
      return {
        label: '🎯 Zielen + 1 Karte',
        badge: hasEigen ? '✨ 1. SPIELEN' : undefined,
        tone: hasEigen ? 'gold' : 'emerald',
        highlight: hasEigen,
      };
    }

    case 'rank_restore': {
      const needCounter = state.linalg.singularLock || isSingular(A, 1e-2);
      return needCounter
        ? {
            label: `⚡ SPERRE BRECHEN!`,
            badge: '⚡ KONTER!',
            tone: 'emerald',
            highlight: true,
          }
        : {
            label: `🛡️ +${10 + flatShd} · ⚔️ ${8 + flatAtk}`,
            tone: 'emerald',
          };
    }

    case 'subspace_shield': {
      const rk = matrixRank(A, 1e-2);
      const shd = (rk < 2 ? 21 : 7 + 5 * rk) + flatShd;
      return {
        label: `🛡️ +${shd} SCHILD`,
        badge: rk < 2 ? '🔥 BONUS!' : undefined,
        tone: 'emerald',
        highlight: rk < 2,
      };
    }

    case 'gram_schmidt': {
      return state.linalg.debuffVector
        ? {
            label: `✨ REINIGEN → 🛡️ +${16 + flatShd}`,
            badge: '⚡ KONTER!',
            tone: 'emerald',
            highlight: true,
          }
        : {
            label: `🛡️ +${10 + flatShd} SCHILD`,
            tone: 'emerald',
          };
    }

    case 'shear_matrix': {
      const dmg = Math.round(4 * frobeniusNorm(A) + flatAtk);
      return { label: `⚔️ ${dmg} DMG`, tone: 'cyan' };
    }

    case 'rotation_matrix': {
      return {
        label: `⚔️ ${6 + flatAtk} DMG · 🛡️ +${5 + flatShd}`,
        tone: 'cyan',
      };
    }

    case 'scaling_matrix': {
      const dmg = Math.round(5 * frobeniusNorm(A) + flatAtk);
      const hasDetBurst = handIds.has('determinant_burst');
      return {
        label: `⚔️ ${dmg} DMG · ×2`,
        badge: hasDetBurst ? '✨ 1. SPIELEN' : undefined,
        tone: hasDetBurst ? 'gold' : 'cyan',
        highlight: hasDetBurst,
      };
    }

    case 'matrix_product': {
      return state.linalg.lastMatrixPlayed
        ? {
            label: `💥 KETTEN-CRIT!`,
            badge: '🔥 COMBO!',
            tone: 'gold',
            highlight: true,
          }
        : { label: `⚔️ Nach Matrix`, tone: 'cyan' };
    }

    case 'transpose_matrix': {
      return isSymmetric(A, 0.08)
        ? {
            label: `💥 ${14 + flatAtk} CRIT · 🛡️ +${9 + flatShd}`,
            badge: '★ SYMMETRIE!',
            tone: 'gold',
            highlight: true,
          }
        : { label: `🛡️ +${9 + flatShd} SCHILD`, tone: 'cyan' };
    }

    case 'linear_combination': {
      const dmg = Math.round(7 + 3 * vecNorm(v) + flatAtk);
      return { label: `⚔️ ${dmg} DMG`, tone: 'cyan' };
    }

    case 'char_poly_check': {
      return {
        label: `🎯 QUIZ: +2 Mana & 20`,
        badge: '★ BONUS!',
        tone: 'gold',
        highlight: true,
      };
    }

    case 'monotonic_bound': {
      const shd = 9 + Math.min(3, state.analysis.monotoneHistory.length) * 4 + flatShd;
      return {
        label: `🛡️ +${shd} SCHILD`,
        tone: 'emerald',
      };
    }

    case 'extrema_hunter': {
      const ext = checkExtrema(fn, x0, 0.38);
      if (ext.isExtremum) {
        const critBonus = state.rpg.relics.includes('blade_of_eigen') ? 6 : 0;
        const dmg = Math.round((27 + diffBuff) * chainMult + flatAtk + critBonus);
        return {
          label: `💥 ${dmg} MEGA-CRIT!`,
          badge: '★ CRIT BEREIT!',
          tone: 'gold',
          highlight: true,
        };
      }
      return {
        label: `⚔️ ${Math.round((9 + diffBuff) * chainMult + flatAtk)} DMG`,
        tone: 'amber',
      };
    }

    case 'domain_shift': {
      const hasExtrema = handIds.has('extrema_hunter');
      return {
        label: '✨ GRATIS + 1 Karte',
        badge: hasExtrema ? '✨ 1. SPIELEN' : '0 MANA',
        tone: hasExtrema ? 'gold' : 'emerald',
        highlight: true,
      };
    }

    case 'ivt_strike': {
      const ivt = checkIVT(fn, x0 - 1.35, x0 + 1.35);
      if (ivt.hasZeroCrossing) {
        const dmg = Math.round((16 + diffBuff) * chainMult + flatAtk);
        return {
          label: `💥 ${dmg} DURCHBRUCH!`,
          badge: '★ SCHILD-PIERCE',
          tone: 'gold',
          highlight: true,
        };
      }
      return { label: `⚔️ ${8 + flatAtk} DMG`, tone: 'amber' };
    }

    case 'differentiate': {
      const slope = Math.abs(fn.derivative(x0));
      const dmg = Math.round((5 + 3 * slope) * chainMult + flatAtk);
      const buff = Math.round(Math.max(3, slope * 4));
      return {
        label: `⚔️ ${dmg} DMG · +${buff} Boost`,
        tone: 'amber',
        highlight: slope >= 1.5,
      };
    }

    case 'chain_rule': {
      return {
        label: '🔥 Nächster Zauber ×2!',
        badge: '✨ 1. SPIELEN',
        tone: 'gold',
        highlight: true,
      };
    }

    case 'epsilon_delta_ward': {
      const delta = computeDeltaForEpsilon(fn, x0, 1.35);
      return {
        label: `🛡️ +${7 + flatShd} · Parry ×2`,
        badge: delta >= 0.55 ? '🛡️ TOP SCHUTZ' : undefined,
        tone: 'emerald',
        highlight: delta >= 0.55,
      };
    }

    case 'ratio_root_test': {
      const stacks = state.analysis.divergenceStacks;
      if (stacks > 0) {
        return {
          label: `⚡ BANN → ${stacks * 7 + flatAtk} DMG!`,
          badge: '⚡ KONTER!',
          tone: 'gold',
          highlight: true,
        };
      }
      return { label: `🛡️ +${6 + flatShd} SCHILD`, tone: 'amber' };
    }

    case 'limit_surge': {
      const nextN = state.analysis.limitSurgeN + 1;
      return nextN >= 3
        ? {
            label: `💥 ${26 + flatAtk} LIMIT-BURST!`,
            badge: '🔥 ENTLADEN!',
            tone: 'gold',
            highlight: true,
          }
        : { label: `⚡ Laden (${nextN}/3)`, tone: 'amber' };
    }

    case 'partial_sum': {
      const total = Math.round(
        (8 + state.cardsPlayedThisTurn * 6 + state.analysis.partialSumCharge + diffBuff) * chainMult +
          flatAtk,
      );
      return {
        label: `⚔️ ${total} DMG`,
        badge: total >= 20 ? '🔥 FINISHER!' : undefined,
        tone: total >= 20 ? 'gold' : 'amber',
        highlight: total >= 20,
      };
    }

    case 'geometric_series': {
      const total = Math.round((15 + 6 + diffBuff) * chainMult + flatAtk);
      return { label: `🔥 4× Salve (${total} DMG)`, tone: 'amber' };
    }

    default:
      return null;
  }
}
