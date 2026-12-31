import { describe, expect, it } from 'vitest';
import {
  generateAntiRepeatExamTask,
  resetExamHistory,
} from '../examGenerator';
import { createSeededRng } from '../taskGenerator';

describe('Parameterized Anti-Repeat Exam Generator', () => {
  it('generates 25 consecutive distinct university exam tasks without back-to-back template repeats', () => {
    resetExamHistory();
    const rng = createSeededRng('KLAUSUR_2026');
    const seenSignatures = new Set<string>();
    let prevTemplate = '';

    for (let i = 0; i < 25; i += 1) {
      const task = generateAntiRepeatExamTask('mixed', undefined, rng, i % 2 === 0 ? 'klausur' : 'normal');
      expect(seenSignatures.has(task.signature)).toBe(false);
      seenSignatures.add(task.signature);
      expect(task.templateId).not.toBe(prevTemplate);
      prevTemplate = task.templateId;

      expect(task.options).toHaveLength(4);
      expect(task.options.filter((o) => o.isCorrect)).toHaveLength(1);
      expect(task.solutionSteps.length).toBeGreaterThanOrEqual(2);
    }
  });
});
