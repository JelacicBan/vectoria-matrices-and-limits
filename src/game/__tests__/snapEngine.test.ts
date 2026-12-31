import { describe, expect, it } from 'vitest';
import { generateTieredExamTask } from '../../math/taskGenerator';
import { STARTER_DECK_IDS, STARTER_UNLOCKED_IDS, buildSmartRandomDeck } from '../snapCards';
import {
  applyOverdriveToLane,
  applyRemoteEnemyAction,
  createLaneMatch,
  playPlayerCardOnLane,
  resolveCombatRound,
  resolveMathChallenge,
  selectMathTier,
} from '../snapEngine';

describe('VECTORIA 3-Lane PvZ/Inscryption Engine', () => {
  it('generates concept and exam tasks with diagnosticTag and KaTeX solutionSteps', () => {
    const concept = generateTieredExamTask('concept', null, () => 0.1);
    expect(concept.tier).toBe('concept');
    expect(concept.diagnosticTag).toBeTruthy();
    expect(concept.solutionSteps && concept.solutionSteps.length).toBeGreaterThanOrEqual(2);

    const exam = generateTieredExamTask('exam', null, () => 0.1);
    expect(exam.tier).toBe('exam');
    expect(exam.diagnosticTag).toBeTruthy();
    expect(exam.solutionSteps && exam.solutionSteps.length).toBeGreaterThanOrEqual(2);
  });

  it('grants +2 energy for concept, +4 energy + 1 overdrive for exam, and +1 base energy on wrong answer', () => {
    let state = createLaneMatch(STARTER_DECK_IDS, () => 0.2);
    expect(state.playerTowerHp).toBe(20);
    expect(state.enemyTowerHp).toBe(20);
    expect(state.phase).toBe('choose_tier');

    // Exam solved -> +4 Energy + 1 Overdrive
    state = selectMathTier(state, 'exam');
    const examTask = generateTieredExamTask('exam', null, () => 0.2);
    state = resolveMathChallenge(state, examTask, true);
    expect(state.phase).toBe('play');
    expect(state.energy).toBe(4);
    expect(state.overdriveTokens).toBe(1);
    expect(state.mathLog).toHaveLength(1);

    // Wrong answer still grants +1 base energy so match never stalls
    let wrongState = createLaneMatch(STARTER_DECK_IDS, () => 0.2);
    wrongState = selectMathTier(wrongState, 'concept');
    const conceptTask = generateTieredExamTask('concept', null, () => 0.2);
    wrongState = resolveMathChallenge(wrongState, conceptTask, false);
    expect(wrongState.energy).toBe(1);
    expect(wrongState.overdriveTokens).toBe(0);
    expect(wrongState.mathLog[0].solved).toBe(false);
  });

  it('resolves Erstschlag, Schild, Overdrive, Durchbruch, and direct 20-HP tower damage left-to-right', () => {
    let state = createLaneMatch(STARTER_DECK_IDS, () => 0.1);
    state = selectMathTier(state, 'exam');
    state = resolveMathChallenge(state, generateTieredExamTask('exam', null, () => 0.1), true);

    // Put Matrix-Klinge (1 cost, 2/2 Erstschlag) in hand and play on Lane 0, then Overdrive (+2 ATK, Schild, Durchbruch -> 4/2!)
    state.playerHand = ['matrix_blade', 'tangent_lance', 'kernel_shield', 'det_hammer'];
    state = playPlayerCardOnLane(state, 0, 0, 1);
    state = applyOverdriveToLane(state, 0);
    expect(state.lanes[0].playerUnit?.atk).toBe(4);
    expect(state.lanes[0].playerUnit?.hasShield).toBe(true);
    expect(state.lanes[0].playerUnit?.keywords).toContain('Durchbruch');

    // Enemy places a 3/1 Limes on Lane 0 -> Erstschlag 4 dmg kills 1 HP with 3 excess Durchbruch to Enemy Tower!
    state = applyRemoteEnemyAction(state, 'limit_comet', 0, 1, false);
    state = resolveCombatRound(state, { isLivePvp: true, rng: () => 0.1 });

    expect(state.lanes[0].enemyUnit).toBeNull();
    expect(state.lanes[0].playerUnit).not.toBeNull(); // Survived untouched due to Erstschlag!
    expect(state.enemyTowerHp).toBe(17); // 20 - 3 excess Durchbruch!
  });

  it('builds a balanced 8-card random deck with units and spells', () => {
    const deck = buildSmartRandomDeck(STARTER_UNLOCKED_IDS);
    expect(deck).toHaveLength(8);
    expect(new Set(deck).size).toBe(8);
  });
});
