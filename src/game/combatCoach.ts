import { BOSSES } from '../data/bosses';
import { CARDS } from '../data/cards';
import { checkExtrema, getAnalysisFunctionById } from '../math/analysis';
import { checkEigenvectorAlignment, determinant, isSingular } from '../math/linalg';
import type { BossIntent, GameState } from './types';

export interface SmartCoachTip {
  text: string;
  tone: 'gold' | 'emerald' | 'crimson' | 'blue';
}

export interface BattleDialogue {
  speaker: 'hero' | 'boss';
  text: string;
  tone: 'normal' | 'crit' | 'taunt' | 'panic' | 'parry';
}

/**
 * Generates a single crystal-clear, friendly 1-line tactical suggestion
 * so new players immediately discover fun combos without reading a textbook!
 */
export function getSmartCoachTip(state: GameState, intent: BossIntent, difficultyBonus: number): SmartCoachTip {
  const bossId = state.bossOrder[state.bossIndex] ?? 'nullspace_golem';
  const boss = BOSSES[bossId] ?? BOSSES.nullspace_golem;
  const playable = state.hand.filter((c) => {
    const def = CARDS[c.defId];
    return def && ((state.sandboxMode && state.infiniteEnergy) || state.energy >= def.cost);
  });
  const playableIds = new Set(playable.map((c) => c.defId));
  const incomingDmg = intent.damage + difficultyBonus;

  // 1. Overdrive ready!
  if (state.rpg.overdrive >= 100) {
    return {
      text: '🔥 ULTIMATE IST VOLL! Drück den goldenen ULT-Button für massiven Schaden!',
      tone: 'gold',
    };
  }

  // 2. Out of playable cards -> tell player to end turn & parry!
  if (playable.length === 0) {
    return {
      text:
        incomingDmg > 0
          ? '⚡ Mana leer! Drück „Zug Beenden“ und pariere den Boss-Angriff im grünen Feld!'
          : '⚡ Mana leer! Drück „Zug Beenden“ für frische Karten.',
      tone: 'blue',
    };
  }

  // 3. Urgent Boss Hazard counters
  if (state.linalg.singularLock && playableIds.has('rank_restore')) {
    return {
      text: '⚠️ Boss-Sperre aktiv! Spiel „Rang-Rettung“, um sie zu zerbrechen + Schild!',
      tone: 'crimson',
    };
  }
  if (state.analysis.divergenceStacks > 0 && playableIds.has('ratio_root_test')) {
    return {
      text: '🔥 Divergenz-Fluch aktiv! Spiel „Konvergenz-Bann“ für fetten Konter-Schaden!',
      tone: 'emerald',
    };
  }
  if (state.linalg.debuffVector && playableIds.has('gram_schmidt')) {
    return {
      text: '✨ Boss-Debuff aktiv! Spiel „Gram-Schmidt“ zum Reinigen & +16 Schild!',
      tone: 'emerald',
    };
  }

  // 4. Ready-to-fire CRITS right now!
  const aligned =
    checkEigenvectorAlignment(boss.bossMatrix, state.linalg.activeVector, 16).aligned ||
    checkEigenvectorAlignment(state.linalg.matrix, state.linalg.activeVector, 16).aligned;
  if (aligned && playableIds.has('eigen_strike')) {
    return {
      text: '💥 VOLLE ACHSE! Spiel jetzt „Eigen-Schlag“ für den 2.5× MEGA-CRIT!',
      tone: 'gold',
    };
  }

  const fn = getAnalysisFunctionById(state.analysis.functionId);
  if (checkExtrema(fn, state.analysis.x0, 0.38).isExtremum && playableIds.has('extrema_hunter')) {
    return {
      text: '💥 GIPFEL ERREICHT! Spiel jetzt „Gipfel-Schlag“ für 27 MEGA-CRIT!',
      tone: 'gold',
    };
  }

  // 5. Two-card Combo Setups right in the player's hand!
  if (playableIds.has('basis_change') && playableIds.has('eigen_strike') && state.energy >= 2) {
    return {
      text: '💡 Combo auf der Hand: Erst „Basiswechsel“, dann „Eigen-Schlag“ → 2.5× CRIT!',
      tone: 'gold',
    };
  }
  if (playableIds.has('domain_shift') && playableIds.has('extrema_hunter')) {
    return {
      text: '💡 Gratis-Combo: Erst „Gipfel-Schritt“ (0 Mana), dann „Gipfel-Schlag“ → 27 CRIT!',
      tone: 'gold',
    };
  }
  if (playableIds.has('scaling_matrix') && playableIds.has('determinant_burst') && state.energy >= 3) {
    return {
      text: '💡 Starke Combo: Erst „Kraft-Skalierung“, dann „Determinanten-Stoß“!',
      tone: 'gold',
    };
  }
  if (playableIds.has('chain_rule') && playable.some((c) => CARDS[c.defId]?.discipline === 'analysis' && c.defId !== 'chain_rule')) {
    return {
      text: '💡 Spiel erst „Kettenregel ×2“ — dann haut dein nächster Gold-Zauber doppelt rein!',
      tone: 'gold',
    };
  }
  if (playableIds.has('domain_shift')) {
    return {
      text: '✨ „Gipfel-Schritt“ kostet 0 Mana und zieht sofort eine neue Karte!',
      tone: 'emerald',
    };
  }
  if (Math.abs(determinant(state.linalg.matrix)) >= 1.8 && playableIds.has('determinant_burst')) {
    return {
      text: '🔥 Deine Matrix ist riesig! Spiel „Determinanten-Stoß“ für Mega-Schaden!',
      tone: 'gold',
    };
  }
  if (isSingular(state.linalg.matrix, 1e-2) && playableIds.has('inverse_matrix')) {
    return {
      text: '⚠️ Achtung: „Umkehr-Schlag A⁻¹“ klappt gerade nicht (det = 0)! Erst „Rang-Rettung“ spielen.',
      tone: 'crimson',
    };
  }

  // 6. Defensive hint if big hit is coming
  if (incomingDmg >= 14 && state.playerShield < 8) {
    const hasShieldCard = playable.some((c) =>
      ['subspace_shield', 'epsilon_delta_ward', 'monotonic_bound', 'gram_schmidt', 'rotation_matrix'].includes(c.defId),
    );
    if (hasShieldCard) {
      return {
        text: `🛡️ Achtung: Der Boss greift gleich mit ${incomingDmg} DMG an — bau etwas Schild auf!`,
        tone: 'emerald',
      };
    }
  }

  // 7. Friendly default tip
  if (state.turn === 1 && state.cardsPlayedThisTurn === 0) {
    return {
      text: '👆 Tippe auf eine Karte zum Angreifen — goldene Karten starten starke Combos!',
      tone: 'blue',
    };
  }

  return {
    text: `⚔️ Noch ${state.energy} Mana übrig! Kombiniere Karten, um deinen Combo-Bonus & ULT zu laden.`,
    tone: 'blue',
  };
}

/**
 * Generates expressive, short German comic speech bubbles for Hero & Boss
 * so the duel feels alive and full of personality.
 */
export function getBattleDialogue(state: GameState): BattleDialogue | null {
  const latest = state.proofLog[0];
  const bossId = state.bossOrder[state.bossIndex] ?? 'nullspace_golem';

  // Turn 1 intro boss taunt before first card
  if (state.turn === 1 && state.cardsPlayedThisTurn === 0) {
    if (bossId === 'nullspace_golem') {
      return { speaker: 'boss', text: 'Zeig mir deine Combos, kleiner Held!', tone: 'taunt' };
    }
    if (bossId === 'singular_determinant') {
      return { speaker: 'boss', text: 'Ich mache deine Matrix platt — det = 0!', tone: 'taunt' };
    }
    if (bossId === 'divergent_series') {
      return { speaker: 'boss', text: 'Mein Schaden wächst ins Unendliche!', tone: 'taunt' };
    }
    return { speaker: 'boss', text: 'Willkommen zur letzten Prüfung!', tone: 'taunt' };
  }

  // Toast-driven parry / boss reaction
  if (state.toast?.title.includes('PERFECT PARRY')) {
    return { speaker: 'hero', text: 'PERFEKT PARIERT! Nimm das!', tone: 'parry' };
  }
  if (state.toast?.title.includes('GUARD PARRY')) {
    return { speaker: 'hero', text: 'Stark geblockt!', tone: 'parry' };
  }

  // Overdrive ready celebration
  if (state.rpg.overdrive >= 100 && state.cardsPlayedThisTurn > 0) {
    return { speaker: 'hero', text: 'ULTIMATE BEREIT! Zeit fürs Finale!', tone: 'crit' };
  }

  // Boss panicking at low HP
  if (state.bossHp > 0 && state.bossHp / Math.max(1, state.bossMaxHp) <= 0.28) {
    return { speaker: 'boss', text: 'Urgh... meine Rüstung bröckelt!', tone: 'panic' };
  }

  if (!latest) return null;

  if (latest.outcome === 'fizzle') {
    return { speaker: 'boss', text: 'HAHA! det = 0! Nicht invertierbar!', tone: 'taunt' };
  }
  if (latest.discipline === 'rpg') {
    return { speaker: 'boss', text: 'NEIN!! Was für eine Urgewalt!!', tone: 'panic' };
  }
  if (latest.outcome === 'crit') {
    return { speaker: 'hero', text: 'VOLLTREFFER! Der saß perfekt!', tone: 'crit' };
  }
  if (latest.outcome === 'counter') {
    return { speaker: 'hero', text: 'Konter sitzt — Trick durchschaut!', tone: 'parry' };
  }
  if (state.rpg.comboCount >= 3) {
    return { speaker: 'hero', text: `${state.rpg.comboCount}× COMBO! Unaufhaltsam!`, tone: 'crit' };
  }

  return null;
}
