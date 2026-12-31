import { determinant3x3, type Mat3 } from './linalg';
import type { MathTaskOption, TaskTopic } from './taskGenerator';

export type BossMathTier = 1 | 2 | 3;
export type BossDisciplineFilter = 'linalg' | 'analysis' | 'mixed';

export interface BossMathTask {
  id: string;
  tier: BossMathTier;
  discipline: 'linalg' | 'analysis';
  topic: TaskTopic;
  diagnosticTag: string;
  categoryBadge: string;
  prompt: string;
  formulaLatex: string;
  /** Optional 4-line numbered derivation for Fehlersuche tasks */
  proofLines?: string[];
  options: MathTaskOption[];
  explanationText: string;
  solutionSteps: string[];
}

function randInt(min: number, max: number, rng: () => number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function pick<T>(arr: readonly T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length)];
}

function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildNumericOpts(correct: number, distractors: number[], rng: () => number): MathTaskOption[] {
  const seen = new Set<number>([correct]);
  const wrong: number[] = [];
  for (const d of distractors) {
    if (!seen.has(d) && Number.isFinite(d)) {
      seen.add(d);
      wrong.push(d);
    }
    if (wrong.length === 3) break;
  }
  let step = 1;
  while (wrong.length < 3) {
    const c = correct + (step % 2 === 0 ? step : -step);
    if (!seen.has(c)) {
      seen.add(c);
      wrong.push(c);
    }
    step += 1;
  }
  return shuffle(
    [
      { id: 'c', latex: `${correct}`, isCorrect: true },
      ...wrong.map((v, i) => ({ id: `w${i}`, latex: `${v}`, isCorrect: false })),
    ],
    rng,
  );
}

function buildTextOpts(correctLatex: string, wrongLatex: string[], rng: () => number): MathTaskOption[] {
  return shuffle(
    [
      { id: 'c', latex: correctLatex, isCorrect: true },
      ...wrongLatex.slice(0, 3).map((l, i) => ({ id: `w${i}`, latex: l, isCorrect: false })),
    ],
    rng,
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// STUFE 1 (SCHILDSTOSS): ANSPRUCHSVOLLE KONZEPT- & VORAUSSETZUNGS-CHECKS
// ═════════════════════════════════════════════════════════════════════════════

interface StaticTaskSpec {
  id: string;
  tier: BossMathTier;
  discipline: 'linalg' | 'analysis';
  topic: TaskTopic;
  diagnosticTag: string;
  categoryBadge: string;
  prompt: string;
  formulaLatex: string;
  proofLines?: string[];
  correctLatex: string;
  wrongLatex: string[];
  explanationText: string;
  solutionSteps: string[];
}

const TIER1_CONCEPT_BANK: StaticTaskSpec[] = [
  {
    id: 't1_dimsatz_3x5',
    tier: 1,
    discipline: 'linalg',
    topic: 'vektorraeume',
    diagnosticTag: 'Dimensionssatz',
    categoryBadge: 'Konzept · Rang & Kern',
    prompt: 'Welche Dimension hat der Kern von A?',
    formulaLatex: 'A \\in \\mathbb{R}^{3 \\times 5},\\quad \\mathrm{rg}(A) = 3 \\implies \\dim\\ker(A) = \\,?',
    correctLatex: '2',
    wrongLatex: ['0', '1', '3'],
    explanationText: 'Der Dimensionssatz zählt die Spaltenanzahl n = 5, nicht die Zeilenzahl m = 3!',
    solutionSteps: [
      '\\dim\\ker(A) + \\mathrm{rg}(A) = n = 5 \\text{ (Spaltenzahl)}',
      '\\dim\\ker(A) = 5 - 3 = 2',
    ],
  },
  {
    id: 't1_lin_unabh_det',
    tier: 1,
    discipline: 'linalg',
    topic: 'determinanten',
    diagnosticTag: 'Invertierbarkeit',
    categoryBadge: 'Konzept · Basis',
    prompt: 'Wann ist ein homogenes LGS Ax = 0 eindeutig lösbar?',
    formulaLatex: 'A \\in \\mathbb{R}^{n\\times n},\\quad A x = 0',
    correctLatex: '\\det(A) \\neq 0 \\iff \\ker(A) = \\{0\\}',
    wrongLatex: [
      '\\det(A) = 0',
      '\\mathrm{tr}(A) \\neq 0',
      '\\mathrm{rg}(A) < n',
    ],
    explanationText: 'Nur bei vollem Rang (det(A) ≠ 0) ist x = 0 die einzige Lösung.',
    solutionSteps: [
      'A x = 0 \\text{ eindeutig lösbar} \\iff \\ker(A) = \\{0\\}',
      '\\iff \\mathrm{rg}(A) = n \\iff \\det(A) \\neq 0',
    ],
  },
  {
    id: 't1_eigen_zero',
    tier: 1,
    discipline: 'linalg',
    topic: 'eigenwerte',
    diagnosticTag: 'Eigenwerte',
    categoryBadge: 'Konzept · Spektrum',
    prompt: 'Wann ist λ = 0 ein Eigenwert der quadratischen Matrix A?',
    formulaLatex: '\\exists\\, v \\neq 0 : A v = 0\\cdot v',
    correctLatex: '\\det(A) = 0 \\text{ (A singulär)}',
    wrongLatex: [
      '\\mathrm{tr}(A) = 0',
      'A = 0 \\text{ (Nullmatrix)}',
      '\\det(A) = 1',
    ],
    explanationText: 'Av = 0 mit v ≠ 0 bedeutet, dass der Kern nicht-trivial ist, also det(A) = 0.',
    solutionSteps: [
      'A v = 0 \\text{ für ein } v \\neq 0 \\iff \\ker(A) \\neq \\{0\\}',
      '\\iff \\det(A - 0\\cdot I) = \\det(A) = 0',
    ],
  },
  {
    id: 't1_bild_spalten',
    tier: 1,
    discipline: 'linalg',
    topic: 'vektorraeume',
    diagnosticTag: 'Bild & Rang',
    categoryBadge: 'Konzept · Unterräume',
    prompt: 'Welche Aussage über Bild(A) und Kern(A) ist für A ∈ R^{4×3} korrekt?',
    formulaLatex: 'f_A : \\mathbb{R}^3 \\to \\mathbb{R}^4,\\quad f_A(x) = A x',
    correctLatex: '\\mathrm{Bild}(A) \\subseteq \\mathbb{R}^4 \\text{ ist nicht surjektiv}',
    wrongLatex: [
      'f_A \\text{ kann bijektiv sein}',
      '\\dim\\mathrm{Bild}(A) \\text{ kann } 4 \\text{ sein}',
      '\\ker(A) \\subseteq \\mathbb{R}^4',
    ],
    explanationText: 'Aus einem 3D-Raum kann man linear maximal einen 3D-Unterraum im R^4 aufspannen — nie surjektiv!',
    solutionSteps: [
      '\\dim\\mathrm{Bild}(A) = \\mathrm{rg}(A) \\le \\min(4, 3) = 3 < 4',
      '\\implies \\mathrm{Bild}(A) \\neq \\mathbb{R}^4 \\text{ (nicht surjektiv)}',
    ],
  },
  {
    id: 't1_lhopital_prereq',
    tier: 1,
    discipline: 'analysis',
    topic: 'ableitungen',
    diagnosticTag: "L'Hôpital-Voraussetzung",
    categoryBadge: "Konzept · L'Hôpital",
    prompt: "Warum darf man L'Hôpital hier NICHT direkt anwenden?",
    formulaLatex: '\\lim_{x \\to 0} \\frac{\\cos(x) + 1}{x + 2}',
    correctLatex: '\\text{Kein } \\frac{0}{0}\\text{- oder } \\frac{\\infty}{\\infty}\\text{-Ausdruck}',
    wrongLatex: [
      '\\cos(x) \\text{ ist nicht diffbar}',
      '\\text{Nenner hat keine Nullstelle}',
      '\\text{Grenzwert existiert nicht}',
    ],
    explanationText: "Einsetzen von x = 0 liefert 2/2 = 1 — kein unbestimmter Ausdruck! Blindes Ableiten liefert den falschen Wert 0.",
    solutionSteps: [
      '\\text{Zähler bei } x=0: \\cos(0)+1 = 2 \\neq 0',
      '\\text{Nenner bei } x=0: 0+2 = 2 \\neq 0 \\implies \\text{direkt } \\frac{2}{2} = 1',
    ],
  },
  {
    id: 't1_zws_prereq',
    tier: 1,
    discipline: 'analysis',
    topic: 'stetigkeit',
    diagnosticTag: 'Zwischenwertsatz',
    categoryBadge: 'Konzept · Stetigkeit',
    prompt: 'f(−1) = −1 < 0 < 1 = f(1), aber f hat KEINE Nullstelle. Warum?',
    formulaLatex: 'f(x) = \\frac{1}{x} \\quad \\text{auf } [-1, 1]',
    correctLatex: 'f \\text{ ist bei } x=0 \\text{ nicht stetig/definiert}',
    wrongLatex: [
      'f \\text{ ist nicht differenzierbar}',
      'f \\text{ ist nicht monoton}',
      '[-1,1] \\text{ ist zu groß}',
    ],
    explanationText: 'Der Zwischenwertsatz verlangt Stetigkeit auf dem GESAMTEN abgeschlossenen Intervall [a, b].',
    solutionSteps: [
      '\\text{ZWS erfordert } f \\in C([a,b])',
      'x = 0 \\in [-1,1] \\text{ ist Polstelle } \\implies \\text{ZWS nicht anwendbar}',
    ],
  },
  {
    id: 't1_nullfolge_falle',
    tier: 1,
    discipline: 'analysis',
    topic: 'reihen',
    diagnosticTag: 'Nullfolgenkriterium',
    categoryBadge: 'Konzept · Reihen',
    prompt: 'Welche logische Implikation gilt für eine unendliche Reihe?',
    formulaLatex: '\\sum_{n=1}^{\\infty} a_n',
    correctLatex: '\\sum a_n \\text{ konv.} \\implies \\lim_{n\\to\\infty} a_n = 0',
    wrongLatex: [
      '\\lim a_n = 0 \\implies \\sum a_n \\text{ konv.}',
      '\\lim a_n = 0 \\iff \\sum a_n \\text{ konv.}',
      'a_n > 0 \\implies \\sum a_n \\text{ div.}',
    ],
    explanationText: 'Nullfolge ist nur NOTWENDIG, nicht hinreichend (Gegenbeispiel: harmonische Reihe Σ 1/n).',
    solutionSteps: [
      '\\text{Konvergenz} \\implies a_n = S_n - S_{n-1} \\to S - S = 0',
      '\\text{Umkehrung falsch: } \\frac{1}{n} \\to 0, \\text{ aber } \\sum \\frac{1}{n} = \\infty',
    ],
  },
  {
    id: 't1_leibniz_prereq',
    tier: 1,
    discipline: 'analysis',
    topic: 'reihen',
    diagnosticTag: 'Leibniz-Kriterium',
    categoryBadge: 'Konzept · Alternierend',
    prompt: 'Welche Voraussetzung des Leibniz-Kriteriums ist hier verletzt?',
    formulaLatex: '\\sum_{n=1}^{\\infty} (-1)^n \\frac{n}{n+1}',
    correctLatex: 'a_n = \\frac{n}{n+1} \\text{ ist keine Nullfolge}',
    wrongLatex: [
      'a_n \\text{ wechselt das Vorzeichen}',
      'a_n \\text{ ist nicht beschränkt}',
      'a_n \\text{ ist nicht definiert für } n=1',
    ],
    explanationText: 'Es gilt n/(n+1) → 1 ≠ 0, also divergiert die Reihe schon nach dem Nullfolgenkriterium.',
    solutionSteps: [
      '\\lim_{n\\to\\infty} \\frac{n}{n+1} = 1 \\neq 0',
      '\\text{Leibniz fordert } a_n \\downarrow 0 \\text{ (monoton fallende Nullfolge)}',
    ],
  },
];

// ═════════════════════════════════════════════════════════════════════════════
// STUFE 2 (SCHWERTHIEB): ECHTE KLAUSUR-RECHENAUFGABEN (DETERMINISTISCH)
// ═════════════════════════════════════════════════════════════════════════════

function genTier2Det3x3(rng: () => number): BossMathTask {
  // Structured 3x3 with one zero to keep mental Laplace/Sarrus crisp yet real exam level
  const a = randInt(1, 3, rng);
  const b = randInt(-2, 3, rng);
  const c = randInt(1, 2, rng);
  const d = randInt(-2, 2, rng);
  const e = randInt(1, 3, rng);
  const f = randInt(-2, 2, rng);
  const g = 0;
  const h = randInt(1, 3, rng);
  const i = randInt(-2, 3, rng);
  const M: Mat3 = [
    [a, b, c],
    [d, e, f],
    [g, h, i],
  ];
  const det = determinant3x3(M);
  const minor1 = e * i - f * h;
  const minor2 = d * i - f * g;
  const minor3 = d * h - e * g;
  // Realistic sign mistake: + b*minor2 instead of - b*minor2
  const signMistake = a * minor1 + b * minor2 + c * minor3;
  const diagOnly = a * e * i;

  return {
    id: `t2_det3_${a}_${b}_${e}_${h}_${i}`,
    tier: 2,
    discipline: 'linalg',
    topic: 'determinanten',
    diagnosticTag: '3×3-Determinante',
    categoryBadge: 'Klausur · Laplace / Sarrus',
    prompt: 'Berechne die 3×3-Determinante det(A):',
    formulaLatex: `A = \\begin{pmatrix} ${a} & ${b} & ${c} \\\\ ${d} & ${e} & ${f} \\\\ ${g} & ${h} & ${i} \\end{pmatrix}`,
    options: buildNumericOpts(det, [signMistake, -det, diagOnly, det + 2], rng),
    explanationText: `Entwicklung nach der 1. Zeile (oder 1. Spalte mit g=0): det(A) = ${det}.`,
    solutionSteps: [
      `\\det(A) = ${a}(${e}\\cdot(${i}) - (${f})\\cdot ${h}) - (${b})(${d}\\cdot(${i}) - 0) + ${c}(${d}\\cdot ${h} - 0)`,
      `= ${a}\\cdot(${minor1}) - (${b})\\cdot(${minor2}) + ${c}\\cdot(${minor3}) = ${det}`,
    ],
  };
}

function genTier2Eigenvalues(rng: () => number): BossMathTask {
  // Construct 2x2 with integer eigenvalues l1, l2 via [[l1, k], [0, l2]] or [[a, b], [c, d]]
  const l1 = randInt(-3, 4, rng);
  let l2 = randInt(-2, 5, rng);
  if (l2 === l1) l2 += 1;
  // Similarity with shear [[1,1],[0,1]]: A = [[l1, l2 - l1 + k], [0, l2]] or non-triangular!
  // Let A = [[l1 + t, -t], [t, l2 - t]]? Check det = (l1+t)(l2-t)+t^2 = l1*l2 + t(l2-l1) -> only if t=0.
  // Better: P = [[1, 1], [1, 2]] (det=1), P^-1 = [[2, -1], [-1, 1]]
  // A = P * diag(l1, l2) * P^-1 = [[2*l1 - l2, -l1 + l2], [2*l1 - 2*l2, -l1 + 2*l2]]
  const a11 = 2 * l1 - l2;
  const a12 = l2 - l1;
  const a21 = 2 * (l1 - l2);
  const a22 = 2 * l2 - l1;
  const tr = a11 + a22; // l1 + l2
  const dt = a11 * a22 - a12 * a21; // l1 * l2
  const sorted = [l1, l2].sort((x, y) => x - y);

  return {
    id: `t2_eig_${l1}_${l2}`,
    tier: 2,
    discipline: 'linalg',
    topic: 'eigenwerte',
    diagnosticTag: 'Eigenwerte 2×2',
    categoryBadge: 'Klausur · Char. Polynom',
    prompt: 'Bestimme alle Eigenwerte der Matrix A:',
    formulaLatex: `A = \\begin{pmatrix} ${a11} & ${a12} \\\\ ${a21} & ${a22} \\end{pmatrix}`,
    options: buildTextOpts(
      `\\lambda_1 = ${sorted[0]},\\; \\lambda_2 = ${sorted[1]}`,
      [
        `\\lambda_1 = ${-sorted[1]},\\; \\lambda_2 = ${-sorted[0]}`,
        `\\lambda_1 = ${a11},\\; \\lambda_2 = ${a22}`,
        `\\lambda_1 = ${sorted[0]},\\; \\lambda_2 = ${sorted[1] + 2}`,
      ],
      rng,
    ),
    explanationText: `Spur tr(A) = ${tr} = λ₁ + λ₂ und det(A) = ${dt} = λ₁·λ₂.`,
    solutionSteps: [
      `\\chi_A(\\lambda) = \\lambda^2 - \\mathrm{tr}(A)\\lambda + \\det(A) = \\lambda^2 - (${tr})\\lambda + (${dt}) = 0`,
      `(\\lambda - (${sorted[0]}))(\\lambda - (${sorted[1]})) = 0 \\implies \\lambda \\in \\{${sorted[0]}, ${sorted[1]}\\}`,
    ],
  };
}

function genTier2RankKernel(rng: () => number): BossMathTask {
  const k = randInt(2, 3, rng);
  const a = randInt(1, 3, rng);
  const b = randInt(1, 2, rng);
  // Row 2 = k * Row 1, Row 3 independent -> rank = 2, dim ker = 1
  return {
    id: `t2_rk_${k}_${a}_${b}`,
    tier: 2,
    discipline: 'linalg',
    topic: 'vektorraeume',
    diagnosticTag: 'Rang & Kern',
    categoryBadge: 'Klausur · Gauß-Elimination',
    prompt: 'Bestimme rg(A) und dim ker(A) dieser 3×3-Matrix:',
    formulaLatex: `A = \\begin{pmatrix} ${a} & ${b} & 1 \\\\ ${k * a} & ${k * b} & ${k} \\\\ 0 & 1 & 2 \\end{pmatrix}`,
    options: buildTextOpts(
      '\\mathrm{rg}(A)=2,\\; \\dim\\ker(A)=1',
      [
        '\\mathrm{rg}(A)=3,\\; \\dim\\ker(A)=0',
        '\\mathrm{rg}(A)=1,\\; \\dim\\ker(A)=2',
        '\\mathrm{rg}(A)=2,\\; \\dim\\ker(A)=2',
      ],
      rng,
    ),
    explanationText: `Zeile 2 ist das ${k}-Fache von Zeile 1 (fällt weg), Zeile 3 ist unabhängig → Rang 2, Kern-Dim 3−2 = 1.`,
    solutionSteps: [
      `\\text{II} - ${k}\\cdot\\text{I} \\implies \\text{Nullzeile } (0, 0, 0)`,
      '\\text{Zeilen I und III sind linear unabhängig} \\implies \\mathrm{rg}(A) = 2',
      '\\dim\\ker(A) = 3 - \\mathrm{rg}(A) = 1',
    ],
  };
}

function genTier2LhopitalDouble(rng: () => number): BossMathTask {
  const a = randInt(2, 4, rng);
  const b = pick([1, 2], rng);
  // lim_{x->0} (e^(ax) - 1 - ax) / (b x^2) = a^2 / (2b)
  const num = a * a;
  const den = 2 * b;
  const isInt = num % den === 0;
  const ansLatex = isInt ? `${num / den}` : `\\frac{${num}}{${den}}`;
  const wrong1 = isInt ? `${a / b}` : `\\frac{${a}}{${b}}`;
  const wrong2 = isInt ? `${num / b}` : `\\frac{${num}}{${b}}`;

  return {
    id: `t2_lhop2_${a}_${b}`,
    tier: 2,
    discipline: 'analysis',
    topic: 'ableitungen',
    diagnosticTag: "L'Hôpital 2-fach",
    categoryBadge: 'Klausur · Grenzwert',
    prompt: 'Berechne den Grenzwert (2-facher L’Hôpital / Taylor):',
    formulaLatex: `\\lim_{x\\to 0} \\frac{e^{${a}x} - 1 - ${a}x}{${b === 1 ? '' : b}x^2}`,
    options: buildTextOpts(ansLatex, [wrong1, wrong2, '0'], rng),
    explanationText: `Zweimaliges Ableiten von Zähler und Nenner ergibt ${num}/${den}.`,
    solutionSteps: [
      `\\text{Typ } \\frac{0}{0} \\xrightarrow{\\text{L'H}} \\lim_{x\\to 0} \\frac{${a}e^{${a}x} - ${a}}{${2 * b}x} \\quad (\\text{wieder } \\frac{0}{0})`,
      `\\xrightarrow{\\text{L'H}} \\lim_{x\\to 0} \\frac{${num}e^{${a}x}}{${den}} = ${ansLatex}`,
    ],
  };
}

function genTier2ProductChainDeriv(rng: () => number): BossMathTask {
  // f(x) = (x + c) * e^(ax), evaluate f'(0) = 1 + a*c
  const a = randInt(2, 4, rng);
  const c = randInt(1, 4, rng);
  const ans = 1 + a * c;
  // Classic mistake: forgetting product rule or forgetting inner derivative a
  const forgetInner = 1 + c;
  const forgetFirst = a * c;
  const multMistake = a * (c + 1);

  return {
    id: `t2_prod_${a}_${c}`,
    tier: 2,
    discipline: 'analysis',
    topic: 'ableitungen',
    diagnosticTag: 'Produkt- & Kettenregel',
    categoryBadge: 'Klausur · Ableitung',
    prompt: "Berechne f'(0) mit Produkt- und Kettenregel:",
    formulaLatex: `f(x) = (x + ${c})\\cdot e^{${a}x}`,
    options: buildNumericOpts(ans, [forgetInner, forgetFirst, multMistake], rng),
    explanationText: `f'(x) = 1·e^(${a}x) + (x+${c})·${a}e^(${a}x) → bei x = 0 genau 1 + ${a}·${c} = ${ans}.`,
    solutionSteps: [
      `f'(x) = 1\\cdot e^{${a}x} + (x+${c})\\cdot ${a}e^{${a}x}`,
      `f'(0) = 1 + ${c}\\cdot ${a} = ${ans}`,
    ],
  };
}

function genTier2Extrema(rng: () => number): BossMathTask {
  // f(x) = x^3 - 3 a^2 x -> f'(x) = 3(x^2 - a^2) = 0 -> x = +- a; f''(x) = 6x -> local min at x = +a
  const a = randInt(1, 4, rng);
  const coeff = 3 * a * a;
  return {
    id: `t2_ext_${a}`,
    tier: 2,
    discipline: 'analysis',
    topic: 'extrema',
    diagnosticTag: 'Lokale Extrema',
    categoryBadge: 'Klausur · Kurvendiskussion',
    prompt: 'An welcher Stelle x₀ hat f ein striktes lokales MINIMUM?',
    formulaLatex: `f(x) = x^3 - ${coeff}x`,
    options: buildNumericOpts(a, [-a, 0, a * a], rng),
    explanationText: `f'(x) = 3x² − ${coeff} = 0 ⇒ x = ±${a}. Da f''(${a}) = ${6 * a} > 0, liegt das Minimum bei x = ${a}.`,
    solutionSteps: [
      `f'(x) = 3x^2 - ${coeff} = 0 \\implies x = \\pm ${a}`,
      `f''(x) = 6x \\implies f''(${a}) = ${6 * a} > 0 \\text{ (lokales Minimum)}`,
    ],
  };
}

function genTier2RatioTest(rng: () => number): BossMathTask {
  // sum n^2 / k^n -> ratio limit = 1/k < 1 -> converges
  const k = randInt(2, 5, rng);
  return {
    id: `t2_ratio_${k}`,
    tier: 2,
    discipline: 'analysis',
    topic: 'reihen',
    diagnosticTag: 'Quotientenkriterium',
    categoryBadge: 'Klausur · Reihen',
    prompt: 'Welchen Grenzwert liefert das Quotientenkriterium q = lim |a_{n+1}/a_n|?',
    formulaLatex: `\\sum_{n=1}^{\\infty} \\frac{n^2}{${k}^n}`,
    options: buildTextOpts(
      `q = \\frac{1}{${k}} < 1 \\text{ (konvergiert)}`,
      [
        `q = ${k} > 1 \\text{ (divergiert)}`,
        'q = 1 \\text{ (keine Aussage)}',
        `q = \\frac{2}{${k}}`,
      ],
      rng,
    ),
    explanationText: `((n+1)/n)² → 1 und ${k}^n / ${k}^(n+1) = 1/${k}, also q = 1/${k} < 1 (absolut konvergent).`,
    solutionSteps: [
      `\\left|\\frac{a_{n+1}}{a_n}\\right| = \\left(\\frac{n+1}{n}\\right)^2 \\cdot \\frac{1}{${k}}`,
      `\\lim_{n\\to\\infty} = 1^2 \\cdot \\frac{1}{${k}} = \\frac{1}{${k}} < 1 \\implies \\text{konvergent}`,
    ],
  };
}

// ═════════════════════════════════════════════════════════════════════════════
// STUFE 3 (HENKERSCHLAG): ALL-IN KLAUSUR-FALLEN (PARAMETER, FEHLERSUCHE, GEGENBEISPIEL)
// ═════════════════════════════════════════════════════════════════════════════

function genTier3ParamSingular(rng: () => number): BossMathTask {
  // [[1, k, 0], [k, a, 1], [0, 1, 1]] -> det = 1*(a - 1) - k*(k - 0) = a - 1 - k^2 = 0 => a = k^2 + 1
  const k = randInt(1, 3, rng);
  const ans = k * k + 1;
  return {
    id: `t3_param_sing_${k}`,
    tier: 3,
    discipline: 'linalg',
    topic: 'determinanten',
    diagnosticTag: 'Parameter-Determinante',
    categoryBadge: 'Klausur-Falle · Parameter',
    prompt: 'Für welches a ∈ ℝ ist die Matrix A(a) NICHT invertierbar (singulär)?',
    formulaLatex: `A(a) = \\begin{pmatrix} 1 & ${k} & 0 \\\\ ${k} & a & 1 \\\\ 0 & 1 & 1 \\end{pmatrix}`,
    options: buildNumericOpts(ans, [k * k, k * k - 1, -(k * k + 1)], rng),
    explanationText: `det(A) = (a − 1) − ${k}² = 0 ⇔ a = ${ans}.`,
    solutionSteps: [
      `\\det(A) = 1\\cdot(a\\cdot 1 - 1\\cdot 1) - ${k}\\cdot(${k}\\cdot 1 - 0) = a - 1 - ${k * k}`,
      `\\det(A) = 0 \\iff a = ${k * k} + 1 = ${ans}`,
    ],
  };
}

function genTier3ParamContinuity(rng: () => number): BossMathTask {
  // f(x) = x^2 + a*x (x <= c),  2*x + b (x > c) -> c^2 + a*c = 2*c + b => a = (2c + b - c^2) / c
  const c = randInt(1, 3, rng);
  const ans = randInt(-2, 4, rng);
  const b = c * c + ans * c - 2 * c;
  const bStr = b >= 0 ? `+ ${b}` : `- ${Math.abs(b)}`;
  return {
    id: `t3_param_cont_${c}_${ans}`,
    tier: 3,
    discipline: 'analysis',
    topic: 'stetigkeit',
    diagnosticTag: 'Parameter-Stetigkeit',
    categoryBadge: 'Klausur-Falle · Parameter',
    prompt: `Für welches a ∈ ℝ ist f stetig an der Nahtstelle x₀ = ${c}?`,
    formulaLatex: `f(x) = \\begin{cases} x^2 + ax & x \\le ${c} \\\\ 2x ${bStr} & x > ${c} \\end{cases}`,
    options: buildNumericOpts(ans, [ans + 2, -ans, ans - c], rng),
    explanationText: `Links- und rechtsseitiger Grenzwert bei x₀ = ${c} gleichsetzen liefert a = ${ans}.`,
    solutionSteps: [
      `\\lim_{x\\to ${c}^-} f(x) = ${c * c} + ${c}a, \\quad \\lim_{x\\to ${c}^+} f(x) = ${2 * c + b}`,
      `${c * c} + ${c}a = ${2 * c + b} \\implies ${c}a = ${2 * c + b - c * c} \\implies a = ${ans}`,
    ],
  };
}

const TIER3_STATIC_TRAPS: StaticTaskSpec[] = [
  {
    id: 't3_bug_det_sum',
    tier: 3,
    discipline: 'linalg',
    topic: 'determinanten',
    diagnosticTag: 'Fehlersuche · Determinante',
    categoryBadge: 'Klausur-Falle · Fehlersuche',
    prompt: 'Finde exakt die Zeile mit dem mathematischen Fehler:',
    formulaLatex: 'A = I_2,\\; B = -I_2 \\implies \\det(A+B) = \\,?',
    proofLines: [
      '\\text{Z1: } \\det(I_2) = 1 \\text{ und } \\det(-I_2) = (-1)^2 = 1',
      '\\text{Z2: } \\det(A + B) = \\det(A) + \\det(B)',
      '\\text{Z3: } \\det(A + B) = 1 + 1 = 2',
      '\\text{Z4: } \\text{Also ist } A + B \\text{ invertierbar.}',
    ],
    correctLatex: '\\text{Zeile 2 (det ist nicht additiv!)}',
    wrongLatex: [
      '\\text{Zeile 1 } (\\det(-I_2) = -1)',
      '\\text{Zeile 3 (Rechenfehler)}',
      '\\text{Kein Fehler}',
    ],
    explanationText: 'Die Determinante ist NICHT linear/additiv! A + B = 0 hat det = 0, nicht 2.',
    solutionSteps: [
      '\\text{Im Allgemeinen gilt } \\det(A+B) \\neq \\det(A)+\\det(B)',
      '\\text{Hier ist } A+B = I_2 - I_2 = 0 \\implies \\det(A+B) = 0',
    ],
  },
  {
    id: 't3_bug_lhopital',
    tier: 3,
    discipline: 'analysis',
    topic: 'ableitungen',
    diagnosticTag: "Fehlersuche · L'Hôpital",
    categoryBadge: 'Klausur-Falle · Fehlersuche',
    prompt: 'In welcher Zeile passiert der fatale Klausur-Fehler?',
    formulaLatex: 'L = \\lim_{x\\to 0} \\frac{x^2 + x}{x^2 + 2x}',
    proofLines: [
      '\\text{Z1: } \\text{Einsetzen von } x=0 \\text{ liefert } \\frac{0}{0}.',
      '\\text{Z2: } \\text{L\'Hôpital: } L = \\lim_{x\\to 0} \\frac{2x + 1}{2x + 2}',
      '\\text{Z3: } \\text{Nochmals L\'Hôpital: } L = \\lim_{x\\to 0} \\frac{2}{2}',
      '\\text{Z4: } \\text{Somit folgt } L = 1.',
    ],
    correctLatex: '\\text{Zeile 3 (kein } 0/0 \\text{ mehr!)}',
    wrongLatex: [
      '\\text{Zeile 1 (kein } 0/0\\text{)}',
      '\\text{Zeile 2 (falsch abgeleitet)}',
      '\\text{Kein Fehler (L = 1)}',
    ],
    explanationText: 'Nach Zeile 2 ist der Ausdruck bereits 1/2 (kein 0/0 mehr!). Nochmaliges L’Hôpital ist verboten.',
    solutionSteps: [
      '\\text{In Z2 liefert } x=0 \\text{ direkt } \\frac{0+1}{0+2} = \\frac{1}{2}',
      '\\text{Z3 wendet L\'Hôpital unerlaubt auf } \\frac{1}{2} \\text{ an!}',
    ],
  },
  {
    id: 't3_bug_div_zero',
    tier: 3,
    discipline: 'linalg',
    topic: 'matrizen',
    diagnosticTag: 'Fehlersuche · Matrizen',
    categoryBadge: 'Klausur-Falle · Fehlersuche',
    prompt: 'Wo steckt der logische Fehler in diesem „Beweis“?',
    formulaLatex: '\\text{Behauptung: } A B = A C \\implies B = C',
    proofLines: [
      '\\text{Z1: } A B = A C \\iff A B - A C = 0',
      '\\text{Z2: } A(B - C) = 0',
      '\\text{Z3: } \\text{Da } A \\neq 0, \\text{ folgt } B - C = 0',
      '\\text{Z4: } \\text{Also gilt } B = C.',
    ],
    correctLatex: '\\text{Zeile 3 (Nullteiler bei Matrizen!)}',
    wrongLatex: [
      '\\text{Zeile 1 (Subtraktion ungültig)}',
      '\\text{Zeile 2 (Distributivgesetz falsch)}',
      '\\text{Kein Fehler}',
    ],
    explanationText: 'Der Matrizenring hat Nullteiler! A(B−C) = 0 impliziert nur dann B = C, wenn A invertierbar ist.',
    solutionSteps: [
      'A \\neq 0 \\text{ genügt nicht — nur für } \\det(A) \\neq 0 \\text{ darf man } A^{-1} \\text{ anwenden}',
      '\\text{Gegenbeispiel: } A=\\begin{pmatrix}1&0\\\\0&0\\end{pmatrix},\\; B-C=\\begin{pmatrix}0&0\\\\1&0\\end{pmatrix} \\implies A(B-C)=0',
    ],
  },
  {
    id: 't3_counter_nilpotent',
    tier: 3,
    discipline: 'linalg',
    topic: 'matrizen',
    diagnosticTag: 'Gegenbeispiel · Nilpotent',
    categoryBadge: 'Klausur-Falle · Gegenbeispiel',
    prompt: 'Welche Matrix WIDERLEGT die Aussage „A² = 0 ⇒ A = 0“?',
    formulaLatex: 'A \\neq 0 \\quad \\text{mit} \\quad A^2 = 0',
    correctLatex: '\\begin{pmatrix} 0 & 1 \\\\ 0 & 0 \\end{pmatrix}',
    wrongLatex: [
      '\\begin{pmatrix} 1 & 0 \\\\ 0 & 0 \\end{pmatrix}',
      '\\begin{pmatrix} 0 & 1 \\\\ 1 & 0 \\end{pmatrix}',
      '\\begin{pmatrix} 1 & 1 \\\\ 1 & 1 \\end{pmatrix}',
    ],
    explanationText: 'Eine strikte obere Dreiecksmatrix mit 0 auf der Diagonale ist nilpotent: A ≠ 0, aber A² = 0.',
    solutionSteps: [
      '\\begin{pmatrix}0&1\\\\0&0\\end{pmatrix}\\begin{pmatrix}0&1\\\\0&0\\end{pmatrix} = \\begin{pmatrix}0&0\\\\0&0\\end{pmatrix}',
      '\\text{Alle anderen Optionen erfüllen } A^2 \\neq 0',
    ],
  },
  {
    id: 't3_counter_cont_diff',
    tier: 3,
    discipline: 'analysis',
    topic: 'stetigkeit',
    diagnosticTag: 'Gegenbeispiel · Stetig/Diffbar',
    categoryBadge: 'Klausur-Falle · Gegenbeispiel',
    prompt: 'Welche Funktion ist überall stetig, aber an x = 0 NICHT differenzierbar?',
    formulaLatex: 'f \\in C(\\mathbb{R}), \\quad f\'(0) \\text{ existiert nicht}',
    correctLatex: 'f(x) = |x|',
    wrongLatex: [
      'f(x) = x|x|',
      'f(x) = x^2',
      'f(x) = \\frac{1}{x}',
    ],
    explanationText: '|x| hat bei x = 0 einen Knick (links −1, rechts +1). Achtung: x|x| IST bei 0 differenzierbar (Ableitung 0)!',
    solutionSteps: [
      '\\lim_{h\\to 0^+} \\frac{|h|}{h} = +1 \\neq -1 = \\lim_{h\\to 0^-} \\frac{|h|}{h}',
      '\\text{Bei } x|x| \\text{ ist } \\frac{h|h|}{h} = |h| \\to 0 \\text{ (also diffbar!)}',
    ],
  },
];

function hydrateStatic(spec: StaticTaskSpec, rng: () => number): BossMathTask {
  return {
    id: spec.id,
    tier: spec.tier,
    discipline: spec.discipline,
    topic: spec.topic,
    diagnosticTag: spec.diagnosticTag,
    categoryBadge: spec.categoryBadge,
    prompt: spec.prompt,
    formulaLatex: spec.formulaLatex,
    proofLines: spec.proofLines,
    options: buildTextOpts(spec.correctLatex, spec.wrongLatex, rng),
    explanationText: spec.explanationText,
    solutionSteps: spec.solutionSteps,
  };
}

/**
 * Generates a deterministic, exam-grade university math problem for the given
 * Risk/Reward stance tier (1 = Schildstoß, 2 = Schwerthieb, 3 = Henkerschlag)
 * and boss discipline filter ('linalg' | 'analysis' | 'mixed').
 */
export function generateBossMathTask(
  tier: BossMathTier,
  discipline: BossDisciplineFilter = 'mixed',
  preferredTag?: string,
  rng: () => number = Math.random,
): BossMathTask {
  const matchesDisc = (d: 'linalg' | 'analysis') =>
    discipline === 'mixed' || d === discipline;

  // If a specific Grimoire weakness tag is requested, try matching directly
  if (preferredTag) {
    const lower = preferredTag.toLowerCase();
    const staticMatch = [...TIER1_CONCEPT_BANK, ...TIER3_STATIC_TRAPS].find((s) =>
      s.diagnosticTag.toLowerCase().includes(lower),
    );
    if (staticMatch) return hydrateStatic(staticMatch, rng);
    if (lower.includes('3×3') || lower.includes('det')) return genTier2Det3x3(rng);
    if (lower.includes('eigen')) return genTier2Eigenvalues(rng);
    if (lower.includes('rang') || lower.includes('kern')) return genTier2RankKernel(rng);
    if (lower.includes('hôpital')) return genTier2LhopitalDouble(rng);
    if (lower.includes('produkt') || lower.includes('ketten')) return genTier2ProductChainDeriv(rng);
    if (lower.includes('extrem')) return genTier2Extrema(rng);
    if (lower.includes('quotient') || lower.includes('reihe')) return genTier2RatioTest(rng);
    if (lower.includes('stetig')) return genTier3ParamContinuity(rng);
  }

  if (tier === 1) {
    const pool = TIER1_CONCEPT_BANK.filter((t) => matchesDisc(t.discipline));
    return hydrateStatic(pick(pool.length > 0 ? pool : TIER1_CONCEPT_BANK, rng), rng);
  }

  if (tier === 2) {
    const linGens = [genTier2Det3x3, genTier2Eigenvalues, genTier2RankKernel];
    const anaGens = [
      genTier2LhopitalDouble,
      genTier2ProductChainDeriv,
      genTier2Extrema,
      genTier2RatioTest,
    ];
    const pool =
      discipline === 'linalg'
        ? linGens
        : discipline === 'analysis'
          ? anaGens
          : [...linGens, ...anaGens];
    return pick(pool, rng)(rng);
  }

  // Tier 3: All-In Klausur-Fallen (Parameter, Fehlersuche, Gegenbeispiel)
  const tier3Generators: Array<() => BossMathTask> = [];
  if (matchesDisc('linalg')) {
    tier3Generators.push(() => genTier3ParamSingular(rng));
  }
  if (matchesDisc('analysis')) {
    tier3Generators.push(() => genTier3ParamContinuity(rng));
  }
  for (const trap of TIER3_STATIC_TRAPS) {
    if (matchesDisc(trap.discipline)) {
      tier3Generators.push(() => hydrateStatic(trap, rng));
    }
  }
  return pick(tier3Generators, rng)();
}
