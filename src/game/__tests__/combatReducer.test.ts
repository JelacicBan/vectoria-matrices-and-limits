import { describe, expect, it } from 'vitest';
import { combatReducer, createInitialGameState } from '../combatReducer';

describe('VECTORIA combat reducer integration', () => {
  it('fizzles Inverse A⁻¹ when det(A) = 0 and clears Singular Lock via Rank Restoration', () => {
    let state = combatReducer(createInitialGameState(), {
      type: 'START_RUN',
      archetype: 'spectral_vanguard',
      difficulty: 'chill',
      sandboxMode: true,
    });

    // Inject Singular Lock (det = 0)
    state = combatReducer(state, { type: 'SANDBOX_TRIGGER_HAZARD', hazard: 'singular' });
    expect(state.linalg.singularLock).toBe(true);

    // Add & play Inverse A⁻¹ -> must FIZZLE!
    state = combatReducer(state, { type: 'SANDBOX_ADD_CARD', cardDefId: 'inverse_matrix' });
    const invCard = state.hand[state.hand.length - 1];
    state = combatReducer(state, { type: 'PLAY_CARD', cardUid: invCard.uid });
    expect(state.stats.fizzles).toBe(1);
    expect(state.proofLog[0].outcome).toBe('fizzle');

    // Add & play Rank Restoration -> clears Singular Lock!
    state = combatReducer(state, { type: 'SANDBOX_ADD_CARD', cardDefId: 'rank_restore' });
    const restoreCard = state.hand[state.hand.length - 1];
    state = combatReducer(state, { type: 'PLAY_CARD', cardUid: restoreCard.uid });
    expect(state.linalg.singularLock).toBe(false);
    expect(state.proofLog[0].outcome).toBe('counter');
  });

  it('triggers Basis Change + Eigen-Strike 2.5x critical hit deterministically', () => {
    let state = combatReducer(createInitialGameState(), {
      type: 'START_RUN',
      archetype: 'spectral_vanguard',
      difficulty: 'chill',
      sandboxMode: true,
    });

    const initialBossHp = state.bossHp;
    state = combatReducer(state, { type: 'SANDBOX_ADD_CARD', cardDefId: 'basis_change' });
    const basisCard = state.hand[state.hand.length - 1];
    state = combatReducer(state, { type: 'PLAY_CARD', cardUid: basisCard.uid });

    state = combatReducer(state, { type: 'SANDBOX_ADD_CARD', cardDefId: 'eigen_strike' });
    const eigenCard = state.hand[state.hand.length - 1];
    state = combatReducer(state, { type: 'PLAY_CARD', cardUid: eigenCard.uid });

    expect(state.bossHp).toBe(initialBossHp - 23);
    expect(state.stats.crits).toBe(1);
    expect(state.proofLog[0].outcome).toBe('crit');
  });

  it('triggers Domain Shift + Extrema Hunter 3x crit and cleanses Divergence with Ratio Test', () => {
    let state = combatReducer(createInitialGameState(), {
      type: 'START_RUN',
      archetype: 'series_architect',
      difficulty: 'chill',
      sandboxMode: true,
    });

    // Domain shift snaps x0 to a local extremum
    state = combatReducer(state, { type: 'SANDBOX_ADD_CARD', cardDefId: 'domain_shift' });
    const shiftCard = state.hand[state.hand.length - 1];
    state = combatReducer(state, { type: 'PLAY_CARD', cardUid: shiftCard.uid });

    const hpBefore = state.bossHp;
    state = combatReducer(state, { type: 'SANDBOX_ADD_CARD', cardDefId: 'extrema_hunter' });
    const extCard = state.hand[state.hand.length - 1];
    state = combatReducer(state, { type: 'PLAY_CARD', cardUid: extCard.uid });
    expect(state.bossHp).toBe(hpBefore - 27);
    expect(state.proofLog[0].outcome).toBe('crit');

    // Divergence hazard countered by Ratio / Root Test
    state = combatReducer(state, { type: 'SANDBOX_TRIGGER_HAZARD', hazard: 'divergence' });
    expect(state.analysis.divergenceStacks).toBe(2);
    state = combatReducer(state, { type: 'SANDBOX_ADD_CARD', cardDefId: 'ratio_root_test' });
    const ratioCard = state.hand[state.hand.length - 1];
    state = combatReducer(state, { type: 'PLAY_CARD', cardUid: ratioCard.uid });
    expect(state.analysis.divergenceStacks).toBe(0);
    expect(state.proofLog[0].outcome).toBe('counter');
  });

  it('supports MMORPG Overdrive Ultimate, Mana Potion, and Tavern Forging', () => {
    let state = combatReducer(createInitialGameState(), {
      type: 'START_RUN',
      archetype: 'spectral_vanguard',
      difficulty: 'chill',
      sandboxMode: true,
    });

    // Mana Elixir grants +2 energy
    const energyBefore = state.energy;
    state = combatReducer(state, { type: 'USE_POTION', kind: 'mana' });
    expect(state.energy).toBe(energyBefore + 2);
    expect(state.rpg.manaPotions).toBe(0);

    // Charge Overdrive to 100% and trigger Ultimate
    state = combatReducer(state, { type: 'SANDBOX_TRIGGER_HAZARD', hazard: 'fill_overdrive' });
    expect(state.rpg.overdrive).toBe(100);
    const bossHpBefore = state.bossHp;
    state = combatReducer(state, { type: 'USE_OVERDRIVE' });
    expect(state.rpg.overdrive).toBe(0);
    expect(state.bossHp).toBe(bossHpBefore - 32);
    expect(state.playerShield).toBeGreaterThanOrEqual(20);

    // Perfect Parry deals 0 damage to hero and counter-slashes boss for 12 DMG!
    const hpBeforeParry = state.playerHp;
    const bossBeforeParry = state.bossHp;
    state = combatReducer(state, { type: 'END_TURN', parryResult: 'perfect' });
    expect(state.playerHp).toBe(hpBeforeParry);
    expect(state.bossHp).toBe(bossBeforeParry - 12);
  });
});
