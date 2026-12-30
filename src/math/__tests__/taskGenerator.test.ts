import { describe, expect, it } from 'vitest';
import { ALL_CARD_IDS } from '../../data/cards';
import { generateTaskForCard } from '../taskGenerator';

describe('VECTORIA deterministic math task generator', () => {
  it('generates valid 4-option tasks with exactly 1 correct answer for every card', () => {
    let seed = 42;
    const seededRng = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    for (const cardId of ALL_CARD_IDS) {
      const task = generateTaskForCard(cardId, false, seededRng);
      expect(task.options).toHaveLength(4);
      const correctCount = task.options.filter((o) => o.isCorrect).length;
      expect(correctCount).toBe(1);
      expect(task.formulaLatex.length).toBeGreaterThan(3);
      expect(task.explanationText.length).toBeGreaterThan(5);
      // All 4 options must be distinct
      const uniqueLatex = new Set(task.options.map((o) => o.latex));
      expect(uniqueLatex.size).toBe(4);
    }
  });
});
