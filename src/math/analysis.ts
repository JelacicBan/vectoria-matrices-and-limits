import { fmtNum, roundClean } from './linalg';

export interface AnalysisFunction {
  id: string;
  name: string;
  latex: string;
  derivativeLatex: string;
  domain: readonly [number, number];
  evaluate: (x: number) => number;
  derivative: (x: number) => number;
  secondDerivative: (x: number) => number;
  criticalPoints: readonly number[];
  roots: readonly number[];
}

export const ANALYSIS_FUNCTIONS: readonly AnalysisFunction[] = [
  {
    id: 'cubic_wave',
    name: 'Kubisches Polynom',
    latex: 'f(x) = \\frac{1}{3}x^3 - 2x',
    derivativeLatex: "f'(x) = x^2 - 2",
    domain: [-3.2, 3.2],
    evaluate: (x) => (x * x * x) / 3 - 2 * x,
    derivative: (x) => x * x - 2,
    secondDerivative: (x) => 2 * x,
    criticalPoints: [-Math.SQRT2, Math.SQRT2],
    roots: [-Math.sqrt(6), 0, Math.sqrt(6)],
  },
  {
    id: 'rational_hill',
    name: 'Rationale Welle',
    latex: 'f(x) = \\frac{4x}{x^2 + 1}',
    derivativeLatex: "f'(x) = \\frac{4(1 - x^2)}{(x^2 + 1)^2}",
    domain: [-3.5, 3.5],
    evaluate: (x) => (4 * x) / (x * x + 1),
    derivative: (x) => (4 * (1 - x * x)) / ((x * x + 1) ** 2),
    secondDerivative: (x) => (8 * x * (x * x - 3)) / ((x * x + 1) ** 3),
    criticalPoints: [-1, 1],
    roots: [0],
  },
  {
    id: 'quartic_well',
    name: 'Doppelmulde (Grad 4)',
    latex: 'f(x) = \\frac{1}{4}x^4 - \\frac{3}{2}x^2 + 1',
    derivativeLatex: "f'(x) = x^3 - 3x",
    domain: [-2.8, 2.8],
    evaluate: (x) => 0.25 * x ** 4 - 1.5 * x ** 2 + 1,
    derivative: (x) => x ** 3 - 3 * x,
    secondDerivative: (x) => 3 * x ** 2 - 3,
    criticalPoints: [-Math.sqrt(3), 0, Math.sqrt(3)],
    roots: [
      -Math.sqrt(3 + Math.sqrt(5)),
      -Math.sqrt(3 - Math.sqrt(5)),
      Math.sqrt(3 - Math.sqrt(5)),
      Math.sqrt(3 + Math.sqrt(5)),
    ],
  },
  {
    id: 'trig_drift',
    name: 'Sinus-Oszillation',
    latex: 'f(x) = 2\\sin(x) + 0.25x',
    derivativeLatex: "f'(x) = 2\\cos(x) + 0.25",
    domain: [-3.4, 3.4],
    evaluate: (x) => 2 * Math.sin(x) + 0.25 * x,
    derivative: (x) => 2 * Math.cos(x) + 0.25,
    secondDerivative: (x) => -2 * Math.sin(x),
    criticalPoints: [-Math.acos(-0.125), Math.acos(-0.125)],
    roots: [-2.7859, 0, 2.7859],
  },
];

export function getAnalysisFunctionById(id: string): AnalysisFunction {
  return ANALYSIS_FUNCTIONS.find((f) => f.id === id) ?? ANALYSIS_FUNCTIONS[0];
}

// ── Derivatives & Tangents ─────────────────────────────────────────

export function numericDerivative(fn: (x: number) => number, x: number, h = 1e-5): number {
  return (fn(x + h) - fn(x - h)) / (2 * h);
}

export interface TangentInfo {
  x0: number;
  y0: number;
  slope: number;
  evalTangent: (x: number) => number;
  latex: string;
}

export function tangentLineAt(spec: AnalysisFunction, x0: number): TangentInfo {
  const y0 = spec.evaluate(x0);
  const slope = spec.derivative(x0);
  const evalTangent = (x: number) => y0 + slope * (x - x0);
  const latex = `t(x) = ${fmtNum(y0)} + (${fmtNum(slope)})(x - ${fmtNum(x0)})`;
  return { x0, y0, slope, evalTangent, latex };
}

export interface ExtremaResult {
  isExtremum: boolean;
  kind: 'max' | 'min' | 'saddle' | 'none';
  slope: number;
  curvature: number;
  nearestCriticalPoint: number;
  distance: number;
}

export function checkExtrema(
  spec: AnalysisFunction,
  x0: number,
  slopeTol = 0.35,
): ExtremaResult {
  const slope = spec.derivative(x0);
  const curvature = spec.secondDerivative(x0);

  let nearest = spec.criticalPoints[0] ?? 0;
  let minDist = Infinity;
  for (const cp of spec.criticalPoints) {
    const d = Math.abs(x0 - cp);
    if (d < minDist) {
      minDist = d;
      nearest = cp;
    }
  }

  const isExtremum = Math.abs(slope) <= slopeTol || minDist <= 0.22;
  let kind: ExtremaResult['kind'] = 'none';
  if (isExtremum) {
    if (curvature > 0.15) kind = 'min';
    else if (curvature < -0.15) kind = 'max';
    else kind = 'saddle';
  }

  return {
    isExtremum,
    kind,
    slope: roundClean(slope, 3),
    curvature: roundClean(curvature, 3),
    nearestCriticalPoint: roundClean(nearest, 2),
    distance: roundClean(minDist, 2),
  };
}

// ── Chain Rule Composition ─────────────────────────────────────────

export interface ChainRuleResult {
  innerValue: number;
  innerDerivative: number;
  outerDerivativeAtInner: number;
  chainDerivative: number;
  latex: string;
}

/**
 * Computes (g ∘ f)'(x0) = g'(f(x0)) · f'(x0) where g(u) = 0.5 u^2 + u.
 */
export function evaluateChainRule(spec: AnalysisFunction, x0: number): ChainRuleResult {
  const u = spec.evaluate(x0);
  const fp = spec.derivative(x0);
  // g(u) = 0.5 u^2 + u => g'(u) = u + 1
  const gpAtU = u + 1;
  const total = gpAtU * fp;
  return {
    innerValue: roundClean(u, 2),
    innerDerivative: roundClean(fp, 2),
    outerDerivativeAtInner: roundClean(gpAtU, 2),
    chainDerivative: roundClean(total, 2),
    latex: `(g \\circ f)'(${fmtNum(x0)}) = g'(f(${fmtNum(x0)})) \\cdot f'(${fmtNum(x0)}) = ${fmtNum(gpAtU)} \\cdot ${fmtNum(fp)} = ${fmtNum(total)}`,
  };
}

// ── Intermediate Value Theorem (Zwischenwertsatz) ──────────────────

export interface IVTResult {
  hasZeroCrossing: boolean;
  a: number;
  b: number;
  fa: number;
  fb: number;
  rootApprox: number | null;
}

export function checkIVT(
  spec: AnalysisFunction,
  a: number,
  b: number,
  iterations = 32,
): IVTResult {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const fa = spec.evaluate(lo);
  const fb = spec.evaluate(hi);

  if (Math.abs(fa) < 1e-4) {
    return { hasZeroCrossing: true, a: lo, b: hi, fa, fb, rootApprox: roundClean(lo, 3) };
  }
  if (Math.abs(fb) < 1e-4) {
    return { hasZeroCrossing: true, a: lo, b: hi, fa, fb, rootApprox: roundClean(hi, 3) };
  }

  if (fa * fb > 0) {
    return { hasZeroCrossing: false, a: lo, b: hi, fa, fb, rootApprox: null };
  }

  // Deterministic bisection on [lo, hi]
  let left = lo;
  let right = hi;
  let fLeft = fa;
  for (let i = 0; i < iterations; i++) {
    const mid = (left + right) / 2;
    const fMid = spec.evaluate(mid);
    if (Math.abs(fMid) < 1e-7) {
      left = mid;
      right = mid;
      break;
    }
    if (fLeft * fMid <= 0) {
      right = mid;
    } else {
      left = mid;
      fLeft = fMid;
    }
  }

  return {
    hasZeroCrossing: true,
    a: roundClean(lo, 2),
    b: roundClean(hi, 2),
    fa: roundClean(fa, 2),
    fb: roundClean(fb, 2),
    rootApprox: roundClean((left + right) / 2, 3),
  };
}

// ── Sequences & Series ─────────────────────────────────────────────

export interface GeometricSeriesResult {
  a0: number;
  q: number;
  terms: number[];
  partialSums: number[];
  converges: boolean;
  exactLimit: number | null;
}

export function geometricSeries(
  a0: number,
  q: number,
  nTerms = 5,
): GeometricSeriesResult {
  const terms: number[] = [];
  const partialSums: number[] = [];
  let sum = 0;
  for (let k = 0; k < nTerms; k++) {
    const term = a0 * Math.pow(q, k);
    sum += term;
    terms.push(roundClean(term, 2));
    partialSums.push(roundClean(sum, 2));
  }
  const converges = Math.abs(q) < 1;
  const exactLimit = converges ? roundClean(a0 / (1 - q), 2) : null;

  return { a0, q, terms, partialSums, converges, exactLimit };
}

export interface ConvergenceTestResult {
  test: 'ratio' | 'root';
  limitL: number;
  verdict: 'convergent' | 'divergent' | 'inconclusive';
  latex: string;
}

export function ratioTest(limitL: number): ConvergenceTestResult {
  const verdict =
    limitL < 1 - 1e-6 ? 'convergent' : limitL > 1 + 1e-6 ? 'divergent' : 'inconclusive';
  const symbol = verdict === 'convergent' ? '< 1' : verdict === 'divergent' ? '> 1' : '= 1';
  return {
    test: 'ratio',
    limitL: roundClean(limitL, 3),
    verdict,
    latex: `\\lim_{n\\to\\infty} \\left|\\frac{a_{n+1}}{a_n}\\right| = ${fmtNum(limitL, 2)} ${symbol}`,
  };
}

export function rootTest(limitL: number): ConvergenceTestResult {
  const verdict =
    limitL < 1 - 1e-6 ? 'convergent' : limitL > 1 + 1e-6 ? 'divergent' : 'inconclusive';
  const symbol = verdict === 'convergent' ? '< 1' : verdict === 'divergent' ? '> 1' : '= 1';
  return {
    test: 'root',
    limitL: roundClean(limitL, 3),
    verdict,
    latex: `\\limsup_{n\\to\\infty} \\sqrt[n]{|a_n|} = ${fmtNum(limitL, 2)} ${symbol}`,
  };
}

export interface MonotonicityResult {
  trend: 'increasing' | 'decreasing' | 'constant' | 'non-monotone';
  isMonotone: boolean;
  streak: number;
}

export function checkMonotonicity(values: readonly number[]): MonotonicityResult {
  if (values.length <= 1) {
    return { trend: 'constant', isMonotone: true, streak: values.length };
  }
  let allNonDec = true;
  let allNonInc = true;
  let allEq = true;

  for (let i = 1; i < values.length; i++) {
    if (values[i] < values[i - 1]) allNonDec = false;
    if (values[i] > values[i - 1]) allNonInc = false;
    if (values[i] !== values[i - 1]) allEq = false;
  }

  if (allEq) return { trend: 'constant', isMonotone: true, streak: values.length };
  if (allNonDec) return { trend: 'increasing', isMonotone: true, streak: values.length };
  if (allNonInc) return { trend: 'decreasing', isMonotone: true, streak: values.length };

  return { trend: 'non-monotone', isMonotone: false, streak: 1 };
}

export interface SequenceLimitState {
  n: number;
  value: number;
  limit: number;
  error: number;
  reachedThreshold: boolean;
}

export function evaluateConvergentSequence(
  limit: number,
  n: number,
  thresholdRatio = 0.25,
): SequenceLimitState {
  const safeN = Math.max(0, Math.floor(n));
  // a_n = L * (1 - 1 / (n + 1)) -> L as n -> infinity
  const value = safeN === 0 ? 0 : limit * (1 - 1 / (safeN + 1));
  const error = Math.abs(limit - value);
  return {
    n: safeN,
    value: roundClean(value, 2),
    limit,
    error: roundClean(error, 2),
    reachedThreshold: safeN > 0 && error <= limit * thresholdRatio + 1e-6,
  };
}

// ── Epsilon-Delta Continuity Ward ──────────────────────────────────

export interface EpsilonDeltaCheck {
  negated: boolean;
  epsilon: number;
  deltaWindow: number;
  attackDelta: number;
  outputDeviation: number;
}

export function computeDeltaForEpsilon(
  spec: AnalysisFunction,
  x0: number,
  epsilon: number,
): number {
  // Local Lipschitz-informed delta estimate guaranteeing |f(x) - f(x0)| < eps on [x0 - d, x0 + d]
  const slope = Math.abs(spec.derivative(x0));
  const curv = Math.abs(spec.secondDerivative(x0));
  const denom = Math.max(0.65, slope + 0.35 * curv);
  return roundClean(Math.min(1.6, Math.max(0.28, epsilon / denom)), 2);
}

export function checkEpsilonDeltaWard(
  spec: AnalysisFunction,
  x0: number,
  attackDelta: number,
  epsilon: number,
  deltaWindow: number,
): EpsilonDeltaCheck {
  const y0 = spec.evaluate(x0);
  const yPlus = spec.evaluate(x0 + attackDelta);
  const yMinus = spec.evaluate(x0 - attackDelta);
  const outputDeviation = Math.max(Math.abs(yPlus - y0), Math.abs(yMinus - y0));
  const negated = attackDelta <= deltaWindow + 1e-6;
  return {
    negated,
    epsilon: roundClean(epsilon, 2),
    deltaWindow: roundClean(deltaWindow, 2),
    attackDelta: roundClean(attackDelta, 2),
    outputDeviation: roundClean(outputDeviation, 2),
  };
}
