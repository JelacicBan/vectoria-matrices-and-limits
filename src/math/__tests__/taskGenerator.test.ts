import { describe, expect, it } from 'vitest';
import { ALL_CARD_IDS } from '../../data/cards';
import { createSeededRng, generateTaskForCard } from '../taskGenerator';

describe('VECTORIA v2.0 deterministic math task generator', () => {
  it('generates valid tasks with exactly 1 correct answer for every card including Blitz-Konter & Legendaries', () => {
    const seededRng = createSeededRng('TEST-SEED-42');
    const allIds = [
      ...ALL_CARD_IDS,
      'euler_phoenix',
      'gauss_cannon',
      'taylor_dragon',
      'lhopital_bolt',
      'cauchy_wall',
      'eigen_clone',
    ];

    for (const cardId of allIds) {
      const task = generateTaskForCard(cardId, true, seededRng);
      const expectedOptions = task.isTrueFalse ? 2 : 4;
      expect(task.options).toHaveLength(expectedOptions);
      const correctCount = task.options.filter((o) => o.isCorrect).length;
      expect(correctCount).toBe(1);
      expect(task.formulaLatex.length).toBeGreaterThan(3);
      expect(task.explanationText.length).toBeGreaterThan(5);
      const uniqueLatex = new Set(task.options.map((o) => o.latex));
      expect(uniqueLatex.size).toBe(expectedOptions);
    }
  });

  it('produces identical task sequences for friends sharing the same Seed-Code', () => {
    const rngA = createSeededRng('KLAUSUR-99');
    const rngB = createSeededRng('KLAUSUR-99');
    const taskA = generateTaskForCard('determinant_burst', true, rngA);
    const taskB = generateTaskForCard('determinant_burst', true, rngB);
    expect(taskA.formulaLatex).toBe(taskB.formulaLatex);
    expect(taskA.options.map((o) => o.latex)).toEqual(taskB.options.map((o) => o.latex));
  });
});
