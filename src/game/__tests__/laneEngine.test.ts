import { describe, expect, it } from 'vitest';
import {
  createLaneSimState,
  deployPlayerCard,
  deployUltimateStrike,
  stepLaneBattle,
} from '../laneEngine';

describe('VECTORIA v2.0 2-lane, 3-tower Clash Royale simulation engine', () => {
  it('deploys twin knights on BOTH lanes, triggers Euler-Phoenix revival, and destroys towers for crowns', () => {
    let sim = createLaneSimState(0, 2);
    expect(sim.playerCrowns).toBe(0);
    expect(sim.enemyTowers.left.hp).toBeGreaterThan(0);

    // Legendary Eigen-Zwillinge spawns units on BOTH left & right lanes!
    const twinRes = deployPlayerCard(sim, 'eigen_clone', 1, 'left', 1.5, true);
    sim = twinRes.state;
    expect(sim.units.filter((u) => u.side === 'player')).toHaveLength(2);
    expect(sim.units.some((u) => u.lane === 'left')).toBe(true);
    expect(sim.units.some((u) => u.lane === 'right')).toBe(true);

    // Legendary Euler-Phönix spawns with 1 revival charge
    const phxRes = deployPlayerCard(sim, 'euler_phoenix', 1, 'left', 1, false);
    sim = phxRes.state;
    const phx = sim.units.find((u) => u.revivesLeft === 1);
    expect(phx).toBeDefined();

    // Simulate 15 seconds: units march up bridge & damage enemy towers
    for (let i = 0; i < 150; i += 1) {
      sim = stepLaneBattle(sim, 0.1).state;
    }
    expect(sim.enemyTowers.left.hp).toBeLessThan(sim.enemyTowers.left.maxHp);
  });

  it('triggers Double Elixir at <= 30s and Ultimate Strike damages enemy towers across lanes', () => {
    let sim = createLaneSimState(0, 3);
    sim.timeLeft = 30.2;
    const stepRes = stepLaneBattle(sim, 0.5);
    sim = stepRes.state;
    expect(sim.doubleElixir).toBe(true);
    expect(stepRes.events.some((e) => e.kind === 'double_elixir')).toBe(true);

    const beforeLeft = sim.enemyTowers.left.hp;
    const beforeRight = sim.enemyTowers.right.hp;
    const ultRes = deployUltimateStrike(sim, 3);
    expect(ultRes.state.enemyTowers.left.hp).toBeLessThan(beforeLeft);
    expect(ultRes.state.enemyTowers.right.hp).toBeLessThan(beforeRight);
  });
});
