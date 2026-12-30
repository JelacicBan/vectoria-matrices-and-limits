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

export interface MathTask {
  id: string;
  topic: TaskTopic;
  topicBadge: string;
  discipline: 'linalg' | 'analysis';
  prompt: string;
  formulaLatex: string;
  options: MathTaskOption[];
  explanationLatex: string;
  explanationText: string;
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
