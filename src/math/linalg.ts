export type Vec2 = readonly [number, number];
export type Mat2 = readonly [readonly [number, number], readonly [number, number]];
export type Mat3 = readonly [
  readonly [number, number, number],
  readonly [number, number, number],
  readonly [number, number, number],
];

export function determinant3x3(M: Mat3): number {
  const [[a, b, c], [d, e, f], [g, h, i]] = M;
  return (
    a * (e * i - f * h) -
    b * (d * i - f * g) +
    c * (d * h - e * g)
  );
}

export const EPSILON = 1e-6;

export const IDENTITY_MAT: Mat2 = [
  [1, 0],
  [0, 1],
];

export const E1: Vec2 = [1, 0];
export const E2: Vec2 = [0, 1];

export function roundClean(n: number, decimals = 2): number {
  const factor = 10 ** decimals;
  const r = Math.round(n * factor) / factor;
  return Object.is(r, -0) ? 0 : r;
}

export function fmtNum(n: number, decimals = 2): string {
  const r = roundClean(n, decimals);
  return Number.isInteger(r) ? `${r}` : r.toFixed(decimals).replace(/\.?0+$/, '');
}

// ── Vector Operations ──────────────────────────────────────────────

export function vecAdd(u: Vec2, v: Vec2): Vec2 {
  return [u[0] + v[0], u[1] + v[1]];
}

export function vecSub(u: Vec2, v: Vec2): Vec2 {
  return [u[0] - v[0], u[1] - v[1]];
}

export function vecScale(k: number, v: Vec2): Vec2 {
  return [k * v[0], k * v[1]];
}

export function dot(u: Vec2, v: Vec2): number {
  return u[0] * v[0] + u[1] * v[1];
}

export function cross2D(u: Vec2, v: Vec2): number {
  return u[0] * v[1] - u[1] * v[0];
}

export function vecNorm(v: Vec2): number {
  return Math.hypot(v[0], v[1]);
}

export function normalize(v: Vec2, eps = EPSILON): Vec2 {
  const n = vecNorm(v);
  if (n < eps) return [0, 0];
  return [v[0] / n, v[1] / n];
}

export function linearCombination(c1: number, v1: Vec2, c2: number, v2: Vec2): Vec2 {
  return [c1 * v1[0] + c2 * v2[0], c1 * v1[1] + c2 * v2[1]];
}

export function angleBetweenDeg(u: Vec2, v: Vec2): number {
  const nu = vecNorm(u);
  const nv = vecNorm(v);
  if (nu < EPSILON || nv < EPSILON) return 90;
  const cosTheta = Math.max(-1, Math.min(1, dot(u, v) / (nu * nv)));
  return (Math.acos(cosTheta) * 180) / Math.PI;
}

// ── Matrix Operations ──────────────────────────────────────────────

export function matMul(A: Mat2, B: Mat2): Mat2 {
  return [
    [A[0][0] * B[0][0] + A[0][1] * B[1][0], A[0][0] * B[0][1] + A[0][1] * B[1][1]],
    [A[1][0] * B[0][0] + A[1][1] * B[1][0], A[1][0] * B[0][1] + A[1][1] * B[1][1]],
  ];
}

export function matVec(A: Mat2, v: Vec2): Vec2 {
  return [A[0][0] * v[0] + A[0][1] * v[1], A[1][0] * v[0] + A[1][1] * v[1]];
}

export function matAdd(A: Mat2, B: Mat2): Mat2 {
  return [
    [A[0][0] + B[0][0], A[0][1] + B[0][1]],
    [A[1][0] + B[1][0], A[1][1] + B[1][1]],
  ];
}

export function matSub(A: Mat2, B: Mat2): Mat2 {
  return [
    [A[0][0] - B[0][0], A[0][1] - B[0][1]],
    [A[1][0] - B[1][0], A[1][1] - B[1][1]],
  ];
}

export function matScale(k: number, A: Mat2): Mat2 {
  return [
    [k * A[0][0], k * A[0][1]],
    [k * A[1][0], k * A[1][1]],
  ];
}

export function transpose(A: Mat2): Mat2 {
  return [
    [A[0][0], A[1][0]],
    [A[0][1], A[1][1]],
  ];
}

export function determinant(A: Mat2): number {
  return A[0][0] * A[1][1] - A[0][1] * A[1][0];
}

export function trace(A: Mat2): number {
  return A[0][0] + A[1][1];
}

export function isSingular(A: Mat2, eps = EPSILON): boolean {
  return Math.abs(determinant(A)) < eps;
}

export function inverse(A: Mat2, eps = EPSILON): Mat2 | null {
  const det = determinant(A);
  if (Math.abs(det) < eps) return null;
  const invDet = 1 / det;
  return [
    [A[1][1] * invDet, -A[0][1] * invDet],
    [-A[1][0] * invDet, A[0][0] * invDet],
  ];
}

export function matrixRank(A: Mat2, eps = EPSILON): 0 | 1 | 2 {
  if (Math.abs(determinant(A)) >= eps) return 2;
  const maxEntry = Math.max(
    Math.abs(A[0][0]),
    Math.abs(A[0][1]),
    Math.abs(A[1][0]),
    Math.abs(A[1][1]),
  );
  return maxEntry < eps ? 0 : 1;
}

export function nullity(A: Mat2, eps = EPSILON): 0 | 1 | 2 {
  return (2 - matrixRank(A, eps)) as 0 | 1 | 2;
}

export function frobeniusNorm(A: Mat2): number {
  return Math.sqrt(
    A[0][0] ** 2 + A[0][1] ** 2 + A[1][0] ** 2 + A[1][1] ** 2,
  );
}

export function isSymmetric(A: Mat2, eps = EPSILON): boolean {
  return Math.abs(A[0][1] - A[1][0]) < eps;
}

export function commutatorNorm(A: Mat2, B: Mat2): number {
  return frobeniusNorm(matSub(matMul(A, B), matMul(B, A)));
}

// ── Eigenvalues & Eigenvectors ────────────────────────────────────

export interface EigenResult {
  hasRealEigenvalues: boolean;
  discriminant: number;
  trace: number;
  determinant: number;
  eigenvalues: number[];
  eigenvectors: Vec2[];
  complexParts?: { real: number; imag: number };
}

function solveEigenvectorForLambda(A: Mat2, lambda: number): Vec2 {
  const m00 = A[0][0] - lambda;
  const m01 = A[0][1];
  const m10 = A[1][0];
  const m11 = A[1][1] - lambda;

  // Pick row with larger norm for numerical stability
  const r0Norm = Math.hypot(m00, m01);
  const r1Norm = Math.hypot(m10, m11);

  if (r0Norm < EPSILON && r1Norm < EPSILON) {
    return [1, 0];
  }
  if (r0Norm >= r1Norm) {
    return normalize([-m01, m00]);
  }
  return normalize([-m11, m10]);
}

export function eigenvalues2x2(A: Mat2): EigenResult {
  const tr = trace(A);
  const det = determinant(A);
  const disc = tr * tr - 4 * det;

  if (disc < -1e-7) {
    return {
      hasRealEigenvalues: false,
      discriminant: disc,
      trace: tr,
      determinant: det,
      eigenvalues: [],
      eigenvectors: [],
      complexParts: {
        real: tr / 2,
        imag: Math.sqrt(-disc) / 2,
      },
    };
  }

  const sqrtDisc = Math.sqrt(Math.max(0, disc));
  const l1 = (tr + sqrtDisc) / 2;
  const l2 = (tr - sqrtDisc) / 2;

  if (Math.abs(l1 - l2) < 1e-6) {
    // Repeated eigenvalue: check scalar multiple of I vs Jordan block
    const isScalar =
      Math.abs(A[0][1]) < EPSILON &&
      Math.abs(A[1][0]) < EPSILON &&
      Math.abs(A[0][0] - A[1][1]) < EPSILON;
    if (isScalar) {
      return {
        hasRealEigenvalues: true,
        discriminant: 0,
        trace: tr,
        determinant: det,
        eigenvalues: [l1, l2],
        eigenvectors: [
          [1, 0],
          [0, 1],
        ],
      };
    }
    const v1 = solveEigenvectorForLambda(A, l1);
    return {
      hasRealEigenvalues: true,
      discriminant: 0,
      trace: tr,
      determinant: det,
      eigenvalues: [l1],
      eigenvectors: [v1],
    };
  }

  const v1 = solveEigenvectorForLambda(A, l1);
  const v2 = solveEigenvectorForLambda(A, l2);

  return {
    hasRealEigenvalues: true,
    discriminant: disc,
    trace: tr,
    determinant: det,
    eigenvalues: [l1, l2],
    eigenvectors: [v1, v2],
  };
}

export interface EigenAlignmentResult {
  aligned: boolean;
  eigenvalue: number | null;
  angleDeg: number;
  transformed: Vec2;
}

export function checkEigenvectorAlignment(
  A: Mat2,
  v: Vec2,
  tolDeg = 14,
): EigenAlignmentResult {
  const transformed = matVec(A, v);
  const nv = vecNorm(v);
  const nav = vecNorm(transformed);

  if (nv < EPSILON) {
    return { aligned: false, eigenvalue: null, angleDeg: 90, transformed };
  }

  if (nav < EPSILON) {
    // Av = 0 = 0 * v => v is in ker(A), eigenvalue 0!
    return { aligned: true, eigenvalue: 0, angleDeg: 0, transformed };
  }

  const rawAngle = angleBetweenDeg(v, transformed);
  // Parallel or anti-parallel (negative eigenvalue)
  const deviation = Math.min(rawAngle, Math.abs(180 - rawAngle));
  const aligned = deviation <= tolDeg;
  const approxLambda = dot(transformed, v) / (nv * nv);

  return {
    aligned,
    eigenvalue: aligned ? roundClean(approxLambda, 2) : null,
    angleDeg: roundClean(deviation, 1),
    transformed,
  };
}

// ── Gram-Schmidt Orthogonalization ────────────────────────────────

export interface GramSchmidtResult {
  u1: Vec2;
  u2: Vec2;
  projection: Vec2;
  orthogonalResidual: Vec2;
  residualNorm: number;
  linearlyIndependent: boolean;
}

export function gramSchmidt2D(v1: Vec2, v2: Vec2): GramSchmidtResult {
  const u1 = vecNorm(v1) > EPSILON ? normalize(v1) : E1;
  const projCoeff = dot(v2, u1);
  const projection = vecScale(projCoeff, u1);
  const orthogonalResidual = vecSub(v2, projection);
  const residualNorm = vecNorm(orthogonalResidual);
  const linearlyIndependent = residualNorm > 1e-4;
  const u2: Vec2 = linearlyIndependent
    ? normalize(orthogonalResidual)
    : [-u1[1], u1[0]];

  return {
    u1,
    u2,
    projection,
    orthogonalResidual,
    residualNorm,
    linearlyIndependent,
  };
}

// ── Matrix Presets ────────────────────────────────────────────────

export function rotationMatrix(deg: number): Mat2 {
  const rad = (deg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [
    [roundClean(c, 4), roundClean(-s, 4)],
    [roundClean(s, 4), roundClean(c, 4)],
  ];
}

export function shearMatrix(kx: number, ky = 0): Mat2 {
  return [
    [1, kx],
    [ky, 1],
  ];
}

export function scalingMatrix(sx: number, sy: number): Mat2 {
  return [
    [sx, 0],
    [0, sy],
  ];
}

export function singularProjectionMatrix(angleDeg = 30): Mat2 {
  const rad = (angleDeg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  // Rank-1 orthogonal projection onto unit direction (c, s): det = 0
  return [
    [roundClean(c * c, 3), roundClean(c * s, 3)],
    [roundClean(c * s, 3), roundClean(s * s, 3)],
  ];
}

export function clampMatrixForArena(A: Mat2, maxAbs = 3.5): Mat2 {
  const maxEntry = Math.max(
    Math.abs(A[0][0]),
    Math.abs(A[0][1]),
    Math.abs(A[1][0]),
    Math.abs(A[1][1]),
  );
  if (maxEntry <= maxAbs) return A;
  const factor = maxAbs / maxEntry;
  return matScale(factor, A);
}

// ── LaTeX Formatters ──────────────────────────────────────────────

export function formatMatrixLatex(A: Mat2, decimals = 2): string {
  return `\\begin{pmatrix} ${fmtNum(A[0][0], decimals)} & ${fmtNum(A[0][1], decimals)} \\\\ ${fmtNum(A[1][0], decimals)} & ${fmtNum(A[1][1], decimals)} \\end{pmatrix}`;
}

export function formatVecLatex(v: Vec2, decimals = 2): string {
  return `\\begin{pmatrix} ${fmtNum(v[0], decimals)} \\\\ ${fmtNum(v[1], decimals)} \\end{pmatrix}`;
}
