import { determinant, matVec, trace, type Mat2, type Vec2 } from './linalg';

export type TaskTopic =
  | 'determinanten'
  | 'matrizen'
  | 'vektorraeume'
  | 'eigenwerte'
  | 'ableitungen'
  | 'extrema'
  | 'folgen'
  | 'reihen'
  | 'stetigkeit';

export interface MathTaskOption {
  id: string;
  latex: string;
  isCorrect: boolean;
}

export type TaskTier = 'concept' | 'exam';

export interface MathTask {
  id: string;
  topic: TaskTopic;
  topicBadge: string;
  discipline: 'linalg' | 'analysis';
  tier?: TaskTier;
  diagnosticTag?: string;
  prompt: string;
  formulaLatex: string;
  options: MathTaskOption[];
  explanationLatex: string;
  explanationText: string;
  solutionSteps?: string[];
  /** Seconds for golden Speed-Crit bonus */
  bonusSeconds: number;
  /** True for ultra-fast 2-button Wahr/Falsch Blitz-Konter tasks */
  isTrueFalse?: boolean;
  /** True for elevated Klausur-Profi difficulty tasks (+25% bonus gold) */
  isKlausurPro?: boolean;
}

/**
 * Deterministic string-seeded PRNG (Mulberry32) so two friends using the same
 * Seed-Code (e.g. "KLAUSUR-42") receive the EXACT same math tasks in order!
 */
export function createSeededRng(seedStr: string): () => number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i += 1) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let state = h >>> 0 || 1337;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(min: number, max: number, rng: () => number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function pick<T>(arr: readonly T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length)];
}

function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildNumericOptions(
  correct: number,
  candidates: number[],
  rng: () => number,
): MathTaskOption[] {
  const seen = new Set<number>([correct]);
  const distractors: number[] = [];
  for (const c of candidates) {
    if (!seen.has(c) && Number.isFinite(c)) {
      seen.add(c);
      distractors.push(c);
    }
    if (distractors.length === 3) break;
  }
  let offset = 1;
  while (distractors.length < 3) {
    const fallback = correct + (offset % 2 === 0 ? offset : -offset);
    if (!seen.has(fallback)) {
      seen.add(fallback);
      distractors.push(fallback);
    }
    offset += 1;
  }

  const raw: MathTaskOption[] = [
    { id: 'opt_c', latex: `${correct}`, isCorrect: true },
    ...distractors.map((d, idx) => ({
      id: `opt_${idx}`,
      latex: `${d}`,
      isCorrect: false,
    })),
  ];
  return shuffleWithRng(raw, rng);
}

function buildTextOptions(
  correctLatex: string,
  wrongLatex: string[],
  rng: () => number,
): MathTaskOption[] {
  const raw: MathTaskOption[] = [
    { id: 'opt_c', latex: correctLatex, isCorrect: true },
    ...wrongLatex.slice(0, 3).map((l, idx) => ({
      id: `opt_${idx}`,
      latex: l,
      isCorrect: false,
    })),
  ];
  return shuffleWithRng(raw, rng);
}

// ── WAHR / FALSCH BLITZ-KONTER (2-Sekunden-Schildkarten!) ───────────────────

interface TrueFalseItem {
  id: string;
  topic: TaskTopic;
  discipline: 'linalg' | 'analysis';
  statement: string;
  formulaLatex: string;
  isTrue: boolean;
  explanation: string;
}

const TRUE_FALSE_BANK: TrueFalseItem[] = [
  {
    id: 'tf_diff_cont',
    topic: 'stetigkeit',
    discipline: 'analysis',
    statement: 'Jede differenzierbare Funktion ist automatisch stetig.',
    formulaLatex: 'f \\text{ diffbar} \\implies f \\text{ stetig}',
    isTrue: true,
    explanation: 'Stimmt! Differenzierbarkeit ist stärker als Stetigkeit (Umkehrung gilt nicht, z. B. |x|).',
  },
  {
    id: 'tf_cont_diff',
    topic: 'stetigkeit',
    discipline: 'analysis',
    statement: 'Jede stetige Funktion ist überall differenzierbar.',
    formulaLatex: 'f \\text{ stetig} \\implies f \\text{ diffbar}',
    isTrue: false,
    explanation: 'Falsch! Gegenbeispiel: f(x) = |x| ist bei x = 0 stetig, aber hat einen Knick.',
  },
  {
    id: 'tf_det_zero_inv',
    topic: 'determinanten',
    discipline: 'linalg',
    statement: 'Wenn det(A) = 0 ist, dann ist A invertierbar.',
    formulaLatex: '\\det(A) = 0 \\implies \\exists\\, A^{-1}',
    isTrue: false,
    explanation: 'Falsch! Eine Matrix ist genau dann invertierbar, wenn det(A) ≠ 0 gilt.',
  },
  {
    id: 'tf_harmonic_conv',
    topic: 'reihen',
    discipline: 'analysis',
    statement: 'Die harmonische Reihe konvergiert gegen einen endlichen Wert.',
    formulaLatex: '\\sum_{n=1}^{\\infty} \\frac{1}{n} < \\infty',
    isTrue: false,
    explanation: 'Falsch! Die harmonische Reihe divergiert gegen +∞ (obwohl 1/n → 0).',
  },
  {
    id: 'tf_mat_commute',
    topic: 'matrizen',
    discipline: 'linalg',
    statement: 'Für alle 2×2-Matrizen gilt immer A · B = B · A.',
    formulaLatex: 'A \\cdot B = B \\cdot A \\;\\forall A,B',
    isTrue: false,
    explanation: 'Falsch! Matrixmultiplikation ist im Allgemeinen NICHT kommutativ.',
  },
  {
    id: 'tf_det_prod',
    topic: 'determinanten',
    discipline: 'linalg',
    statement: 'Die Determinante eines Produkts ist das Produkt der Determinanten.',
    formulaLatex: '\\det(A \\cdot B) = \\det(A) \\cdot \\det(B)',
    isTrue: true,
    explanation: 'Richtig! Der Determinanten-Multiplikationssatz gilt für alle n×n-Matrizen.',
  },
  {
    id: 'tf_det_transpose',
    topic: 'matrizen',
    discipline: 'linalg',
    statement: 'Transponieren ändert die Determinante einer Matrix nicht.',
    formulaLatex: '\\det(A^T) = \\det(A)',
    isTrue: true,
    explanation: 'Richtig! A und Aᵀ haben immer exakt dieselbe Determinante.',
  },
  {
    id: 'tf_nullfolge_reihe',
    topic: 'reihen',
    discipline: 'analysis',
    statement: 'Wenn aₙ → 0 gilt, konvergiert die Reihe Σ aₙ immer.',
    formulaLatex: 'a_n \\to 0 \\implies \\sum a_n \\text{ konvergiert}',
    isTrue: false,
    explanation: 'Falsch! aₙ → 0 ist nur notwendig, nicht hinreichend (Gegenbeispiel: 1/n).',
  },
  {
    id: 'tf_ortho_dot',
    topic: 'vektorraeume',
    discipline: 'linalg',
    statement: 'Zwei Vektoren sind genau dann orthogonal, wenn ihr Skalarprodukt 0 ist.',
    formulaLatex: 'u \\perp v \\iff \\langle u, v \\rangle = 0',
    isTrue: true,
    explanation: 'Richtig! 90°-Winkel entspricht cos(90°) = 0, also ⟨u, v⟩ = 0.',
  },
  {
    id: 'tf_monotone_bound',
    topic: 'folgen',
    discipline: 'analysis',
    statement: 'Jede monoton wachsende und nach oben beschränkte Folge konvergiert.',
    formulaLatex: 'a_n \\uparrow \\;\\land\\; a_n \\le M \\implies \\exists \\lim a_n',
    isTrue: true,
    explanation: 'Richtig! Das ist das Monotoniekriterium aus Analysis 1.',
  },
];

export function genTrueFalseTask(
  discipline: 'linalg' | 'analysis' | 'any',
  rng: () => number,
): MathTask {
  const pool =
    discipline === 'any'
      ? TRUE_FALSE_BANK
      : TRUE_FALSE_BANK.filter((item) => item.discipline === discipline);
  const item = pick(pool.length > 0 ? pool : TRUE_FALSE_BANK, rng);

  return {
    id: item.id,
    topic: item.topic,
    topicBadge: '⚡ Blitz-Check',
    discipline: item.discipline,
    prompt: item.statement,
    formulaLatex: item.formulaLatex,
    options: [
      { id: 'tf_true', latex: '\\text{WAHR ✓}', isCorrect: item.isTrue },
      { id: 'tf_false', latex: '\\text{FALSCH ✕}', isCorrect: !item.isTrue },
    ],
    explanationLatex: item.formulaLatex,
    explanationText: item.explanation,
    bonusSeconds: 5,
    isTrueFalse: true,
  };
}

// ── STANDARD & KLAUSUR-PROFI GENERATORS ─────────────────────────────────────

function genDeterminantTask(rng: () => number, hard: boolean): MathTask {
  // Klausur-Profi: 3×3 upper-triangular determinant!
  if (hard && rng() < 0.45) {
    const d1 = randInt(1, 4, rng);
    const d2 = randInt(-3, 4, rng) || 2;
    const d3 = randInt(1, 3, rng);
    const u1 = randInt(1, 5, rng);
    const u2 = randInt(-2, 4, rng);
    const u3 = randInt(1, 4, rng);
    const det = d1 * d2 * d3;
    return {
      id: `det3_${d1}_${d2}_${d3}`,
      topic: 'determinanten',
      topicBadge: '3×3 Det (Pro)',
      discipline: 'linalg',
      prompt: 'Berechne die 3×3-Determinante!',
      formulaLatex: `\\det\\begin{pmatrix}${d1} & ${u1} & ${u2}\\\\ 0 & ${d2} & ${u3}\\\\ 0 & 0 & ${d3}\\end{pmatrix} = \\;?`,
      options: buildNumericOptions(det, [d1 + d2 + d3, d1 * d2, -det, det + u1], rng),
      explanationLatex: `\\det(A) = ${d1}\\cdot(${d2})\\cdot${d3} = ${det}`,
      explanationText: `Dreiecksmatrix → einfach Hauptdiagonale multiplizieren: ${d1}·${d2}·${d3} = ${det}!`,
      bonusSeconds: 7,
      isKlausurPro: true,
    };
  }

  const min = hard ? -4 : 1;
  const max = hard ? 5 : 4;
  const a = randInt(min, max, rng) || 2;
  const b = randInt(1, max, rng);
  const c = randInt(1, max, rng);
  const d = randInt(min, max, rng) || 3;
  const M: Mat2 = [
    [a, b],
    [c, d],
  ];
  const det = Math.round(determinant(M));

  return {
    id: `det_${a}_${b}_${c}_${d}`,
    topic: 'determinanten',
    topicBadge: 'Determinante',
    discipline: 'linalg',
    prompt: 'Berechne die Determinante!',
    formulaLatex: `\\det\\begin{pmatrix}${a} & ${b}\\\\ ${c} & ${d}\\end{pmatrix} = \\;?`,
    options: buildNumericOptions(det, [a * d + b * c, a * b - c * d, det + 2, det - 2, -det], rng),
    explanationLatex: `\\det(A) = (${a})\\cdot(${d}) - (${b})\\cdot(${c}) = ${det}`,
    explanationText: `Hauptdiagonale minus Nebendiagonale: ${a}·${d} − ${b}·${c} = ${det}.`,
    bonusSeconds: 7,
  };
}

function genMatrixTask(rng: () => number, hard: boolean): MathTask {
  const mode = rng() < 0.55 ? 'matvec' : 'trace';
  if (mode === 'trace') {
    const a = randInt(hard ? -4 : 1, 6, rng);
    const b = randInt(1, 5, rng);
    const c = randInt(1, 5, rng);
    const d = randInt(hard ? -3 : 1, 6, rng);
    const M: Mat2 = [
      [a, b],
      [c, d],
    ];
    const tr = Math.round(trace(M));
    return {
      id: `tr_${a}_${d}`,
      topic: 'matrizen',
      topicBadge: 'Spur tr(A)',
      discipline: 'linalg',
      prompt: 'Was ist die Spur (Summe der Diagonale)?',
      formulaLatex: `\\mathrm{tr}\\begin{pmatrix}${a} & ${b}\\\\ ${c} & ${d}\\end{pmatrix} = \\;?`,
      options: buildNumericOptions(tr, [b + c, a * d - b * c, a + b + c + d, tr + 2], rng),
      explanationLatex: `\\mathrm{tr}(A) = ${a} + ${d} = ${tr}`,
      explanationText: `Die Spur addiert nur die Hauptdiagonale: ${a} + ${d} = ${tr}.`,
      bonusSeconds: 6,
    };
  }

  const a = randInt(1, 3, rng);
  const b = randInt(0, 3, rng);
  const c = randInt(0, 2, rng);
  const d = randInt(1, 3, rng);
  const vx = randInt(1, 3, rng);
  const vy = randInt(1, 2, rng);
  const M: Mat2 = [
    [a, b],
    [c, d],
  ];
  const v: Vec2 = [vx, vy];
  const [rx, ry] = matVec(M, v);

  const fmtVec = (x: number, y: number) => `\\binom{${x}}{${y}}`;
  const wrongs = [
    fmtVec(rx + 1, ry),
    fmtVec(rx, ry + 2),
    fmtVec(a * vx + c * vy, b * vx + d * vy),
    fmtVec(rx - 1, ry + 1),
  ].filter((w) => w !== fmtVec(rx, ry));

  return {
    id: `mv_${a}_${b}_${c}_${d}_${vx}_${vy}`,
    topic: 'matrizen',
    topicBadge: 'Matrix × Vektor',
    discipline: 'linalg',
    prompt: 'Berechne Matrix mal Vektor!',
    formulaLatex: `\\begin{pmatrix}${a} & ${b}\\\\ ${c} & ${d}\\end{pmatrix}\\begin{pmatrix}${vx}\\\\ ${vy}\\end{pmatrix} = \\;?`,
    options: buildTextOptions(fmtVec(rx, ry), wrongs, rng),
    explanationLatex: `\\binom{${a}\\cdot${vx}+${b}\\cdot${vy}}{${c}\\cdot${vx}+${d}\\cdot${vy}} = \\binom{${rx}}{${ry}}`,
    explanationText: `Zeile mal Spalte ergibt (${rx}, ${ry}).`,
    bonusSeconds: 8,
  };
}

function genVectorTask(rng: () => number, hard: boolean): MathTask {
  // Klausur-Profi: Dimensionssatz dim ker(A) = n - rg(A)
  if (hard && rng() < 0.45) {
    const n = pick([3, 4, 5], rng);
    const rg = randInt(1, n - 1, rng);
    const dimKer = n - rg;
    return {
      id: `ker_${n}_${rg}`,
      topic: 'vektorraeume',
      topicBadge: 'Dimensionssatz (Pro)',
      discipline: 'linalg',
      prompt: `A ist eine ${n}×${n}-Matrix mit rg(A) = ${rg}. Was ist dim ker(A)?`,
      formulaLatex: `\\dim\\ker(A) + \\mathrm{rg}(A) = ${n}`,
      options: buildNumericOptions(dimKer, [rg, n, dimKer + 1, 0], rng),
      explanationLatex: `\\dim\\ker(A) = ${n} - ${rg} = ${dimKer}`,
      explanationText: `Dimensionssatz: Spaltenzahl ${n} minus Rang ${rg} = ${dimKer}!`,
      bonusSeconds: 7,
      isKlausurPro: true,
    };
  }

  const mode = rng() < 0.65 ? 'dot' : 'rank';
  if (mode === 'dot') {
    const u1 = randInt(hard ? -3 : 1, 4, rng);
    const u2 = randInt(1, 4, rng);
    const v1 = randInt(1, 4, rng);
    const v2 = randInt(hard ? -3 : -2, 3, rng);
    const dot = u1 * v1 + u2 * v2;
    return {
      id: `dot_${u1}_${u2}_${v1}_${v2}`,
      topic: 'vektorraeume',
      topicBadge: 'Skalarprodukt',
      discipline: 'linalg',
      prompt: 'Berechne das Skalarprodukt ⟨u, v⟩!',
      formulaLatex: `\\begin{pmatrix}${u1}\\\\ ${u2}\\end{pmatrix} \\cdot \\begin{pmatrix}${v1}\\\\ ${v2}\\end{pmatrix} = \\;?`,
      options: buildNumericOptions(dot, [u1 * v2 + u2 * v1, u1 * v1 - u2 * v2, dot + 2, 0], rng),
      explanationLatex: `${u1}\\cdot(${v1}) + ${u2}\\cdot(${v2}) = ${dot}`,
      explanationText: `Komponentenweise multiplizieren und addieren: Ergebnis ist ${dot}.`,
      bonusSeconds: 7,
    };
  }

  const k = randInt(2, 4, rng);
  const a = randInt(1, 3, rng);
  const b = randInt(1, 3, rng);
  return {
    id: `rk_${a}_${b}_${k}`,
    topic: 'vektorraeume',
    topicBadge: 'Rang & Kern',
    discipline: 'linalg',
    prompt: 'Welchen Rang hat diese Matrix?',
    formulaLatex: `A = \\begin{pmatrix}${a} & ${b}\\\\ ${a * k} & ${b * k}\\end{pmatrix},\\quad \\mathrm{rg}(A) = \\;?`,
    options: buildNumericOptions(1, [2, 0, 3], rng),
    explanationLatex: `\\text{Zeile 2} = ${k}\\cdot\\text{Zeile 1} \\implies \\mathrm{rg}(A) = 1`,
    explanationText: `Zeile 2 ist das ${k}-fache von Zeile 1 (linear abhängig) → Rang 1!`,
    bonusSeconds: 7,
  };
}

function genEigenTask(rng: () => number, hard: boolean): MathTask {
  const l1 = randInt(hard ? -3 : 2, 6, rng);
  const l2 = randInt(1, 5, rng);
  const off = randInt(1, 4, rng);
  const targetLargest = l1 !== l2;
  const ans = targetLargest ? Math.max(l1, l2) : l1;
  return {
    id: `eig_${l1}_${l2}_${off}`,
    topic: 'eigenwerte',
    topicBadge: 'Eigenwerte',
    discipline: 'linalg',
    prompt: targetLargest ? 'Was ist der GRÖSSTE Eigenwert λ?' : 'Was ist der Eigenwert λ?',
    formulaLatex: `A = \\begin{pmatrix}${l1} & ${off}\\\\ 0 & ${l2}\\end{pmatrix}`,
    options: buildNumericOptions(ans, [l1 + l2, l1 * l2, off, Math.min(l1, l2) - 1], rng),
    explanationLatex: `\\text{Dreiecksmatrix} \\implies \\lambda \\in \\{${l1},\\, ${l2}\\}`,
    explanationText: `Bei Dreiecksmatrizen stehen die Eigenwerte direkt auf der Diagonale: ${l1} und ${l2}!`,
    bonusSeconds: 7,
  };
}

function genDerivativeTask(rng: () => number, hard: boolean): MathTask {
  // Klausur-Profi: Kettenregel e^(k*x) or Taylor polynomial coefficient!
  if (hard && rng() < 0.48) {
    const k = randInt(2, 5, rng);
    const a = randInt(1, 3, rng);
    const ans = a * k;
    return {
      id: `chain_exp_${a}_${k}`,
      topic: 'ableitungen',
      topicBadge: 'Kettenregel (Pro)',
      discipline: 'analysis',
      prompt: "Berechne f'(0) mit der Kettenregel!",
      formulaLatex: `f(x) = ${a === 1 ? '' : a}e^{${k}x} \\implies f'(0) = \\;?`,
      options: buildNumericOptions(ans, [a, k, a + k, ans * k], rng),
      explanationLatex: `f'(x) = ${ans}e^{${k}x} \\implies f'(0) = ${ans}`,
      explanationText: `Innere Ableitung ${k} vorziehen, e⁰ = 1 → f'(0) = ${ans}!`,
      bonusSeconds: 7,
      isKlausurPro: true,
    };
  }

  const a = randInt(1, hard ? 4 : 3, rng);
  const b = randInt(1, 5, rng);
  const x0 = randInt(1, 3, rng);
  const slope = 2 * a * x0 + b;
  const fVal = a * x0 * x0 + b * x0;

  return {
    id: `der_${a}_${b}_${x0}`,
    topic: 'ableitungen',
    topicBadge: "Ableitung f'(x)",
    discipline: 'analysis',
    prompt: `Berechne die Ableitung f'(${x0})!`,
    formulaLatex: `f(x) = ${a === 1 ? '' : a}x^2 + ${b}x \\implies f'(${x0}) = \\;?`,
    options: buildNumericOptions(slope, [fVal, a * x0 + b, 2 * a * x0, slope + 2], rng),
    explanationLatex: `f'(x) = ${2 * a}x + ${b} \\implies f'(${x0}) = ${slope}`,
    explanationText: `Potenzregel: f'(x) = ${2 * a}x + ${b}. Für x = ${x0} ergibt das ${slope}.`,
    bonusSeconds: 8,
  };
}

function genExtremaTask(rng: () => number, hard: boolean): MathTask {
  const h = randInt(hard ? -4 : 1, 5, rng) || 2;
  const c = randInt(1, 7, rng);
  const twoH = -2 * h;
  const signTerm = twoH >= 0 ? `+ ${twoH}x` : `- ${Math.abs(twoH)}x`;

  return {
    id: `ext_${h}_${c}`,
    topic: 'extrema',
    topicBadge: 'Extremstelle',
    discipline: 'analysis',
    prompt: "Wo liegt das Minimum (f'(x) = 0)?",
    formulaLatex: `f(x) = x^2 ${signTerm} + ${c} \\implies x^* = \\;?`,
    options: buildNumericOptions(h, [-h, 2 * h, c, 0], rng),
    explanationLatex: `f'(x) = 2x ${twoH >= 0 ? '+' : '-'} ${Math.abs(twoH)} = 0 \\implies x^* = ${h}`,
    explanationText: `Ableiten und gleich 0 setzen liefert x* = ${h}.`,
    bonusSeconds: 8,
  };
}

function genLimitTask(rng: () => number, hard: boolean): MathTask {
  // Klausur-Profi: Satz von L'Hôpital (sin(kx)/x or (e^(kx)-1)/x at x->0)!
  if (hard && rng() < 0.5) {
    const k = randInt(2, 7, rng);
    const useSin = rng() < 0.5;
    return {
      id: `lhop_${useSin ? 'sin' : 'exp'}_${k}`,
      topic: 'folgen',
      topicBadge: "L'Hôpital (Pro)",
      discipline: 'analysis',
      prompt: "Löse den 0/0-Grenzwert mit L'Hôpital!",
      formulaLatex: useSin
        ? `\\lim_{x\\to 0} \\frac{\\sin(${k}x)}{x} = \\;?`
        : `\\lim_{x\\to 0} \\frac{e^{${k}x} - 1}{x} = \\;?`,
      options: buildNumericOptions(k, [1, 0, k * 2, k - 1], rng),
      explanationLatex: useSin
        ? `\\lim_{x\\to 0} \\frac{${k}\\cos(${k}x)}{1} = ${k}`
        : `\\lim_{x\\to 0} \\frac{${k}e^{${k}x}}{1} = ${k}`,
      explanationText: `Zähler und Nenner getrennt ableiten (L'Hôpital) ergibt genau ${k}!`,
      bonusSeconds: 7,
      isKlausurPro: true,
    };
  }

  const c = randInt(1, 3, rng);
  const ratio = randInt(hard ? 2 : 1, 5, rng);
  const a = c * ratio;
  const b = randInt(1, 7, rng);
  const d = randInt(1, 5, rng);

  return {
    id: `lim_${a}_${b}_${c}_${d}`,
    topic: 'folgen',
    topicBadge: 'Grenzwert',
    discipline: 'analysis',
    prompt: 'Berechne den Grenzwert für n → ∞!',
    formulaLatex: `\\lim_{n\\to\\infty} \\frac{${a}n + ${b}}{${c === 1 ? '' : c}n + ${d}} = \\;?`,
    options: buildNumericOptions(ratio, [a, b, 0, ratio + 1], rng),
    explanationLatex: `\\frac{${a}n + ${b}}{${c === 1 ? '' : c}n + ${d}} \\to \\frac{${a}}{${c}} = ${ratio}`,
    explanationText: `Höchste Potenz n kürzen: Leitkoeffizienten ${a}/${c} = ${ratio}!`,
    bonusSeconds: 7,
  };
}

function genSeriesTask(rng: () => number, hard: boolean): MathTask {
  if (hard && rng() < 0.4) {
    // Taylor / Euler identity check!
    return {
      id: 'euler_id',
      topic: 'reihen',
      topicBadge: 'Euler-Identität (Pro)',
      discipline: 'analysis',
      prompt: 'Welchen Wert hat die berühmte Euler-Formel?',
      formulaLatex: `e^{i\\pi} + 1 = \\;?`,
      options: buildNumericOptions(0, [1, -1, 2], rng),
      explanationLatex: `e^{i\\pi} = \\cos(\\pi) + i\\sin(\\pi) = -1 \\implies e^{i\\pi}+1 = 0`,
      explanationText: 'Da e^(iπ) = −1 gilt, ist e^(iπ) + 1 = 0!',
      bonusSeconds: 6,
      isKlausurPro: true,
    };
  }

  const presets = [
    { a: 1, qTex: '\\tfrac{1}{2}', ans: 2, wrongs: [1, 4, 3], exp: '\\frac{1}{1 - 1/2} = 2' },
    { a: 2, qTex: '\\tfrac{1}{2}', ans: 4, wrongs: [2, 1, 6], exp: '\\frac{2}{1 - 1/2} = 4' },
    { a: 3, qTex: '\\tfrac{1}{2}', ans: 6, wrongs: [3, 9, 4], exp: '\\frac{3}{1 - 1/2} = 6' },
    { a: 2, qTex: '\\tfrac{1}{3}', ans: 3, wrongs: [6, 2, 4], exp: '\\frac{2}{1 - 1/3} = 3' },
    { a: 4, qTex: '\\tfrac{1}{2}', ans: 8, wrongs: [4, 6, 2], exp: '\\frac{4}{1 - 1/2} = 8' },
    { a: 3, qTex: '\\tfrac{2}{3}', ans: 9, wrongs: [6, 3, 12], exp: '\\frac{3}{1 - 2/3} = 9' },
  ];
  const p = pick(presets, rng);
  return {
    id: `ser_${p.a}_${p.ans}`,
    topic: 'reihen',
    topicBadge: 'Geom. Reihe',
    discipline: 'analysis',
    prompt: 'Berechne die Summe der Reihe!',
    formulaLatex: `\\sum_{k=0}^{\\infty} ${p.a}\\cdot\\left(${p.qTex}\\right)^k = \\;?`,
    options: buildNumericOptions(p.ans, p.wrongs, rng),
    explanationLatex: `\\sum a q^k = \\frac{a}{1-q} = ${p.exp}`,
    explanationText: `Formel a / (1 − q) ergibt genau ${p.ans}!`,
    bonusSeconds: 8,
  };
}

function genContinuityTask(rng: () => number): MathTask {
  const mode = rng() < 0.55 ? 'ivt' : 'convergence';
  if (mode === 'ivt') {
    const a = randInt(0, 2, rng);
    const b = a + randInt(2, 4, rng);
    const fa = -randInt(1, 5, rng);
    const fb = randInt(1, 6, rng);
    return {
      id: `ivt_${a}_${b}_${fa}_${fb}`,
      topic: 'stetigkeit',
      topicBadge: 'Zwischenwertsatz',
      discipline: 'analysis',
      prompt: 'f ist stetig. Wo liegt garantiert eine Nullstelle?',
      formulaLatex: `f(${a}) = ${fa},\\quad f(${b}) = +${fb}`,
      options: buildTextOptions(
        `(${a},\\, ${b})`,
        [`(${b},\\, ${b + 3})`, `\\text{Keine}`, `x = ${fa}`],
        rng,
      ),
      explanationLatex: `f(${a}) < 0 < f(${b}) \\implies \\exists\\, c \\in (${a}, ${b}): f(c)=0`,
      explanationText: `Vorzeichenwechsel bei stetiger Funktion → Nullstelle in (${a}, ${b})!`,
      bonusSeconds: 7,
    };
  }

  return {
    id: 'conv_q',
    topic: 'stetigkeit',
    topicBadge: 'Konvergenz',
    discipline: 'analysis',
    prompt: 'Wann konvergiert die geometrische Reihe?',
    formulaLatex: `\\sum_{k=0}^{\\infty} q^k < \\infty \\iff \\;?`,
    options: buildTextOptions('|q| < 1', ['|q| > 1', 'q = 1', 'q \\ge 2'], rng),
    explanationLatex: `\\text{Geometrische Reihe konvergiert genau für } |q| < 1`,
    explanationText: `Nur wenn |q| < 1 schrumpfen die Glieder schnell genug!`,
    bonusSeconds: 6,
  };
}

export function generateTaskForTopic(
  topic: TaskTopic,
  hard = false,
  rng: () => number = Math.random,
): MathTask {
  switch (topic) {
    case 'determinanten':
      return genDeterminantTask(rng, hard);
    case 'matrizen':
      return genMatrixTask(rng, hard);
    case 'vektorraeume':
      return genVectorTask(rng, hard);
    case 'eigenwerte':
      return genEigenTask(rng, hard);
    case 'ableitungen':
      return genDerivativeTask(rng, hard);
    case 'extrema':
      return genExtremaTask(rng, hard);
    case 'folgen':
      return genLimitTask(rng, hard);
    case 'reihen':
      return genSeriesTask(rng, hard);
    case 'stetigkeit':
      return genContinuityTask(rng);
  }
}

/**
 * Maps any VECTORIA card ID (including new v2.0 Legendaries!) to its exact university
 * math topic and generates a fresh, fast, deterministic challenge.
 * Fast 2-Elixir shield/defense cards trigger 2-button Wahr/Falsch Blitz-Konter!
 */
export function generateTaskForCard(
  cardDefId: string,
  hard = false,
  rng: () => number = Math.random,
  preferWeakTopic?: TaskTopic | null,
): MathTask {
  // Fast 2-Elixir Shield & Counter cards -> ultra-snappy Wahr/Falsch Blitz-Check!
  if (cardDefId === 'subspace_shield' || cardDefId === 'rank_restore') {
    return genTrueFalseTask('linalg', rng);
  }
  if (cardDefId === 'monotonic_bound' || cardDefId === 'cauchy_wall') {
    return genTrueFalseTask('analysis', rng);
  }

  // If in Fehler-Rache mode and a weak topic is prioritized, drill it!
  if (preferWeakTopic && rng() < 0.65) {
    return generateTaskForTopic(preferWeakTopic, hard, rng);
  }

  switch (cardDefId) {
    case 'determinant_burst':
    case 'inverse_matrix':
    case 'gauss_cannon':
      return genDeterminantTask(rng, hard || cardDefId === 'gauss_cannon');

    case 'shear_matrix':
    case 'rotation_matrix':
    case 'scaling_matrix':
    case 'matrix_product':
    case 'transpose_matrix':
      return genMatrixTask(rng, hard);

    case 'linear_combination':
    case 'basis_change':
    case 'gram_schmidt':
      return genVectorTask(rng, hard);

    case 'eigen_strike':
    case 'char_poly_check':
    case 'eigen_clone':
      return genEigenTask(rng, hard || cardDefId === 'eigen_clone');

    case 'differentiate':
    case 'chain_rule':
    case 'taylor_dragon':
      return genDerivativeTask(rng, hard || cardDefId === 'taylor_dragon');

    case 'extrema_hunter':
    case 'domain_shift':
      return genExtremaTask(rng, hard);

    case 'limit_surge':
    case 'lhopital_bolt':
      return genLimitTask(rng, hard || cardDefId === 'lhopital_bolt');

    case 'geometric_series':
    case 'partial_sum':
    case 'ratio_root_test':
    case 'euler_phoenix':
      return genSeriesTask(rng, hard || cardDefId === 'euler_phoenix');

    case 'epsilon_delta_ward':
    case 'ivt_strike':
      return genContinuityTask(rng);

    default:
      return rng() < 0.5 ? genDeterminantTask(rng, hard) : genDerivativeTask(rng, hard);
  }
}

// ── SERIOUS UNI-KLAUSUR ENGINE: KONZEPT-CHECKS & KLAUSUR-AUFGABEN ───────────

interface ConceptCheckSpec {
  id: string;
  topic: TaskTopic;
  diagnosticTag: string;
  discipline: 'linalg' | 'analysis';
  prompt: string;
  formulaLatex: string;
  correctLatex: string;
  distractors: string[];
  explanationText: string;
  solutionSteps: string[];
}

const CONCEPT_CHECK_BANK: ConceptCheckSpec[] = [
  {
    id: 'cc_lhopital_precond',
    topic: 'extrema',
    diagnosticTag: "L'Hôpital-Voraussetzung",
    discipline: 'analysis',
    prompt: "Darf hier die Regel von L'Hôpital direkt angewendet werden?",
    formulaLatex: '\\lim_{x\\to 0} \\frac{\\cos(x)}{x + 1}',
    correctLatex: '\\text{Nein, kein } \\frac{0}{0}\\text{-Typ}',
    distractors: [
      '\\text{Ja, ergibt } \\lim \\frac{-\\sin(x)}{1} = 0',
      '\\text{Ja, weil Nenner linear}',
      '\\text{Nein, da } \\cos(x) \\text{ nicht diffbar}',
    ],
    explanationText: 'Zähler → 1 und Nenner → 1: kein unbestimmter Ausdruck 0/0! Direkt einsetzen ergibt 1.',
    solutionSteps: [
      '\\lim_{x\\to 0} \\cos(x) = 1,\\quad \\lim_{x\\to 0}(x+1) = 1',
      '\\text{Kein } \\frac{0}{0}\\text{- oder } \\frac{\\infty}{\\infty}\\text{-Ausdruck } \\implies \\text{L\'Hôpital verboten!}',
      '\\lim_{x\\to 0} \\frac{\\cos(x)}{x+1} = \\frac{1}{1} = 1',
    ],
  },
  {
    id: 'cc_rank_kernel',
    topic: 'vektorraeume',
    diagnosticTag: 'Dimensionssatz (Rang & Kern)',
    discipline: 'linalg',
    prompt: 'Matrix A ∈ ℝ^{3×5} hat Rang 3. Welche Dimension hat der Kern ker(A)?',
    formulaLatex: 'A \\in \\mathbb{R}^{3\\times 5},\\quad \\mathrm{rg}(A) = 3 \\implies \\dim\\ker(A) = ?',
    correctLatex: '2',
    distractors: ['0', '3', '5'],
    explanationText: 'Dimensionssatz: dim ker(A) + rg(A) = Spaltenzahl n = 5, also dim ker(A) = 5 − 3 = 2.',
    solutionSteps: [
      '\\text{Dimensionssatz: } \\dim\\ker(A) + \\mathrm{rg}(A) = n_{\\text{Spalten}}',
      '\\dim\\ker(A) = 5 - 3 = 2',
    ],
  },
  {
    id: 'cc_harmonic_div',
    topic: 'reihen',
    diagnosticTag: 'Nullfolgenkriterium',
    discipline: 'analysis',
    prompt: 'Welche Aussage zur harmonischen Reihe ist korrekt?',
    formulaLatex: '\\sum_{n=1}^{\\infty} \\frac{1}{n}',
    correctLatex: '\\text{Divergiert trotz } a_n \\to 0',
    distractors: [
      '\\text{Konvergiert, da } \\frac{1}{n} \\to 0',
      '\\text{Konvergiert gegen } e',
      '\\text{Konvergiert nach Leibniz}',
    ],
    explanationText: 'a_n → 0 ist nur notwendig, nicht hinreichend! Die harmonische Reihe divergiert bestimmt gegen ∞.',
    solutionSteps: [
      'a_n = \\frac{1}{n} \\to 0 \\text{ ist nur notwendige Bedingung}',
      '\\text{Minoranten-Abschätzung: } \\sum_{n=1}^{\\infty}\\frac{1}{n} = \\infty \\text{ (divergent)}',
    ],
  },
  {
    id: 'cc_counterexample_diff',
    topic: 'stetigkeit',
    diagnosticTag: 'Stetigkeit vs. Diffbarkeit',
    discipline: 'analysis',
    prompt: 'Welches Gegenbeispiel widerlegt „Stetig ⇒ Differenzierbar“ bei x = 0?',
    formulaLatex: 'f \\text{ stetig bei } 0 \\;\\not\\!\\implies f \\text{ diffbar bei } 0',
    correctLatex: 'f(x) = |x|',
    distractors: ['f(x) = x^2', 'f(x) = e^x', 'f(x) = \\sin(x)'],
    explanationText: 'f(x) = |x| ist bei 0 stetig, aber linksseitiger (−1) ≠ rechtsseitiger (+1) Grenzwert des Differenzenquotienten.',
    solutionSteps: [
      '\\lim_{h\\to 0^-} \\frac{|h|-0}{h} = -1 \\neq +1 = \\lim_{h\\to 0^+} \\frac{|h|-0}{h}',
      '\\implies f(x) = |x| \\text{ ist stetig, aber bei } x=0 \\text{ nicht differenzierbar.}',
    ],
  },
  {
    id: 'cc_det_invertible',
    topic: 'determinanten',
    diagnosticTag: 'Invertierbarkeit & Determinante',
    discipline: 'linalg',
    prompt: 'Wann ist eine quadratische Matrix A ∈ ℝ^{n×n} NICHT invertierbar?',
    formulaLatex: 'A \\in \\mathbb{R}^{n\\times n} \\text{ singulär} \\iff \\; ?',
    correctLatex: '\\det(A) = 0',
    distractors: ['\\mathrm{tr}(A) = 0', '\\det(A) = -1', 'A = A^T'],
    explanationText: 'A ist genau dann singulär (nicht invertierbar), wenn det(A) = 0 (äquivalent: 0 ist Eigenwert).',
    solutionSteps: [
      'A \\text{ invertierbar} \\iff \\det(A) \\neq 0 \\iff \\ker(A) = \\{0\\}',
      '\\text{Spur } 0 \\text{ oder } \\det(A) = -1 \\text{ verhindern Invertierbarkeit nicht!}',
    ],
  },
  {
    id: 'cc_ratio_test',
    topic: 'reihen',
    diagnosticTag: 'Quotientenkriterium',
    discipline: 'analysis',
    prompt: 'Welches Kriterium löst diese Fakultäts-Reihe am schnellsten?',
    formulaLatex: '\\sum_{n=0}^{\\infty} \\frac{3^n}{n!}',
    correctLatex: '\\text{Quotientenkriterium}',
    distractors: [
      '\\text{Leibnizkriterium}',
      '\\text{Zwischenwertsatz}',
      '\\text{Monotoniekriterium}',
    ],
    explanationText: 'Bei Fakultäten (n!) kürzt das Quotientenkriterium |a_{n+1}/a_n| = 3/(n+1) → 0 < 1 sofort alles weg!',
    solutionSteps: [
      '\\left|\\frac{a_{n+1}}{a_n}\\right| = \\frac{3^{n+1}}{(n+1)!} \\cdot \\frac{n!}{3^n} = \\frac{3}{n+1}',
      '\\lim_{n\\to\\infty} \\frac{3}{n+1} = 0 < 1 \\implies \\text{absolut konvergent!}',
    ],
  },
  {
    id: 'cc_eigen_zero',
    topic: 'eigenwerte',
    diagnosticTag: 'Eigenwerte & Kern',
    discipline: 'linalg',
    prompt: 'Was folgt sofort, wenn λ = 0 ein Eigenwert von A ist?',
    formulaLatex: '\\exists\\, v \\neq 0 :\\; Av = 0\\cdot v = 0',
    correctLatex: '\\det(A) = 0 \\text{ (nicht invertierbar)}',
    distractors: [
      'A \\text{ ist die Nullmatrix}',
      '\\mathrm{rg}(A) = n',
      'A \\text{ ist orthogonal}',
    ],
    explanationText: 'Av = 0 mit v ≠ 0 heißt ker(A) ≠ {0}, also ist A singulär und det(A) = 0.',
    solutionSteps: [
      'Av = 0 \\text{ mit } v \\neq 0 \\implies v \\in \\ker(A) \\setminus \\{0\\}',
      '\\dim\\ker(A) \\ge 1 \\implies \\det(A) = 0',
    ],
  },
  {
    id: 'cc_ivt_req',
    topic: 'stetigkeit',
    diagnosticTag: 'Zwischenwertsatz (ZWS)',
    discipline: 'analysis',
    prompt: 'Welche Voraussetzung fehlt für den ZWS auf [a, b] bei f(a) < 0 < f(b)?',
    formulaLatex: 'f(a) < 0 < f(b) \\implies \\exists\\, c \\in (a,b): f(c) = 0',
    correctLatex: 'f \\text{ muss stetig auf } [a,b] \\text{ sein}',
    distractors: [
      'f \\text{ muss diffbar sein}',
      'f \\text{ muss monoton sein}',
      'f\'(a) > 0 \\text{ muss gelten}',
    ],
    explanationText: 'Der Zwischenwertsatz braucht nur Stetigkeit auf dem kompakten Intervall [a, b] — weder Diffbarkeit noch Monotonie!',
    solutionSteps: [
      '\\text{Voraussetzung ZWS: } f \\in C([a,b]) \\text{ und } f(a)\\cdot f(b) < 0',
      '\\text{Ohne Stetigkeit (z. B. Sprungstelle) kann } f \\text{ die } 0 \\text{ überspringen!}',
    ],
  },
];

function genExamDeterminant(rng: () => number): MathTask {
  const a = randInt(1, 5, rng);
  const b = randInt(-4, 4, rng) || 2;
  const c = randInt(-3, 4, rng) || -2;
  const d = randInt(1, 5, rng);
  const det = a * d - b * c;
  // Classic Klausur distractors: sign error ad + bc, swapped ac - bd, off by 2bc
  return {
    id: `exam_det_${a}_${b}_${c}_${d}`,
    topic: 'determinanten',
    topicBadge: 'Klausur · Determinante',
    discipline: 'linalg',
    tier: 'exam',
    diagnosticTag: 'Determinanten (2×2)',
    prompt: 'Berechne det(A) und achte auf das Vorzeichen!',
    formulaLatex: `A = \\begin{pmatrix} ${a} & ${b} \\\\ ${c} & ${d} \\end{pmatrix},\\quad \\det(A) = ?`,
    options: buildNumericOptions(det, [a * d + b * c, a * c - b * d, -det], rng),
    explanationLatex: `\\det(A) = (${a})(${d}) - (${b})(${c}) = ${a * d} - (${b * c}) = ${det}`,
    explanationText: `Merkregel ad − bc: (${a}·${d}) − (${b}·${c}) = ${det}.`,
    solutionSteps: [
      `\\det(A) = a\\cdot d - b\\cdot c`,
      `= (${a})\\cdot(${d}) - (${b})\\cdot(${c}) = ${a * d} - (${b * c})`,
      `= ${det}`,
    ],
    bonusSeconds: 12,
    isKlausurPro: true,
  };
}

function genExamEigenTraceDet(rng: () => number): MathTask {
  const l1 = randInt(1, 5, rng);
  const l2 = randInt(-3, 4, rng) || -2;
  const tr = l1 + l2;
  const dt = l1 * l2;
  // Classic distractors: wrong sign of l2, tr - l1 confusion, det / l1
  return {
    id: `exam_eig_${l1}_${l2}`,
    topic: 'eigenwerte',
    topicBadge: 'Klausur · Eigenwerte',
    discipline: 'linalg',
    tier: 'exam',
    diagnosticTag: 'Eigenwerte (Spur & Det)',
    prompt: `A ∈ ℝ^{2×2} hat Spur ${tr}, Determinante ${dt} und Eigenwert λ₁ = ${l1}. Bestimme λ₂!`,
    formulaLatex: `\\mathrm{tr}(A) = ${tr},\\quad \\det(A) = ${dt},\\quad \\lambda_1 = ${l1} \\implies \\lambda_2 = ?`,
    options: buildNumericOptions(l2, [-l2, tr + l1, dt - l1], rng),
    explanationLatex: `\\lambda_1 + \\lambda_2 = \\mathrm{tr}(A) \\implies \\lambda_2 = ${tr} - ${l1} = ${l2}`,
    explanationText: `Summe der Eigenwerte = Spur (${tr}), Produkt = Det (${dt}). Also λ₂ = ${tr} − ${l1} = ${l2}.`,
    solutionSteps: [
      `\\text{Spur-Regel: } \\lambda_1 + \\lambda_2 = \\mathrm{tr}(A) = ${tr}`,
      `\\lambda_2 = ${tr} - (${l1}) = ${l2}`,
      `\\text{Probe via Det: } (${l1})\\cdot(${l2}) = ${dt} \\;\\checkmark`,
    ],
    bonusSeconds: 12,
    isKlausurPro: true,
  };
}

function genExamChainDerivative(rng: () => number): MathTask {
  const k = randInt(2, 4, rng);
  const c = randInt(1, 3, rng);
  const x0 = randInt(1, 2, rng);
  // f(x) = (kx + c)^2 => f'(x) = 2(kx + c) * k
  const inner = k * x0 + c;
  const ans = 2 * inner * k;
  const forgotInnerDeriv = 2 * inner; // #1 Klausur mistake!
  return {
    id: `exam_chain_${k}_${c}_${x0}`,
    topic: 'ableitungen',
    topicBadge: 'Klausur · Kettenregel',
    discipline: 'analysis',
    tier: 'exam',
    diagnosticTag: 'Kettenregel',
    prompt: `Berechne f'(${x0}) mit der Kettenregel!`,
    formulaLatex: `f(x) = (${k}x + ${c})^2 \\implies f'(${x0}) = ?`,
    options: buildNumericOptions(ans, [forgotInnerDeriv, k * inner, ans + k], rng),
    explanationLatex: `f'(x) = 2(${k}x+${c})\\cdot ${k} \\implies f'(${x0}) = 2\\cdot ${inner}\\cdot ${k} = ${ans}`,
    explanationText: `Innere Ableitung (${k}) nicht vergessen! 2·(${inner})·${k} = ${ans}.`,
    solutionSteps: [
      `\\text{Kettenregel: } (g(h(x)))' = g'(h(x))\\cdot h'(x)`,
      `f'(x) = 2(${k}x + ${c}) \\cdot ${k}`,
      `f'(${x0}) = 2\\cdot(${k}\\cdot${x0} + ${c})\\cdot ${k} = 2\\cdot ${inner}\\cdot ${k} = ${ans}`,
    ],
    bonusSeconds: 12,
    isKlausurPro: true,
  };
}

function genExamGeoSeriesValue(rng: () => number): MathTask {
  const a = pick([2, 3, 4, 6], rng);
  // q = 1/2 -> sum = a / (1 - 1/2) = 2a
  const ans = a * 2;
  // Classic distractors: starting at k=1 mistake (ans - a = a), or a/(1+q)
  return {
    id: `exam_geo_${a}`,
    topic: 'reihen',
    topicBadge: 'Klausur · Geometrische Reihe',
    discipline: 'analysis',
    tier: 'exam',
    diagnosticTag: 'Geometrische Reihe',
    prompt: 'Berechne den exakten Wert dieser konvergenten Reihe (Start k = 0)!',
    formulaLatex: `\\sum_{k=0}^{\\infty} ${a}\\cdot\\left(\\frac{1}{2}\\right)^k = ?`,
    options: buildNumericOptions(ans, [a, Math.round(a / 2), ans + a], rng),
    explanationLatex: `\\frac{a}{1-q} = \\frac{${a}}{1 - \\frac{1}{2}} = ${ans}`,
    explanationText: `Formel a/(1 − q) für k = 0: ${a} / (1/2) = ${ans}.`,
    solutionSteps: [
      `|q| = \\frac{1}{2} < 1 \\implies \\text{Reihe konvergiert}`,
      `\\sum_{k=0}^{\\infty} a\\,q^k = \\frac{a}{1-q} = \\frac{${a}}{1 - \\frac{1}{2}}`,
      `= ${a}\\cdot 2 = ${ans}`,
    ],
    bonusSeconds: 12,
    isKlausurPro: true,
  };
}

function genExamLhopitalLimit(rng: () => number): MathTask {
  const k = randInt(2, 6, rng);
  const m = randInt(1, 3, rng);
  // lim_{x->0} sin(kx) / (mx) -> k/m (pick multiples so integer!)
  const num = k * m;
  const ans = k;
  return {
    id: `exam_lhop_${num}_${m}`,
    topic: 'folgen',
    topicBadge: "Klausur · L'Hôpital",
    discipline: 'analysis',
    tier: 'exam',
    diagnosticTag: "L'Hôpital-Grenzwert",
    prompt: "Berechne den Grenzwert (Typ 0/0) mit L'Hôpital!",
    formulaLatex: `\\lim_{x\\to 0} \\frac{\\sin(${num}x)}{${m}x} = ?`,
    options: buildNumericOptions(ans, [num, 0, 1], rng),
    explanationLatex: `\\lim_{x\\to 0}\\frac{${num}\\cos(${num}x)}{${m}} = \\frac{${num}}{${m}} = ${ans}`,
    explanationText: `Zähler und Nenner getrennt ableiten: (${num}·cos(0)) / ${m} = ${ans}.`,
    solutionSteps: [
      `\\text{Prüfung: } \\frac{\\sin(0)}{0} = \\frac{0}{0} \\implies \\text{L'Hôpital anwendbar}`,
      `= \\lim_{x\\to 0} \\frac{${num}\\cos(${num}x)}{${m}} = \\frac{${num}\\cdot 1}{${m}} = ${ans}`,
    ],
    bonusSeconds: 12,
    isKlausurPro: true,
  };
}

function genExamMatrixVec(rng: () => number): MathTask {
  const a = randInt(1, 4, rng);
  const b = randInt(-3, 3, rng) || -2;
  const c = randInt(-2, 3, rng) || 2;
  const d = randInt(1, 4, rng);
  const x = randInt(1, 3, rng);
  const y = randInt(-2, 3, rng) || -1;
  const r1 = a * x + b * y;
  const r2 = c * x + d * y;
  return {
    id: `exam_mv_${a}_${b}_${c}_${d}_${x}_${y}`,
    topic: 'matrizen',
    topicBadge: 'Klausur · Matrix × Vektor',
    discipline: 'linalg',
    tier: 'exam',
    diagnosticTag: 'Matrix-Vektor-Produkt',
    prompt: 'Berechne das Matrix-Vektor-Produkt A · v!',
    formulaLatex: `\\begin{pmatrix}${a} & ${b}\\\\ ${c} & ${d}\\end{pmatrix}\\begin{pmatrix}${x}\\\\ ${y}\\end{pmatrix} = ?`,
    options: buildTextOptions(
      `\\begin{pmatrix}${r1}\\\\ ${r2}\\end{pmatrix}`,
      [
        `\\begin{pmatrix}${a * x - b * y}\\\\ ${c * x - d * y}\\end{pmatrix}`,
        `\\begin{pmatrix}${a * x + c * y}\\\\ ${b * x + d * y}\\end{pmatrix}`,
        `\\begin{pmatrix}${r2}\\\\ ${r1}\\end{pmatrix}`,
      ],
      rng,
    ),
    explanationLatex: `\\begin{pmatrix}${a}\\cdot(${x}) + (${b})\\cdot(${y})\\\\ ${c}\\cdot(${x}) + (${d})\\cdot(${y})\\end{pmatrix} = \\begin{pmatrix}${r1}\\\\ ${r2}\\end{pmatrix}`,
    explanationText: `Zeile mal Spalte: oben ${r1}, unten ${r2}.`,
    solutionSteps: [
      `\\text{Zeile 1: } (${a})\\cdot(${x}) + (${b})\\cdot(${y}) = ${a * x} + (${b * y}) = ${r1}`,
      `\\text{Zeile 2: } (${c})\\cdot(${x}) + (${d})\\cdot(${y}) = ${c * x} + (${d * y}) = ${r2}`,
    ],
    bonusSeconds: 12,
    isKlausurPro: true,
  };
}

/**
 * Primary v7.0 Tiered Exam Generator:
 * - 'concept' (+2 Energy): Intuition, Voraussetzungen, Gegenbeispiele, Kriterienwahl.
 * - 'exam' (+4 Energy + 1 Overdrive): Real calculation & derivation tasks with realistic Klausur distractors + full KaTeX solutionSteps!
 * Optionally targets a specific `preferredTag` (for Schwachstellen-Drill!).
 */
export function generateTieredExamTask(
  tier: TaskTier,
  preferredTag?: string | null,
  rng: () => number = Math.random,
): MathTask {
  if (preferredTag) {
    const matchConcept = CONCEPT_CHECK_BANK.find((c) => c.diagnosticTag === preferredTag);
    if (matchConcept && (tier === 'concept' || rng() < 0.6)) {
      return {
        id: `${matchConcept.id}_${Math.floor(rng() * 10000)}`,
        topic: matchConcept.topic,
        topicBadge: 'Konzept-Check',
        discipline: matchConcept.discipline,
        tier: 'concept',
        diagnosticTag: matchConcept.diagnosticTag,
        prompt: matchConcept.prompt,
        formulaLatex: matchConcept.formulaLatex,
        options: buildTextOptions(matchConcept.correctLatex, matchConcept.distractors, rng),
        explanationLatex: matchConcept.solutionSteps[matchConcept.solutionSteps.length - 1] ?? '',
        explanationText: matchConcept.explanationText,
        solutionSteps: matchConcept.solutionSteps,
        bonusSeconds: 10,
      };
    }
    if (preferredTag.includes('Determinante')) return genExamDeterminant(rng);
    if (preferredTag.includes('Eigenwert')) return genExamEigenTraceDet(rng);
    if (preferredTag.includes('Kettenregel')) return genExamChainDerivative(rng);
    if (preferredTag.includes('Geometrische')) return genExamGeoSeriesValue(rng);
    if (preferredTag.includes("L'Hôpital")) return genExamLhopitalLimit(rng);
    if (preferredTag.includes('Matrix')) return genExamMatrixVec(rng);
  }

  if (tier === 'concept') {
    const spec = pick(CONCEPT_CHECK_BANK, rng);
    return {
      id: `${spec.id}_${Math.floor(rng() * 10000)}`,
      topic: spec.topic,
      topicBadge: 'Konzept-Check',
      discipline: spec.discipline,
      tier: 'concept',
      diagnosticTag: spec.diagnosticTag,
      prompt: spec.prompt,
      formulaLatex: spec.formulaLatex,
      options: buildTextOptions(spec.correctLatex, spec.distractors, rng),
      explanationLatex: spec.solutionSteps[spec.solutionSteps.length - 1] ?? '',
      explanationText: spec.explanationText,
      solutionSteps: spec.solutionSteps,
      bonusSeconds: 10,
    };
  }

  const examGenerators = [
    genExamDeterminant,
    genExamEigenTraceDet,
    genExamChainDerivative,
    genExamGeoSeriesValue,
    genExamLhopitalLimit,
    genExamMatrixVec,
  ];
  return pick(examGenerators, rng)(rng);
}

