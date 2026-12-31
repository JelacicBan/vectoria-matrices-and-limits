import { describe, expect, it } from 'vitest';
import { createSeededRng } from '../../math/taskGenerator';
import { generateBossMathTask } from '../../math/bossMath';
import { determinant3x3 } from '../../math/linalg';
import {
  chooseRelicAndAdvance,
  createBossRun,
  resolveBossTurn,
  selectStance,
} from '../bossEngine';

describe('VECTORIA v8.0 Dark-Medieval Boss-Rush Engine', () => {
  it('computes 3x3 determinants accurately and generates all 3 hard exam tiers with solutionSteps', () => {
    expect(
      determinant3x3([
        [1, 2, 0],
        [2, 5, 1],
        [0, 1, 1],
      ]),
    ).toBe(0);

    const rng = createSeededRng('GRIMOIRE_TEST');
    for (const tier of [1, 2, 3] as const) {
      const task = generateBossMathTask(tier, 'mixed', undefined, rng);
      expect(task.tier).toBe(tier);
      expect(task.options).toHaveLength(4);
      expect(task.options.filter((o) => o.isCorrect)).toHaveLength(1);
      expect(task.diagnosticTag.length).toBeGreaterThan(2);
      expect(task.solutionSteps.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('rewards Executioner Crit with 55+ DMG, Boss Stun, and rising combo multiplier', () => {
    const rng = createSeededRng('CRIT_RUN');
    let run = createBossRun();
    run = selectStance(run, 'executioner');
    const task = generateBossMathTask(3, 'linalg', undefined, rng);
    run = resolveBossTurn(run, task, true, rng);

    expect(run.lastOutcome?.bossStunned).toBe(true);
    expect(run.lastOutcome?.damageDealt).toBe(55);
    expect(run.playerHp).toBe(80); // Boss stunned -> zero damage taken!
    expect(run.bossHp).toBe(110 - 55);
    expect(run.comboMultiplier).toBe(1.5);
  });

  it('punishes failed stance with full boss intent damage and resets combo', () => {
    const rng = createSeededRng('FAIL_RUN');
    let run = createBossRun();
    // Build combo first with shield_bash
    run = selectStance(run, 'shield_bash');
    const t1 = generateBossMathTask(1, 'linalg', undefined, rng);
    run = resolveBossTurn(run, t1, true, rng);
    expect(run.comboMultiplier).toBe(1.5);

    // Advance to attack intent (index 2 is 20 DMG heavy attack, index 1 is fortify)
    run = { ...run, bossIntentIndex: 2, playerShield: 0 };
    const hpBefore = run.playerHp;
    run = selectStance(run, 'executioner');
    const t3 = generateBossMathTask(3, 'linalg', undefined, rng);
    run = resolveBossTurn(run, t3, false, rng);

    expect(run.comboMultiplier).toBe(1.0);
    expect(run.playerHp).toBe(hpBefore - 20);
    expect(run.attemptLog.at(-1)?.solved).toBe(false);
  });

  it('transitions to relic_select on boss defeat and advances to Boss 2 with Relic active', () => {
    const rng = createSeededRng('RELIC_RUN');
    let run = createBossRun();
    run = { ...run, bossHp: 20 };
    run = selectStance(run, 'sword_strike');
    const t2 = generateBossMathTask(2, 'linalg', undefined, rng);
    run = resolveBossTurn(run, t2, true, rng);

    expect(run.phase).toBe('relic_select');
    expect(run.relicChoices).toHaveLength(3);

    run = chooseRelicAndAdvance(run, 'kettenbrecher');
    expect(run.phase).toBe('choose_stance');
    expect(run.bossIndex).toBe(1);
    expect(run.comboMultiplier).toBe(1.5);
    expect(run.relics).toContain('kettenbrecher');
  });
});
