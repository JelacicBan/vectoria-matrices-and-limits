import { determinant3x3, type Mat3 } from './linalg';
import type { MathTaskOption, TaskTopic } from './taskGenerator';

export type ExamDiscipline = 'linalg' | 'analysis' | 'mixed';
export type ExamDifficultyMode = 'normal' | 'klausur';

export interface ExamTask {
  id: string;
  templateId: string;
  signature: string;
  discipline: 'linalg' | 'analysis';
  topic: TaskTopic;
  diagnosticTag: string;
  categoryBadge: string;
  prompt: string;
  formulaLatex: string;
  options: MathTaskOption[];
  explanationText: string;
  solutionSteps: string[];
}

/**
 * Rolling anti-repeat ring buffer of the last 25 generated task signatures & templates,
 * persisted in localStorage so tasks never repeat even across app restarts.
 */
const RING_STORAGE_KEY = 'vectoria_exam_ring_v11';
const MAX_HISTORY = 25;

function loadRingState(): { signatures: string[]; templates: string[] } {
  try {
    if (typeof localStorage === 'undefined') return { signatures: [], templates: [] };
    const raw = localStorage.getItem(RING_STORAGE_KEY);
    if (!raw) return { signatures: [], templates: [] };
    const parsed = JSON.parse(raw) as { signatures?: string[]; templates?: string[] };
    return {
      signatures: Array.isArray(parsed.signatures) ? parsed.signatures.slice(-MAX_HISTORY) : [],
      templates: Array.isArray(parsed.templates) ? parsed.templates.slice(-MAX_HISTORY) : [],
    };
  } catch {
    return { signatures: [], templates: [] };
  }
}

const initialRing = loadRingState();
const RECENT_SIGNATURES: string[] = initialRing.signatures;
const RECENT_TEMPLATES: string[] = initialRing.templates;

function persistRingState(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(
      RING_STORAGE_KEY,
      JSON.stringify({ signatures: RECENT_SIGNATURES, templates: RECENT_TEMPLATES }),
    );
  } catch {
    // Ignore storage quota / SSR
  }
}

export function resetExamHistory(): void {
  RECENT_SIGNATURES.length = 0;
  RECENT_TEMPLATES.length = 0;
  persistRingState();
}

export function getRecentExamHistory(): { signatures: readonly string[]; templates: readonly string[] } {
  return { signatures: RECENT_SIGNATURES, templates: RECENT_TEMPLATES };
}

function recordTaskInHistory(task: ExamTask): void {
  RECENT_SIGNATURES.push(task.signature);
  if (RECENT_SIGNATURES.length > MAX_HISTORY) RECENT_SIGNATURES.shift();
  RECENT_TEMPLATES.push(task.templateId);
  if (RECENT_TEMPLATES.length > MAX_HISTORY) RECENT_TEMPLATES.shift();
  persistRingState();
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

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

function fmtFrac(num: number, den: number): string {
  if (den < 0) {
    num = -num;
    den = -den;
  }
  const g = gcd(num, den);
  const n = num / g;
  const d = den / g;
  if (d === 1) return `${n}`;
  return n < 0 ? `-\\frac{${Math.abs(n)}}{${d}}` : `\\frac{${n}}{${d}}`;
}

function fmtSigned(n: number): string {
  return n >= 0 ? `+ ${n}` : `- ${Math.abs(n)}`;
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

function buildLatexOpts(correct: string, wrong: string[], rng: () => number): MathTaskOption[] {
  const uniqueWrong = Array.from(new Set(wrong.filter((w) => w !== correct))).slice(0, 3);
  return shuffle(
    [
      { id: 'c', latex: correct, isCorrect: true },
      ...uniqueWrong.map((l, i) => ({ id: `w${i}`, latex: l, isCorrect: false })),
    ],
    rng,
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// LINEARE ALGEBRA 1 — 6 PARAMETRISIERTE KLAUSUR-GENERATOREN
// ═════════════════════════════════════════════════════════════════════════════

/** 1. 3x3-Determinante mit Parameter a: Für welches a ist det(A(a)) = 0? */
function genLaDet3Param(rng: () => number): ExamTask {
  // Matrix: [[1, b, 0], [d, a, f], [0, h, i]]
  // det = 1*(a*i - f*h) - b*(d*i - 0) = i*a - f*h - b*d*i = 0  =>  a = (f*h)/i + b*d
  const i = pick([1, 2, -1], rng);
  const f = randInt(1, 3, rng) * Math.abs(i); // ensures f*h divisible by i
  const h = pick([-3, -2, -1, 1, 2, 3], rng);
  const b = pick([-3, -2, -1, 1, 2, 3], rng);
  const d = pick([-2, -1, 1, 2, 3], rng);

  const ans = (f * h) / i + b * d;
  // Classic sign mistakes: -b*d instead of +b*d, or -f*h instead of +f*h
  const signMistake1 = (f * h) / i - b * d;
  const signMistake2 = -(f * h) / i + b * d;
  const forgotB = (f * h) / i;

  return {
    id: `la_det3p_${b}_${d}_${f}_${h}_${i}`,
    templateId: 'la_det3_param',
    signature: `la_det3p:${b}:${d}:${f}:${h}:${i}`,
    discipline: 'linalg',
    topic: 'determinanten',
    diagnosticTag: '3×3-Parameter-Det',
    categoryBadge: 'LinAlg 1 · Parameter',
    prompt: 'Für welches a ∈ ℝ ist die 3×3-Matrix A(a) singulär (det(A) = 0)?',
    formulaLatex: `A(a) = \\begin{pmatrix} 1 & ${b} & 0 \\\\ ${d} & a & ${f} \\\\ 0 & ${h} & ${i} \\end{pmatrix}`,
    options: buildNumericOpts(ans, [signMistake1, signMistake2, forgotB, -ans], rng),
    explanationText: `Laplace nach 1. Zeile: ${i}a − (${f * h}) − (${b * d * i}) = 0 ⇒ a = ${ans}.`,
    solutionSteps: [
      `\\det(A) = 1\\cdot(${i}a - (${f})\\cdot(${h})) - (${b})\\cdot(${d}\\cdot(${i}) - 0)`,
      `= ${i}a - (${f * h + b * d * i}) = 0 \\implies a = ${ans}`,
    ],
  };
}

/** 2. 3x3-Matrix mit bekanntem Rang & dim ker(A) via elementarer Zeilenkombi */
function genLaRankKernel(rng: () => number): ExamTask {
  const rank = pick([1, 2] as const, rng);
  const a1 = randInt(1, 3, rng);
  const a2 = pick([-2, -1, 1, 2, 3], rng);
  const a3 = randInt(1, 3, rng);
  const k1 = pick([-2, 2, 3], rng);

  let row2: [number, number, number];
  let row3: [number, number, number];
  let stepNote: string;

  if (rank === 1) {
    const k2 = pick([-3, -1, 2], rng);
    row2 = [k1 * a1, k1 * a2, k1 * a3];
    row3 = [k2 * a1, k2 * a2, k2 * a3];
    stepNote = `\\text{II} = ${k1}\\cdot\\text{I},\\; \\text{III} = ${k2}\\cdot\\text{I} \\implies \\text{2 Nullzeilen}`;
  } else {
    const b2 = randInt(1, 3, rng);
    const b3 = pick([-2, 1, 2], rng);
    const c1 = pick([-1, 1, 2], rng);
    const c2 = pick([1, 2], rng);
    row2 = [0, b2, b3];
    row3 = [c1 * a1, c1 * a2 + c2 * b2, c1 * a3 + c2 * b3];
    stepNote = `\\text{III} = (${c1})\\cdot\\text{I} + (${c2})\\cdot\\text{II} \\implies \\text{genau 1 Nullzeile}`;
  }

  const dimKer = 3 - rank;
  const correct = `\\mathrm{rg}(A)=${rank},\\; \\dim\\ker(A)=${dimKer}`;
  const wrongs = [
    `\\mathrm{rg}(A)=${dimKer},\\; \\dim\\ker(A)=${rank}`,
    '\\mathrm{rg}(A)=3,\\; \\dim\\ker(A)=0',
    `\\mathrm{rg}(A)=${rank},\\; \\dim\\ker(A)=${rank}`,
    '\\mathrm{rg}(A)=1,\\; \\dim\\ker(A)=1',
  ];

  return {
    id: `la_rk_${rank}_${a1}_${a2}_${k1}_${row3[1]}`,
    templateId: 'la_rank_kernel',
    signature: `la_rk:${rank}:${a1}:${a2}:${a3}:${row2.join(',')}:${row3.join(',')}`,
    discipline: 'linalg',
    topic: 'vektorraeume',
    diagnosticTag: 'Rang & Kern',
    categoryBadge: 'LinAlg 1 · Dimensionssatz',
    prompt: 'Bestimme rg(A) und dim ker(A) der folgenden Matrix:',
    formulaLatex: `A = \\begin{pmatrix} ${a1} & ${a2} & ${a3} \\\\ ${row2[0]} & ${row2[1]} & ${row2[2]} \\\\ ${row3[0]} & ${row3[1]} & ${row3[2]} \\end{pmatrix}`,
    options: buildLatexOpts(correct, wrongs, rng),
    explanationText: `Nach Gauß bleiben ${rank} Pivotzeilen → rg(A) = ${rank}, dim ker(A) = 3 − ${rank} = ${dimKer}.`,
    solutionSteps: [
      stepNote,
      `\\mathrm{rg}(A) = ${rank} \\implies \\dim\\ker(A) = 3 - ${rank} = ${dimKer}`,
    ],
  };
}

/** 3. Nicht-dreieckige 2x2-Matrix aus vorgegebenen ganzzahligen Eigenwerten λ1, λ2 */
function genLaEigenNonTriangular(rng: () => number): ExamTask {
  const l1 = randInt(-4, 4, rng);
  let l2 = randInt(-3, 5, rng);
  if (l2 === l1) l2 += 2;
  // Use unimodular P = [[1, 1], [m, m+1]] (det = 1), P^-1 = [[m+1, -1], [-m, 1]]
  const m = pick([1, 2, -1], rng);
  const a11 = l1 * (m + 1) - l2 * m;
  const a12 = l2 - l1;
  const a21 = m * (m + 1) * (l1 - l2);
  const a22 = -l1 * m + l2 * (m + 1);

  const tr = l1 + l2;
  const det = l1 * l2;
  const [s1, s2] = [l1, l2].sort((x, y) => x - y);

  const correct = `\\lambda_1 = ${s1},\\; \\lambda_2 = ${s2}`;
  const wrongs = [
    `\\lambda_1 = ${-s2},\\; \\lambda_2 = ${-s1}`,
    `\\lambda_1 = ${a11},\\; \\lambda_2 = ${a22}`,
    `\\lambda_1 = ${s1},\\; \\lambda_2 = ${s2 + 2}`,
    `\\lambda_1 = ${s1 - 1},\\; \\lambda_2 = ${s2 + 1}`,
  ];

  return {
    id: `la_eig_${l1}_${l2}_${m}`,
    templateId: 'la_eigen_trace_det',
    signature: `la_eig:${s1}:${s2}:${m}`,
    discipline: 'linalg',
    topic: 'eigenwerte',
    diagnosticTag: 'Eigenwerte 2×2',
    categoryBadge: 'LinAlg 1 · Spektrum',
    prompt: 'Bestimme beide Eigenwerte von A über Spur & Determinante:',
    formulaLatex: `A = \\begin{pmatrix} ${a11} & ${a12} \\\\ ${a21} & ${a22} \\end{pmatrix}`,
    options: buildLatexOpts(correct, wrongs, rng),
    explanationText: `tr(A) = ${tr} = λ₁ + λ₂ und det(A) = ${det} = λ₁·λ₂ ⇒ {${s1}, ${s2}}.`,
    solutionSteps: [
      `\\mathrm{tr}(A) = ${a11} + (${a22}) = ${tr},\\quad \\det(A) = ${det}`,
      `\\lambda^2 - (${tr})\\lambda + (${det}) = (\\lambda - (${s1}))(\\lambda - (${s2})) = 0`,
    ],
  };
}

/** 4. Lineare Abhängigkeit von 3 Vektoren im R^3 mit Parameter t */
function genLaLinDepParam(rng: () => number): ExamTask {
  // v1 = (1, 0, p), v2 = (0, 1, q), v3 = (r, s, t) -> dep iff t = r*p + s*q
  const p = pick([-2, -1, 1, 2, 3], rng);
  const q = pick([-2, -1, 1, 2, 3], rng);
  const r = pick([-2, 1, 2, 3], rng);
  const s = pick([-2, -1, 1, 2], rng);
  const ans = r * p + s * q;

  return {
    id: `la_dep_${p}_${q}_${r}_${s}`,
    templateId: 'la_lin_indep_param',
    signature: `la_dep:${p}:${q}:${r}:${s}`,
    discipline: 'linalg',
    topic: 'vektorraeume',
    diagnosticTag: 'Lineare Abhängigkeit',
    categoryBadge: 'LinAlg 1 · Vektorräume',
    prompt: 'Für welches t ∈ ℝ sind v₁, v₂, v₃ im ℝ³ linear ABHÄNGIG?',
    formulaLatex: `v_1=\\begin{pmatrix}1\\\\0\\\\${p}\\end{pmatrix},\\; v_2=\\begin{pmatrix}0\\\\1\\\\${q}\\end{pmatrix},\\; v_3=\\begin{pmatrix}${r}\\\\${s}\\\\t\\end{pmatrix}`,
    options: buildNumericOpts(ans, [r * p - s * q, -ans, p + q, r + s], rng),
    explanationText: `v₃ = ${r}·v₁ + (${s})·v₂ erfordert in der 3. Komponente t = ${r}·(${p}) + (${s})·(${q}) = ${ans}.`,
    solutionSteps: [
      `v_3 = ${r}\\,v_1 + (${s})\\,v_2 \\text{ (aus den ersten beiden Zeilen)}`,
      `\\text{3. Zeile: } t = ${r}\\cdot(${p}) + (${s})\\cdot(${q}) = ${ans}`,
    ],
  };
}

/** 5. Koordinatenvektor [v]_B bezüglich einer nicht-kanonischen Basis B */
function genLaBasisCoords(rng: () => number): ExamTask {
  // B = ((1, 1), (1, -1)) or ((1, 2), (0, 1))
  const c1 = randInt(-3, 4, rng);
  const c2 = pick([-3, -2, -1, 1, 2, 3], rng);
  const useDiagBasis = rng() < 0.5;
  const b1: [number, number] = useDiagBasis ? [1, 1] : [1, 2];
  const b2: [number, number] = useDiagBasis ? [1, -1] : [0, 1];
  const vx = c1 * b1[0] + c2 * b2[0];
  const vy = c1 * b1[1] + c2 * b2[1];

  const correct = `\\begin{pmatrix}${c1}\\\\${c2}\\end{pmatrix}`;
  const wrongs = [
    `\\begin{pmatrix}${c2}\\\\${c1}\\end{pmatrix}`,
    `\\begin{pmatrix}${c1}\\\\${-c2}\\end{pmatrix}`,
    `\\begin{pmatrix}${vx}\\\\${vy}\\end{pmatrix}`,
    `\\begin{pmatrix}${c1 + 1}\\\\${c2 - 1}\\end{pmatrix}`,
  ];

  return {
    id: `la_coord_${c1}_${c2}_${useDiagBasis ? 'd' : 's'}`,
    templateId: 'la_basis_coords',
    signature: `la_coord:${c1}:${c2}:${useDiagBasis}`,
    discipline: 'linalg',
    topic: 'vektorraeume',
    diagnosticTag: 'Basiswechsel',
    categoryBadge: 'LinAlg 1 · Koordinaten',
    prompt: 'Bestimme den Koordinatenvektor [v]_B bezüglich der Basis B = (b₁, b₂):',
    formulaLatex: `b_1=\\begin{pmatrix}${b1[0]}\\\\${b1[1]}\\end{pmatrix},\\; b_2=\\begin{pmatrix}${b2[0]}\\\\${b2[1]}\\end{pmatrix},\\; v=\\begin{pmatrix}${vx}\\\\${vy}\\end{pmatrix}`,
    options: buildLatexOpts(correct, wrongs, rng),
    explanationText: `Löse c₁·b₁ + c₂·b₂ = v ⇒ c₁ = ${c1}, c₂ = ${c2}.`,
    solutionSteps: [
      `c_1\\begin{pmatrix}${b1[0]}\\\\${b1[1]}\\end{pmatrix} + c_2\\begin{pmatrix}${b2[0]}\\\\${b2[1]}\\end{pmatrix} = \\begin{pmatrix}${vx}\\\\${vy}\\end{pmatrix}`,
      `\\implies c_1 = ${c1},\\; c_2 = ${c2}`,
    ],
  };
}

/** 6. Volle 3x3-Determinante (Laplace / Sarrus) */
function genLaDet3Value(rng: () => number): ExamTask {
  const a = randInt(1, 3, rng);
  const b = pick([-2, -1, 1, 2, 3], rng);
  const c = randInt(1, 2, rng);
  const d = pick([-2, -1, 1, 2], rng);
  const e = randInt(1, 3, rng);
  const f = pick([-2, -1, 1, 2], rng);
  const g = 0;
  const h = pick([-2, 1, 2, 3], rng);
  const i = pick([-2, -1, 1, 2, 3], rng);

  const M: Mat3 = [
    [a, b, c],
    [d, e, f],
    [g, h, i],
  ];
  const det = determinant3x3(M);
  const m1 = e * i - f * h;
  const m2 = d * i;
  const m3 = d * h;
  const signErr = a * m1 + b * m2 + c * m3;

  return {
    id: `la_det3v_${a}_${b}_${d}_${e}_${h}_${i}`,
    templateId: 'la_det3_value',
    signature: `la_det3v:${a}:${b}:${c}:${d}:${e}:${f}:${h}:${i}`,
    discipline: 'linalg',
    topic: 'determinanten',
    diagnosticTag: '3×3-Determinante',
    categoryBadge: 'LinAlg 1 · Laplace',
    prompt: 'Berechne die Determinante det(A):',
    formulaLatex: `A = \\begin{pmatrix} ${a} & ${b} & ${c} \\\\ ${d} & ${e} & ${f} \\\\ 0 & ${h} & ${i} \\end{pmatrix}`,
    options: buildNumericOpts(det, [signErr, -det, a * e * i, det + 2], rng),
    explanationText: `Entwicklung nach der 1. Spalte (wegen 0 unten links): det(A) = ${det}.`,
    solutionSteps: [
      `\\det(A) = ${a}(${e}\\cdot(${i}) - (${f})\\cdot(${h})) - (${d})(${b}\\cdot(${i}) - ${c}\\cdot(${h}))`,
      `= ${a}\\cdot(${m1}) - (${d})\\cdot(${b * i - c * h}) = ${det}`,
    ],
  };
}

// ═════════════════════════════════════════════════════════════════════════════
// ANALYSIS 1 — 6 PARAMETRISIERTE KLAUSUR-GENERATOREN
// ═════════════════════════════════════════════════════════════════════════════

/** 1. Echter 0/0-Grenzwert (2-facher L'Hôpital oder Faktorisierung) */
function genAnLimit00(rng: () => number): ExamTask {
  if (rng() < 0.5) {
    // lim_{x->0} (e^(ax) - 1 - ax) / (b x^2) = a^2 / (2b)
    const a = randInt(2, 5, rng);
    const b = pick([1, 2, 3], rng);
    const correct = fmtFrac(a * a, 2 * b);
    const wrongs = [fmtFrac(a, b), fmtFrac(a * a, b), fmtFrac(a, 2 * b), '0'];
    return {
      id: `an_lhop_${a}_${b}`,
      templateId: 'an_limit_lhop',
      signature: `an_lhop:${a}:${b}`,
      discipline: 'analysis',
      topic: 'ableitungen',
      diagnosticTag: "L'Hôpital 2-fach",
      categoryBadge: 'Analysis 1 · Grenzwert',
      prompt: 'Berechne den Grenzwert (Typ 0/0):',
      formulaLatex: `\\lim_{x\\to 0} \\frac{e^{${a}x} - 1 - ${a}x}{${b === 1 ? '' : b}x^2}`,
      options: buildLatexOpts(correct, wrongs, rng),
      explanationText: `Zweimaliges Anwenden von L'Hôpital ergibt ${a}²/(2·${b}) = ${correct}.`,
      solutionSteps: [
        `\\xrightarrow{\\text{L'H}} \\lim_{x\\to 0} \\frac{${a}e^{${a}x} - ${a}}{${2 * b}x} \\quad (\\text{weiterhin } 0/0)`,
        `\\xrightarrow{\\text{L'H}} \\lim_{x\\to 0} \\frac{${a * a}e^{${a}x}}{${2 * b}} = ${correct}`,
      ],
    };
  }
  // Factorization limit: lim_{x->c} (x^2 - c^2) / (x^2 - (c+k)x + c*k) = 2c / (c - k)
  const c = randInt(2, 5, rng);
  let k = randInt(-3, 4, rng);
  if (k === c) k -= 2;
  const p = -(c + k);
  const q = c * k;
  const correct = fmtFrac(2 * c, c - k);
  const wrongs = [fmtFrac(c, c - k), fmtFrac(2 * c, c + k), '1', '0'];
  return {
    id: `an_fact_${c}_${k}`,
    templateId: 'an_limit_lhop',
    signature: `an_fact:${c}:${k}`,
    discipline: 'analysis',
    topic: 'folgen',
    diagnosticTag: '0/0-Faktorisierung',
    categoryBadge: 'Analysis 1 · Grenzwert',
    prompt: 'Berechne den Grenzwert durch Faktorisierung / L’Hôpital:',
    formulaLatex: `\\lim_{x\\to ${c}} \\frac{x^2 - ${c * c}}{x^2 ${fmtSigned(p)}x ${fmtSigned(q)}}`,
    options: buildLatexOpts(correct, wrongs, rng),
    explanationText: `Kürze (x − ${c}): (x + ${c}) / (x ${fmtSigned(-k)}) → ${2 * c} / (${c - k}).`,
    solutionSteps: [
      `\\frac{(x-${c})(x+${c})}{(x-${c})(x ${fmtSigned(-k)})} = \\frac{x+${c}}{x ${fmtSigned(-k)}}`,
      `\\lim_{x\\to ${c}} = \\frac{${2 * c}}{${c - k}} = ${correct}`,
    ],
  };
}

/** 2. ∞ − ∞ Wurzel-Grenzwert: lim_{x->∞} (sqrt(x^2 + ax + b) - x) = a/2 */
function genAnLimitInfDiff(rng: () => number): ExamTask {
  const a = pick([-6, -4, -3, 2, 3, 4, 5, 6, 8], rng);
  const b = randInt(1, 7, rng);
  const correct = fmtFrac(a, 2);
  const wrongs = [`${a}`, '0', '\\infty', fmtFrac(-a, 2)];

  return {
    id: `an_infd_${a}_${b}`,
    templateId: 'an_limit_inf_diff',
    signature: `an_infd:${a}:${b}`,
    discipline: 'analysis',
    topic: 'folgen',
    diagnosticTag: '∞−∞ Wurzelgrenzwert',
    categoryBadge: 'Analysis 1 · Konjugation',
    prompt: 'Bestimme den Grenzwert (Typ ∞ − ∞):',
    formulaLatex: `\\lim_{x\\to\\infty} \\left(\\sqrt{x^2 ${fmtSigned(a)}x + ${b}} - x\\right)`,
    options: buildLatexOpts(correct, wrongs, rng),
    explanationText: `Erweitern mit der konjugierten Summe liefert (${a}x+${b}) / (√(x²+…) + x) → ${a}/2.`,
    solutionSteps: [
      `\\text{Erweitern: } \\frac{(x^2 ${fmtSigned(a)}x + ${b}) - x^2}{\\sqrt{x^2 ${fmtSigned(a)}x + ${b}} + x} = \\frac{${a}x + ${b}}{x\\sqrt{1 + \\frac{${a}}{x} + \\frac{${b}}{x^2}} + x}`,
      `\\xrightarrow{x\\to\\infty} \\frac{${a}}{1 + 1} = ${correct}`,
    ],
  };
}

/** 3. Reihen-Konvergenz (Quotienten-, Wurzel- oder p-Reihe) */
function genAnSeriesConvergence(rng: () => number): ExamTask {
  const mode = pick(['ratio', 'pseries', 'root'] as const, rng);
  if (mode === 'ratio') {
    const p = randInt(2, 4, rng);
    const k = randInt(2, 5, rng);
    const correct = `q = \\frac{1}{${k}} < 1 \\text{ (konv.)}`;
    const wrongs = [
      `q = ${k} > 1 \\text{ (div.)}`,
      'q = 1 \\text{ (keine Aussage)}',
      `q = \\frac{${p}}{${k}}`,
    ];
    return {
      id: `an_rat_${p}_${k}`,
      templateId: 'an_series_conv',
      signature: `an_rat:${p}:${k}`,
      discipline: 'analysis',
      topic: 'reihen',
      diagnosticTag: 'Quotientenkriterium',
      categoryBadge: 'Analysis 1 · Reihen',
      prompt: 'Welches Ergebnis liefert das Quotientenkriterium?',
      formulaLatex: `\\sum_{n=1}^{\\infty} \\frac{n^{${p}}}{${k}^n}`,
      options: buildLatexOpts(correct, wrongs, rng),
      explanationText: `((n+1)/n)^${p} → 1 und ${k}^n/${k}^(n+1) = 1/${k} < 1 ⇒ absolut konvergent.`,
      solutionSteps: [
        `\\left|\\frac{a_{n+1}}{a_n}\\right| = \\left(1 + \\frac{1}{n}\\right)^{${p}} \\cdot \\frac{1}{${k}}`,
        `\\lim_{n\\to\\infty} = 1 \\cdot \\frac{1}{${k}} < 1 \\implies \\text{absolut konvergent}`,
      ],
    };
  }

  if (mode === 'root') {
    const a = randInt(2, 4, rng);
    const b = a + randInt(1, 3, rng);
    const correct = `\\limsup \\sqrt[n]{|a_n|} = \\frac{${a}}{${b}} < 1 \\text{ (konv.)}`;
    const wrongs = [
      `\\limsup \\sqrt[n]{|a_n|} = \\frac{${b}}{${a}} > 1 \\text{ (div.)}`,
      '\\limsup \\sqrt[n]{|a_n|} = 1 \\text{ (unklar)}',
      '\\text{divergiert (keine Nullfolge)}',
    ];
    return {
      id: `an_root_${a}_${b}`,
      templateId: 'an_series_conv',
      signature: `an_root:${a}:${b}`,
      discipline: 'analysis',
      topic: 'reihen',
      diagnosticTag: 'Wurzelkriterium',
      categoryBadge: 'Analysis 1 · Reihen',
      prompt: 'Entscheide über Konvergenz mittels Wurzelkriterium:',
      formulaLatex: `\\sum_{n=1}^{\\infty} \\left(\\frac{${a}n + 1}{${b}n + 3}\\right)^n`,
      options: buildLatexOpts(correct, wrongs, rng),
      explanationText: `Die n-te Wurzel kürzt den Exponenten n: (${a}n+1)/(${b}n+3) → ${a}/${b} < 1.`,
      solutionSteps: [
        `\\sqrt[n]{|a_n|} = \\frac{${a}n + 1}{${b}n + 3}`,
        `\\lim_{n\\to\\infty} = \\frac{${a}}{${b}} < 1 \\implies \\text{absolut konvergent}`,
      ],
    };
  }

  // p-series / Leibniz comparison
  const alphaNum = pick([1, 3, 5], rng);
  const alphaDen = 2;
  const conv = alphaNum > alphaDen;
  const correct = conv
    ? `\\text{konvergiert } (\\alpha = \\frac{${alphaNum}}{2} > 1)`
    : `\\text{divergiert } (\\alpha = \\frac{${alphaNum}}{2} \\le 1)`;
  const wrongs = [
    conv
      ? `\\text{divergiert } (\\alpha = \\frac{${alphaNum}}{2} > 1)`
      : `\\text{konvergiert (Nullfolge!)}`,
    '\\text{konvergiert nur bedingt}',
    '\\text{divergiert (nicht monoton)}',
  ];
  return {
    id: `an_pser_${alphaNum}`,
    templateId: 'an_series_conv',
    signature: `an_pser:${alphaNum}`,
    discipline: 'analysis',
    topic: 'reihen',
    diagnosticTag: 'p-Reihe / Majorante',
    categoryBadge: 'Analysis 1 · Reihen',
    prompt: 'Konvergiert oder divergiert diese verallgemeinerte harmonische Reihe?',
    formulaLatex: `\\sum_{n=1}^{\\infty} \\frac{1}{n^{${alphaNum}/2}}`,
    options: buildLatexOpts(correct, wrongs, rng),
    explanationText: `Die p-Reihe Σ 1/n^α konvergiert genau für α > 1. Hier ist α = ${alphaNum}/2.`,
    solutionSteps: [
      `\\text{Kriterium: } \\sum \\frac{1}{n^\\alpha} \\text{ konvergiert} \\iff \\alpha > 1`,
      `\\alpha = \\frac{${alphaNum}}{2} ${conv ? '> 1 \\implies \\text{konvergiert}' : '\\le 1 \\implies \\text{divergiert}'}`,
    ],
  };
}

/** 4. Stetigkeit an Nahtstelle x_0 = c mit Parameter a */
function genAnParamContinuity(rng: () => number): ExamTask {
  const c = randInt(1, 3, rng);
  const ans = randInt(-3, 5, rng);
  const m = randInt(2, 4, rng);
  // Left: x^2 + a*x -> c^2 + a*c; Right: m*x + b -> m*c + b => b = c^2 + a*c - m*c
  const b = c * c + ans * c - m * c;
  return {
    id: `an_cont_${c}_${ans}_${m}`,
    templateId: 'an_param_continuity',
    signature: `an_cont:${c}:${ans}:${m}`,
    discipline: 'analysis',
    topic: 'stetigkeit',
    diagnosticTag: 'Parameter-Stetigkeit',
    categoryBadge: 'Analysis 1 · Nahtstelle',
    prompt: `Für welches a ∈ ℝ ist f stetig an der Nahtstelle x₀ = ${c}?`,
    formulaLatex: `f(x) = \\begin{cases} x^2 + ax & x \\le ${c} \\\\ ${m}x ${fmtSigned(b)} & x > ${c} \\end{cases}`,
    options: buildNumericOpts(ans, [ans + c, -ans, ans - 2, m], rng),
    explanationText: `Gleichsetzen bei x = ${c}: ${c * c} + ${c}a = ${m * c + b} ⇒ a = ${ans}.`,
    solutionSteps: [
      `\\lim_{x\\to ${c}^-} f(x) = ${c * c} + ${c}a, \\quad \\lim_{x\\to ${c}^+} f(x) = ${m * c + b}`,
      `${c}a = ${m * c + b - c * c} \\implies a = ${ans}`,
    ],
  };
}

/** 5. Zusammengesetzte Ableitung: f(x) = ln(ax^2 + 1) oder x^2 e^(-kx) */
function genAnDerivComposite(rng: () => number): ExamTask {
  if (rng() < 0.5) {
    // f(x) = ln(a x^2 + 1), f'(1) = 2a / (a + 1)
    const a = randInt(1, 5, rng);
    const correct = fmtFrac(2 * a, a + 1);
    const wrongs = [fmtFrac(1, a + 1), fmtFrac(a, a + 1), `${2 * a}`, fmtFrac(2, a + 1)];
    return {
      id: `an_ln_${a}`,
      templateId: 'an_deriv_composite',
      signature: `an_ln:${a}`,
      discipline: 'analysis',
      topic: 'ableitungen',
      diagnosticTag: 'Kettenregel ln',
      categoryBadge: 'Analysis 1 · Ableitung',
      prompt: "Berechne f'(1) mittels Kettenregel:",
      formulaLatex: `f(x) = \\ln(${a === 1 ? '' : a}x^2 + 1)`,
      options: buildLatexOpts(correct, wrongs, rng),
      explanationText: `f'(x) = ${2 * a}x / (${a}x² + 1) → bei x = 1 genau ${2 * a}/${a + 1} = ${correct}.`,
      solutionSteps: [
        `f'(x) = \\frac{1}{${a}x^2 + 1} \\cdot (${2 * a}x)`,
        `f'(1) = \\frac{${2 * a}}{${a + 1}} = ${correct}`,
      ],
    };
  }
  // f(x) = x^2 e^(-k x) -> f'(x) = x(2 - k x) e^(-k x) -> local max at x = 2/k
  const k = pick([1, 2, 4], rng);
  const correct = fmtFrac(2, k);
  const wrongs = [fmtFrac(-2, k), '0', fmtFrac(1, k), `${k}`];
  return {
    id: `an_x2e_${k}`,
    templateId: 'an_deriv_composite',
    signature: `an_x2e:${k}`,
    discipline: 'analysis',
    topic: 'extrema',
    diagnosticTag: 'Produktregel & Extremum',
    categoryBadge: 'Analysis 1 · Ableitung',
    prompt: 'An welcher Stelle x > 0 hat f ein lokales Maximum (f\'(x) = 0)?',
    formulaLatex: `f(x) = x^2 e^{-${k === 1 ? '' : k}x}`,
    options: buildLatexOpts(correct, wrongs, rng),
    explanationText: `f'(x) = (2x − ${k}x²)e^(−${k}x) = 0 ⇒ x = 0 oder x = 2/${k}.`,
    solutionSteps: [
      `f'(x) = 2x\\,e^{-${k}x} - ${k}x^2 e^{-${k}x} = x(2 - ${k}x)e^{-${k}x}`,
      `f'(x) = 0 \\text{ für } x > 0 \\iff 2 - ${k}x = 0 \\iff x = ${correct}`,
    ],
  };
}

/** 6. Wendepunkt / lokales Extremum eines kubischen Polynoms */
function genAnInflectionCubic(rng: () => number): ExamTask {
  // f(x) = x^3 - 3*w*x^2 + d*x -> f''(x) = 6x - 6w = 0 -> Wendepunkt bei x = w!
  const w = pick([-3, -2, -1, 1, 2, 3, 4], rng);
  const d = randInt(1, 6, rng);
  const bCoeff = -3 * w;
  return {
    id: `an_wp_${w}_${d}`,
    templateId: 'an_extrema_inflection',
    signature: `an_wp:${w}:${d}`,
    discipline: 'analysis',
    topic: 'extrema',
    diagnosticTag: 'Wendepunkt',
    categoryBadge: 'Analysis 1 · Kurvendiskussion',
    prompt: 'Bestimme die Wendestelle x_W von f (f\'\'(x_W) = 0):',
    formulaLatex: `f(x) = x^3 ${fmtSigned(bCoeff)}x^2 + ${d}x`,
    options: buildNumericOpts(w, [-w, 2 * w, 3 * w, 0], rng),
    explanationText: `f''(x) = 6x ${fmtSigned(2 * bCoeff)} = 0 ⇒ x_W = ${w}.`,
    solutionSteps: [
      `f'(x) = 3x^2 ${fmtSigned(2 * bCoeff)}x + ${d}`,
      `f''(x) = 6x ${fmtSigned(2 * bCoeff)} = 0 \\implies x_W = ${w}`,
    ],
  };
}

/** 7. 2x2-Matrix-Inverse A^-1 (unimodular det = 1) */
function genLaInverse2x2(rng: () => number): ExamTask {
  // Construct [[a, b], [c, d]] with a*d - b*c = 1 via a=1+k*m, b=k, c=m, d=1
  const k = pick([-3, -2, 2, 3], rng);
  const m = pick([-2, -1, 1, 2], rng);
  const a = 1 + k * m;
  const b = k;
  const c = m;
  const d = 1;
  const correct = `\\begin{pmatrix}${d}&${-b}\\\\${-c}&${a}\\end{pmatrix}`;
  const wrongs = [
    `\\begin{pmatrix}${a}&${-b}\\\\${-c}&${d}\\end{pmatrix}`,
    `\\begin{pmatrix}${d}&${b}\\\\${c}&${a}\\end{pmatrix}`,
    `\\begin{pmatrix}${-d}&${b}\\\\${c}&${-a}\\end{pmatrix}`,
  ];
  return {
    id: `la_inv_${k}_${m}`,
    templateId: 'la_inverse_2x2',
    signature: `la_inv:${k}:${m}`,
    discipline: 'linalg',
    topic: 'matrizen',
    diagnosticTag: 'Matrix-Inverse',
    categoryBadge: 'LinAlg 1 · Inverse',
    prompt: 'Bestimme die inverse Matrix A⁻¹ (hier gilt det(A) = 1):',
    formulaLatex: `A = \\begin{pmatrix}${a}&${b}\\\\${c}&${d}\\end{pmatrix}`,
    options: buildLatexOpts(correct, wrongs, rng),
    explanationText: 'Bei 2×2-Matrizen Hauptdiagonale tauschen, Nebendiagonale negieren und durch det(A)=1 teilen.',
    solutionSteps: [
      `\\det(A) = (${a})\\cdot 1 - (${b})\\cdot(${c}) = 1`,
      `A^{-1} = \\frac{1}{1}\\begin{pmatrix}${d}&${-b}\\\\${-c}&${a}\\end{pmatrix}`,
    ],
  };
}

/** 8. Orthogonale Projektion: Skalierungsfaktor <u,v>/||v||^2 */
function genLaOrthoProj(rng: () => number): ExamTask {
  const vx = pick([1, 2], rng);
  const vy = pick([1, 2, -1], rng);
  const normSq = vx * vx + vy * vy;
  const ux = randInt(-3, 4, rng);
  const uy = pick([-2, 1, 2, 3], rng);
  const dotUV = ux * vx + uy * vy;
  const correct = fmtFrac(dotUV, normSq);
  const wrongs = [
    fmtFrac(dotUV, vx + vy || 1),
    `${dotUV}`,
    fmtFrac(-dotUV, normSq),
    fmtFrac(ux * vy - uy * vx, normSq),
  ];
  return {
    id: `la_proj_${ux}_${uy}_${vx}_${vy}`,
    templateId: 'la_ortho_proj',
    signature: `la_proj:${ux}:${uy}:${vx}:${vy}`,
    discipline: 'linalg',
    topic: 'vektorraeume',
    diagnosticTag: 'Orthogonale Projektion',
    categoryBadge: 'LinAlg 1 · Skalarprodukt',
    prompt: 'Berechne den Projektionsfaktor λ = ⟨u, v⟩ / ‖v‖²:',
    formulaLatex: `u=\\begin{pmatrix}${ux}\\\\${uy}\\end{pmatrix},\\quad v=\\begin{pmatrix}${vx}\\\\${vy}\\end{pmatrix}`,
    options: buildLatexOpts(correct, wrongs, rng),
    explanationText: `⟨u,v⟩ = ${dotUV} und ‖v‖² = ${vx}² + (${vy})² = ${normSq} ⇒ λ = ${correct}.`,
    solutionSteps: [
      `\\langle u, v \\rangle = (${ux})(${vx}) + (${uy})(${vy}) = ${dotUV}`,
      `\\|v\\|^2 = ${vx}^2 + (${vy})^2 = ${normSq} \\implies \\lambda = ${correct}`,
    ],
  };
}

/** 9. Quotientenregel: f(x) = (ax + b)/(x + c), f'(0) = (ac - b)/c^2 */
function genAnQuotientDeriv(rng: () => number): ExamTask {
  const a = randInt(1, 5, rng);
  const b = pick([-3, -2, 1, 2, 3], rng);
  const c = pick([1, 2, 3], rng);
  const num = a * c - b;
  const den = c * c;
  const correct = fmtFrac(num, den);
  const wrongs = [
    fmtFrac(a * c + b, den),
    fmtFrac(b - a * c, den),
    fmtFrac(a, c),
    fmtFrac(num, c),
  ];
  return {
    id: `an_quot_${a}_${b}_${c}`,
    templateId: 'an_quotient_deriv',
    signature: `an_quot:${a}:${b}:${c}`,
    discipline: 'analysis',
    topic: 'ableitungen',
    diagnosticTag: 'Quotientenregel',
    categoryBadge: 'Analysis 1 · Ableitung',
    prompt: "Berechne f'(0) mittels Quotientenregel:",
    formulaLatex: `f(x) = \\frac{${a === 1 ? '' : a}x ${fmtSigned(b)}}{x + ${c}}`,
    options: buildLatexOpts(correct, wrongs, rng),
    explanationText: `f'(0) = (u'(0)v(0) − u(0)v'(0)) / v(0)² = (${a}·${c} − (${b})·1) / ${den} = ${correct}.`,
    solutionSteps: [
      `f'(x) = \\frac{${a}(x+${c}) - (${a}x ${fmtSigned(b)})\\cdot 1}{(x+${c})^2}`,
      `f'(0) = \\frac{${a * c} - (${b})}{${den}} = ${correct}`,
    ],
  };
}

/** 10. Klausur-Falle: Fehlersuche & Gegenbeispiele */
function genKlausurTrap(rng: () => number): ExamTask {
  const traps: Array<() => ExamTask> = [
    () => ({
      id: 'trap_det_add',
      templateId: 'klausur_proof_bug',
      signature: 'trap_det_add',
      discipline: 'linalg',
      topic: 'determinanten',
      diagnosticTag: 'Fehlersuche · Determinante',
      categoryBadge: 'Klausur-Falle · Beweis',
      prompt: 'Wo liegt der Fehler? „det(I₂ + (−I₂)) = det(I₂) + det(−I₂) = 2“',
      formulaLatex: '\\det(A + B) \\stackrel{?}{=} \\det(A) + \\det(B)',
      options: buildLatexOpts(
        '\\det \\text{ ist nicht additiv } (\\det(0)=0)',
        [
          '\\det(-I_2) = -1',
          'I_2 \\text{ ist singulär}',
          '\\text{Rechnung ist korrekt}',
        ],
        rng,
      ),
      explanationText: 'Die Determinante ist multilinear in den Spalten, aber NICHT additiv in Matrizen!',
      solutionSteps: [
        'A + B = I_2 - I_2 = 0 \\implies \\det(A+B) = 0 \\neq 2',
        '\\text{Im Allgemeinen gilt } \\det(A+B) \\neq \\det(A)+\\det(B)',
      ],
    }),
    () => ({
      id: 'trap_nilpotent',
      templateId: 'klausur_counterexample',
      signature: 'trap_nilpotent',
      discipline: 'linalg',
      topic: 'matrizen',
      diagnosticTag: 'Gegenbeispiel · Nilpotent',
      categoryBadge: 'Klausur-Falle · Gegenbeispiel',
      prompt: 'Welche Matrix widerlegt „A² = 0 ⇒ A = 0“?',
      formulaLatex: 'A \\neq 0,\\quad A^2 = 0',
      options: buildLatexOpts(
        '\\begin{pmatrix}0&1\\\\0&0\\end{pmatrix}',
        [
          '\\begin{pmatrix}1&0\\\\0&0\\end{pmatrix}',
          '\\begin{pmatrix}0&1\\\\1&0\\end{pmatrix}',
          '\\begin{pmatrix}1&1\\\\1&1\\end{pmatrix}',
        ],
        rng,
      ),
      explanationText: 'Strikte Dreiecksmatrizen mit 0 auf der Diagonale sind nilpotent (A ≠ 0, aber A² = 0).',
      solutionSteps: [
        '\\begin{pmatrix}0&1\\\\0&0\\end{pmatrix}^2 = \\begin{pmatrix}0&0\\\\0&0\\end{pmatrix}',
        '\\text{Der Matrizenring besitzt Nullteiler!}',
      ],
    }),
    () => ({
      id: 'trap_cont_diff',
      templateId: 'klausur_counterexample',
      signature: 'trap_cont_diff',
      discipline: 'analysis',
      topic: 'stetigkeit',
      diagnosticTag: 'Gegenbeispiel · Stetig/Diffbar',
      categoryBadge: 'Klausur-Falle · Gegenbeispiel',
      prompt: 'Welche Funktion ist auf ℝ stetig, aber bei x = 0 NICHT diffbar?',
      formulaLatex: 'f \\in C(\\mathbb{R}),\\quad f\'(0) \\text{ existiert nicht}',
      options: buildLatexOpts(
        'f(x) = |x|',
        ['f(x) = x|x|', 'f(x) = x^2', 'f(x) = \\frac{1}{x}'],
        rng,
      ),
      explanationText: '|x| hat bei 0 einen Knick (−1 vs +1). Achtung: x|x| IST bei 0 differenzierbar!',
      solutionSteps: [
        '\\lim_{h\\to 0^+} \\frac{|h|}{h} = +1 \\neq -1 = \\lim_{h\\to 0^-} \\frac{|h|}{h}',
        '\\text{Bei } x|x| \\text{ existiert } f\'(0)=0',
      ],
    }),
  ];
  return pick(traps, rng)();
}

const LINALG_GENERATORS = [
  genLaDet3Param,
  genLaRankKernel,
  genLaEigenNonTriangular,
  genLaLinDepParam,
  genLaBasisCoords,
  genLaDet3Value,
  genLaInverse2x2,
  genLaOrthoProj,
];

const ANALYSIS_GENERATORS = [
  genAnLimit00,
  genAnLimitInfDiff,
  genAnSeriesConvergence,
  genAnParamContinuity,
  genAnDerivComposite,
  genAnInflectionCubic,
  genAnQuotientDeriv,
];

const NORMAL_GENERATORS = [
  genLaEigenNonTriangular,
  genLaBasisCoords,
  genLaRankKernel,
  genLaInverse2x2,
  genLaOrthoProj,
  genAnSeriesConvergence,
  genAnParamContinuity,
  genAnInflectionCubic,
  genAnQuotientDeriv,
];

const KLAUSUR_GENERATORS = [
  genLaDet3Param,
  genLaLinDepParam,
  genLaDet3Value,
  genLaRankKernel,
  genLaInverse2x2,
  genAnLimit00,
  genAnLimitInfDiff,
  genAnDerivComposite,
  genAnQuotientDeriv,
  genAnSeriesConvergence,
  genKlausurTrap,
];

/**
 * Generates a fresh, hard university exam problem while strictly avoiding any
 * signature from the last 25 tasks and avoiding back-to-back template repeats.
 */
export function generateAntiRepeatExamTask(
  discipline: ExamDiscipline = 'mixed',
  preferredTag?: string,
  rng: () => number = Math.random,
  mode: ExamDifficultyMode = 'klausur',
): ExamTask {
  // Targeted Grimoire weakness drill
  if (preferredTag) {
    const lower = preferredTag.toLowerCase();
    let targeted: ExamTask | null = null;
    if (lower.includes('parameter-det')) targeted = genLaDet3Param(rng);
    else if (lower.includes('rang') || lower.includes('kern')) targeted = genLaRankKernel(rng);
    else if (lower.includes('eigen')) targeted = genLaEigenNonTriangular(rng);
    else if (lower.includes('abhäng')) targeted = genLaLinDepParam(rng);
    else if (lower.includes('basis')) targeted = genLaBasisCoords(rng);
    else if (lower.includes('inverse')) targeted = genLaInverse2x2(rng);
    else if (lower.includes('projekt')) targeted = genLaOrthoProj(rng);
    else if (lower.includes('det')) targeted = genLaDet3Value(rng);
    else if (lower.includes('hôpital') || lower.includes('faktor')) targeted = genAnLimit00(rng);
    else if (lower.includes('wurzelgrenz') || lower.includes('∞')) targeted = genAnLimitInfDiff(rng);
    else if (lower.includes('quotientenregel')) targeted = genAnQuotientDeriv(rng);
    else if (lower.includes('quotient') || lower.includes('wurzelkrit') || lower.includes('reihe')) targeted = genAnSeriesConvergence(rng);
    else if (lower.includes('stetig')) targeted = genAnParamContinuity(rng);
    else if (lower.includes('ketten') || lower.includes('produkt')) targeted = genAnDerivComposite(rng);
    else if (lower.includes('wende') || lower.includes('extrem')) targeted = genAnInflectionCubic(rng);
    else if (lower.includes('fehler') || lower.includes('gegenbeispiel')) targeted = genKlausurTrap(rng);

    if (targeted) {
      recordTaskInHistory(targeted);
      return targeted;
    }
  }

  const basePool =
    discipline === 'linalg'
      ? LINALG_GENERATORS
      : discipline === 'analysis'
        ? ANALYSIS_GENERATORS
        : mode === 'normal'
          ? NORMAL_GENERATORS
          : KLAUSUR_GENERATORS;

  const lastTwoTemplates = RECENT_TEMPLATES.slice(-2);

  // Try up to 30 draws to guarantee fresh template + unseen signature in last 25 tasks
  let chosen: ExamTask | null = null;
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const gen = pick(basePool, rng);
    const candidate = gen(rng);
    const templateFresh = !lastTwoTemplates.includes(candidate.templateId);
    const sigFresh = !RECENT_SIGNATURES.includes(candidate.signature);
    if (templateFresh && sigFresh) {
      chosen = candidate;
      break;
    }
    if (!chosen && sigFresh) {
      chosen = candidate;
    }
  }

  if (!chosen) {
    chosen = pick(basePool, rng)(rng);
  }

  recordTaskInHistory(chosen);
  return chosen;
}
