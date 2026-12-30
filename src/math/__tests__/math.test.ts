import { describe, expect, it } from 'vitest';
import {
  IDENTITY_MAT,
  checkEigenvectorAlignment,
  commutatorNorm,
  determinant,
  dot,
  eigenvalues2x2,
  frobeniusNorm,
  gramSchmidt2D,
  inverse,
  isSingular,
  linearCombination,
  matMul,
  matVec,
  matrixRank,
  nullity,
  rotationMatrix,
  scalingMatrix,
  shearMatrix,
  singularProjectionMatrix,
  transpose,
  vecNorm,
  type Mat2,
} from '../linalg';
import {
  ANALYSIS_FUNCTIONS,
  checkEpsilonDeltaWard,
  checkExtrema,
  checkIVT,
  checkMonotonicity,
  computeDeltaForEpsilon,
  evaluateChainRule,
  evaluateConvergentSequence,
  geometricSeries,
  numericDerivative,
  ratioTest,
  rootTest,
  tangentLineAt,
} from '../analysis';

describe('Linear Algebra 1 deterministic engine', () => {
  it('computes determinant, inverse, rank, and nullity accurately', () => {
    const A: Mat2 = [
      [2, 1],
      [1, 3],
    ];
    expect(determinant(A)).toBeCloseTo(5, 6);
    expect(isSingular(A)).toBe(false);
    expect(matrixRank(A)).toBe(2);
    expect(nullity(A)).toBe(0);

    const inv = inverse(A);
    expect(inv).not.toBeNull();
    const prod = matMul(A, inv!);
    expect(prod[0][0]).toBeCloseTo(1, 5);
    expect(prod[0][1]).toBeCloseTo(0, 5);
    expect(prod[1][0]).toBeCloseTo(0, 5);
    expect(prod[1][1]).toBeCloseTo(1, 5);
  });

  it('detects singular matrices and returns null for inverse', () => {
    const P = singularProjectionMatrix(35);
    expect(isSingular(P, 1e-2)).toBe(true);
    expect(matrixRank(P, 1e-2)).toBe(1);
    expect(nullity(P, 1e-2)).toBe(1);
    expect(inverse(P, 1e-2)).toBeNull();
  });

  it('proves non-commutativity of matrix multiplication A*B != B*A', () => {
    const S = shearMatrix(1.2);
    const R = rotationMatrix(45);
    const SR = matMul(S, R);
    const RS = matMul(R, S);
    expect(commutatorNorm(S, R)).toBeGreaterThan(0.5);
    expect(SR[0][0]).not.toBeCloseTo(RS[0][0], 2);
  });

  it('computes real eigenvalues and verifies eigenvector alignment Av = λv', () => {
    const A: Mat2 = [
      [3, 1],
      [0, 2],
    ];
    const eig = eigenvalues2x2(A);
    expect(eig.hasRealEigenvalues).toBe(true);
    expect(eig.eigenvalues[0]).toBeCloseTo(3, 5);
    expect(eig.eigenvalues[1]).toBeCloseTo(2, 5);

    const align1 = checkEigenvectorAlignment(A, eig.eigenvectors[0]);
    expect(align1.aligned).toBe(true);
    expect(align1.eigenvalue).toBeCloseTo(3, 2);

    const align2 = checkEigenvectorAlignment(A, eig.eigenvectors[1]);
    expect(align2.aligned).toBe(true);
    expect(align2.eigenvalue).toBeCloseTo(2, 2);

    // Non-eigenvector check
    const offAxis = checkEigenvectorAlignment(A, [0, 1], 8);
    expect(offAxis.aligned).toBe(false);
  });

  it('detects complex eigenvalues for pure rotation matrices', () => {
    const R = rotationMatrix(90);
    const eig = eigenvalues2x2(R);
    expect(eig.hasRealEigenvalues).toBe(false);
    expect(eig.complexParts?.imag).toBeCloseTo(1, 3);
  });

  it('orthogonalizes vectors with Gram-Schmidt', () => {
    const res = gramSchmidt2D([2, 0], [3, 4]);
    expect(dot(res.u1, res.u2)).toBeCloseTo(0, 6);
    expect(vecNorm(res.u1)).toBeCloseTo(1, 6);
    expect(vecNorm(res.u2)).toBeCloseTo(1, 6);
    expect(res.residualNorm).toBeCloseTo(4, 6);
    expect(res.linearlyIndependent).toBe(true);
  });

  it('handles transpose, scaling, linear combination, and Frobenius norm', () => {
    const A: Mat2 = [
      [1, 2],
      [3, 4],
    ];
    expect(transpose(A)).toEqual([
      [1, 3],
      [2, 4],
    ]);
    expect(frobeniusNorm(IDENTITY_MAT)).toBeCloseTo(Math.SQRT2, 6);
    expect(linearCombination(2, [1, 0], 3, [0, 1])).toEqual([2, 3]);
    expect(matVec(scalingMatrix(2, 3), [1, 2])).toEqual([2, 6]);
  });
});

describe('Analysis 1 deterministic engine', () => {
  it('matches analytic and numeric derivatives across all library functions', () => {
    for (const fn of ANALYSIS_FUNCTIONS) {
      for (const x of [-1.5, -0.4, 0.7, 1.8]) {
        const analytic = fn.derivative(x);
        const numeric = numericDerivative(fn.evaluate, x);
        expect(analytic).toBeCloseTo(numeric, 4);
      }
    }
  });

  it('identifies local extrema and tangent lines accurately', () => {
    const cubic = ANALYSIS_FUNCTIONS[0]; // x^3/3 - 2x, min at +sqrt(2), max at -sqrt(2)
    const minCheck = checkExtrema(cubic, Math.SQRT2);
    expect(minCheck.isExtremum).toBe(true);
    expect(minCheck.kind).toBe('min');

    const maxCheck = checkExtrema(cubic, -Math.SQRT2);
    expect(maxCheck.isExtremum).toBe(true);
    expect(maxCheck.kind).toBe('max');

    const nonExt = checkExtrema(cubic, 0);
    expect(nonExt.isExtremum).toBe(false);

    const tan = tangentLineAt(cubic, 0);
    expect(tan.y0).toBeCloseTo(0, 6);
    expect(tan.slope).toBeCloseTo(-2, 6);
    expect(tan.evalTangent(1)).toBeCloseTo(-2, 6);
  });

  it('verifies Intermediate Value Theorem sign changes and bisection root', () => {
    const rational = ANALYSIS_FUNCTIONS[1]; // 4x / (x^2 + 1), root at 0
    const cross = checkIVT(rational, -1.2, 0.8);
    expect(cross.hasZeroCrossing).toBe(true);
    expect(cross.rootApprox).toBeCloseTo(0, 2);

    const noCross = checkIVT(rational, 0.5, 2.0);
    expect(noCross.hasZeroCrossing).toBe(false);
    expect(noCross.rootApprox).toBeNull();
  });

  it('evaluates geometric series convergence and exact limit', () => {
    const conv = geometricSeries(10, 0.5, 5);
    expect(conv.converges).toBe(true);
    expect(conv.exactLimit).toBeCloseTo(20, 5);
    expect(conv.partialSums[4]).toBeCloseTo(19.38, 2);

    const div = geometricSeries(5, 1.5, 4);
    expect(div.converges).toBe(false);
    expect(div.exactLimit).toBeNull();
  });

  it('evaluates ratio test, root test, monotonicity, sequence limit, chain rule, and epsilon-delta', () => {
    expect(ratioTest(0.5).verdict).toBe('convergent');
    expect(ratioTest(1.25).verdict).toBe('divergent');
    expect(rootTest(0.8).verdict).toBe('convergent');
    expect(rootTest(1).verdict).toBe('inconclusive');

    expect(checkMonotonicity([1, 2, 4, 4]).isMonotone).toBe(true);
    expect(checkMonotonicity([5, 3, 1]).trend).toBe('decreasing');
    expect(checkMonotonicity([1, 4, 2]).isMonotone).toBe(false);

    const seq = evaluateConvergentSequence(24, 3);
    expect(seq.value).toBeCloseTo(18, 2);
    expect(seq.reachedThreshold).toBe(true);

    const chain = evaluateChainRule(ANALYSIS_FUNCTIONS[0], 0);
    // f(0)=0, f'(0)=-2, g'(0)=1 => -2
    expect(chain.chainDerivative).toBeCloseTo(-2, 2);

    const rational = ANALYSIS_FUNCTIONS[1];
    const delta = computeDeltaForEpsilon(rational, 1, 1.2);
    const wardPass = checkEpsilonDeltaWard(rational, 1, delta * 0.8, 1.2, delta);
    expect(wardPass.negated).toBe(true);
    const wardFail = checkEpsilonDeltaWard(rational, 1, delta * 1.5, 1.2, delta);
    expect(wardFail.negated).toBe(false);
  });
});
