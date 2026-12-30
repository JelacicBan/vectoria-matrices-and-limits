import { describe, expect, it } from 'vitest';
import { SNAP_CARDS, STARTER_DECK_IDS, STARTER_UNLOCKED_IDS, buildSmartRandomDeck } from '../snapCards';
import {
  applyEnemyCardToLocation,
  createSnapMatch,
  endSnapTurn,
  evaluateLocationScores,
  playPlayerCardToLocation,
  resolveMathTurn,
  toggleDoubleStakes,
} from '../snapEngine';

describe('VECTORIA Snap Engine', () => {
  it('builds a balanced 8-card random deck with both LinAlg and Analysis cards', () => {
    const deck = buildSmartRandomDeck(STARTER_UNLOCKED_IDS);
    expect(deck).toHaveLength(8);
    expect(new Set(deck).size).toBe(8);
    const linalgCount = deck.filter((id) => SNAP_CARDS[id].discipline === 'linalg').length;
    const analysisCount = deck.filter((id) => SNAP_CARDS[id].discipline === 'analysis').length;
    expect(linalgCount).toBe(4);
    expect(analysisCount).toBe(4);
  });

  it('grants bonus energy on math streak and plays cards onto 3 locations', () => {
    let state = createSnapMatch(STARTER_DECK_IDS, () => 0.2);
    expect(state.phase).toBe('math');
    expect(state.round).toBe(1);

    // Solve Round 1 math -> 2 energy
    state = resolveMathTurn(state, true);
    expect(state.phase).toBe('play');
    expect(state.energy).toBe(2);
    expect(state.mathStreak).toBe(1);

    // Play first affordable card
    const playableIdx = state.playerHand.findIndex((id) => SNAP_CARDS[id].cost <= state.energy);
    expect(playableIdx).toBeGreaterThanOrEqual(0);
    state = playPlayerCardToLocation(state, playableIdx, 0, 1);
    expect(state.locations[0].playerCards).toHaveLength(1);

    // End Round 1 -> advances to Round 2 math
    state = endSnapTurn(state, { isLivePvp: false, rng: () => 0.3 });
    expect(state.round).toBe(2);
    expect(state.phase).toBe('math');

    // Solve Round 2 math -> 2-streak gives +1 bonus energy (base 3 + 1 = 4)
    state = resolveMathTurn(state, true);
    expect(state.energy).toBe(4);
    expect(state.mathStreak).toBe(2);
  });

  it('evaluates counter_heavy, shield_guard, and enemy_drain accurately', () => {
    let state = createSnapMatch(STARTER_DECK_IDS, () => 0.1);
    // Force neutral location so only card abilities are tested
    state.locations[0].def = {
      id: 'test_neutral',
      name: 'Test',
      shortRule: 'Neutral',
      accent: 'blue',
      effect: 'all_plus_two',
    };
    state = resolveMathTurn(state, true);

    // Enemy plays heavy Rank Titan (8 power) + Transpose Mirror (-3 drain) at loc 0
    state = applyEnemyCardToLocation(state, 'rank_titan', 0, 1, false);
    state = applyEnemyCardToLocation(state, 'transpose_mirror', 0, 1, false);

    // Player places Det-Brecher (5 base + 5 counter_heavy + 2 location - 3 drain = 9)
    state.playerHand = ['det_hammer', 'kernel_shield'];
    state.energy = 10;
    state = playPlayerCardToLocation(state, 0, 0, 1);
    let evals = evaluateLocationScores(state);
    expect(evals[0].playerPower).toBe(9);

    // Player adds Kernel Shield (4 base + 2 loc = 6, AND blocks the -3 drain!) -> 12 + 6 = 18
    state = playPlayerCardToLocation(state, 0, 0, 1);
    evals = evaluateLocationScores(state);
    expect(evals[0].playerPower).toBe(18);
  });

  it('completes a full 5-round match and supports doubling stakes', () => {
    let state = createSnapMatch(STARTER_DECK_IDS, () => 0.4);
    state = toggleDoubleStakes(state);
    expect(state.doubled).toBe(true);

    for (let r = 1; r <= 5; r += 1) {
      state = resolveMathTurn(state, true);
      state = endSnapTurn(state, { isLivePvp: false, rng: () => 0.4 });
    }
    expect(state.phase).toBe('finished');
    expect(state.winner).not.toBeNull();
  });
});
