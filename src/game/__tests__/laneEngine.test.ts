import { describe, expect, it } from 'vitest';
import {
  buildBalancedRandomDeck,
  doesCounter,
  getDeckBalance,
  STARTER_UNLOCKED_IDS,
} from '../clashDeck';
import {
  createLaneSimState,
  deployCardAction,
  deployPlayerCard,
  deployUltimateStrike,
  stepLaneBattle,
} from '../laneEngine';

describe('VECTORIA v3.0 2-lane Clash Royale engine, Counter Triangle & Deck Mixer', () => {
  it('builds a balanced 8-card random deck covering Tanks, Breakers, Splash & Utility', () => {
    const deck = buildBalancedRandomDeck(STARTER_UNLOCKED_IDS);
    expect(deck).toHaveLength(8);
    expect(new Set(deck).size).toBe(8);
    const balance = getDeckBalance(deck);
    expect(balance.tank).toBe(2);
    expect(balance.breaker).toBe(2);
    expect(balance.splash).toBe(2);
    expect(balance.utility).toBe(2);
  });

  it('enforces the 1.5x Counter Triangle (Breaker > Tank > Splash > Breaker)', () => {
    expect(doesCounter('breaker', 'tank')).toBe(true);
    expect(doesCounter('splash', 'breaker')).toBe(true);
    expect(doesCounter('tank', 'splash')).toBe(true);
    expect(doesCounter('tank', 'breaker')).toBe(false);

    // Spawn a Breaker Knight vs Enemy Tank Golem on the same lane -> must fire counter_hit!
    let sim = createLaneSimState(0, 1, 'pvp_1v1');
    sim = deployCardAction(sim, 'player', 'linear_combination', 1, 'left', 1, false).state;
    sim = deployCardAction(sim, 'enemy', 'shear_matrix', 1, 'left', 1, false).state;

    let sawCounter = false;
    for (let i = 0; i < 60; i += 1) {
      const res = stepLaneBattle(sim, 0.1);
      sim = res.state;
      if (res.events.some((e) => e.kind === 'counter_hit')) sawCounter = true;
    }
    expect(sawCounter).toBe(true);
  });

  it('deploys twin knights on BOTH lanes, supports 2v2 Koop partner & Double Elixir', () => {
    let sim = createLaneSimState(0, 2, 'coop_2v2');
    const twinRes = deployPlayerCard(sim, 'eigen_clone', 1, 'left', 1.5, true);
    sim = twinRes.state;
    expect(sim.units.filter((u) => u.side === 'player')).toHaveLength(2);

    // Partner unit deploys cleanly onto right lane
    const partnerRes = deployCardAction(sim, 'player', 'shear_matrix', 2, 'right', 1, false, true);
    sim = partnerRes.state;
    expect(sim.units.some((u) => u.isPartner)).toBe(true);

    sim.timeLeft = 30.1;
    const stepRes = stepLaneBattle(sim, 0.3);
    expect(stepRes.state.doubleElixir).toBe(true);

    const beforeLeft = stepRes.state.enemyTowers.left.hp;
    const ultRes = deployUltimateStrike(stepRes.state, 3);
    expect(ultRes.state.enemyTowers.left.hp).toBeLessThan(beforeLeft);
  });
});
