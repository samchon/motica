import { AutoMovieEngineMath } from "@automovie/engine";
import type {
  AutoMovieRecoveryBudgetCallback,
  IAutoMovieRecoveryError,
  IAutoMovieRecoveryFeasibleModel,
  IAutoMovieRecoverySqpArc,
  IAutoMovieRecoverySqpMix,
  IAutoMovieRecoverySqpOptions,
  IAutoMovieRecoverySqpTightening,
  IAutoMovieResult,
  IAutoMovieSimplexAtom,
  IAutoMovieSingularDecomposition,
} from "@automovie/interface";

import { chooseRecoverySqpTightening } from "./chooseRecoverySqpTightening";
import { mixRecoveryFeasibleSqpStep } from "./mixRecoveryFeasibleSqpStep";

/**
 * Try an affine-QP direction and at most one same-base curvature correction
 * using an admitted feasible model.
 */
export function createRecoveryFeasibleSqpArc(
  model: IAutoMovieRecoveryFeasibleModel,
  weights: readonly number[],
  tilted: readonly number[],
  tolerance: number,
  options: IAutoMovieRecoverySqpOptions,
  charge: AutoMovieRecoveryBudgetCallback.Charge,
): IAutoMovieResult<IAutoMovieRecoverySqpArc, IAutoMovieRecoveryError.ISceneBudget, null> {
  const n: number = model.width,
    m: number = model.rows.length;
  const result: IAutoMovieRecoverySqpArc = {
    step: null,
    sqpStep: null,
    multipliers: [],
    selected: [],
    correct: null,
    report: {
      qualified: false,
      reason: "unsupported",
      selectedRows: 0,
      coordinates: 0,
      designRatio: null,
      maximumViolation: null,
      equalityResidual: null,
      stationarityResidual: null,
      stationarityScale: null,
      mixWeight: null,
      equalityBeforeRefinement: null,
      refinementAttempted: false,
      nominalMixWeight: null,
      numericalMixAttempted: false,
      numericalMixSupported: false,
      correctionAttempted: false,
      correctionSupported: false,
      correctionTightening: null,
      correctionFailure: null,
      work: 0,
    },
  };
  function fail(reason: string): IAutoMovieResult<IAutoMovieRecoverySqpArc, IAutoMovieRecoveryError.ISceneBudget, null> {
    result.report.reason = reason;
    result.step = null;
    result.correct = null;
    return { success: true, value: result };
  }
  if (
    n < 1 ||
    n > 0x7fffffff ||
    m < 1 ||
    model.physicalRows.length !== m ||
    weights.length !== m ||
    tilted.length !== n ||
    tolerance <= 0 ||
    tolerance >= 1 ||
    ![options.maxSweeps, options.maxEntries, options.maxResidentEntries].every(
      (value: number): boolean => value > 0,
    ) ||
    ![options.retainedEntries, options.maxWork].every(
      (value: number): boolean => value >= 0,
    ) ||
    options.minimumSingularRatio <= 0 ||
    options.minimumSingularRatio >= 1
  )
    throw new Error("camera-sqp: bounded current model and options required");
  if (model.toPhysicalCovector === undefined)
    return fail("covector-action-unavailable");
  function length(values: readonly number[]): number {
    let value: number = 0;
    for (const entry of values) value = Math.hypot(value, entry);
    return value;
  }
  function spend(amount: number): IAutoMovieResult<null, IAutoMovieRecoveryError.ISceneBudget> | null {
    if (amount < 0 || amount > options.maxWork - result.report.work)
      return null;
    const charged: ReturnType<typeof charge> = charge(amount);
    if (charged?.success === false) return charged;
    result.report.work += amount;
    return { success: true, value: null };
  }
  const scanned: ReturnType<typeof spend> = spend(8 * m);
  if (scanned === null) return fail("auxiliary-work-unavailable");
  if (!scanned.success) return scanned;
  let Z: number = 0,
    physicalZ: number = 0,
    H: number = 0;
  for (let at: number = 0; at < m; at++) {
    Z += model.rows[at]!.indices.length;
    physicalZ += model.physicalRows[at]!.indices.length;
    if (weights[at]! < 0)
      throw new Error("camera-sqp: nonnegative baseline weights required");
    if (at > 0 && weights[at]! > 0) H++;
  }
  result.report.selectedRows = H;
  const base: number = 2 * (Z + physicalZ) + 3 * m + 2 * n + 128;
  const initialExtra: number = 32 * n + 16 * m + 1024;
  if (
    base + initialExtra > options.maxEntries ||
    options.retainedEntries + initialExtra > options.maxResidentEntries
  )
    return fail("auxiliary-capacity-unavailable");
  const initialized: ReturnType<typeof spend> = spend(16 * (Z + physicalZ + n + m));
  if (initialized === null) return fail("auxiliary-work-unavailable");
  if (!initialized.success) return initialized;
  const map: Int32Array = new Int32Array(n).fill(-1);
  const c: number[] = new Array<number>(n).fill(0);
  const coordinates: number[] = [];
  for (let at: number = 0; at < m; at++) {
    const row: IAutoMovieSimplexAtom = model.rows[at]!;
    if (
      row.indices.length !== row.values.length ||
      row.offset !== model.physicalRows[at]!.offset ||
      row.offset < 0 ||
      (at === 0 && row.offset !== 0)
    )
      throw new Error(
        "camera-sqp: identical feasible original offsets required",
      );
    if (at > 0 && weights[at]! > 0) result.selected.push(at);
    for (let entry: number = 0; entry < row.indices.length; entry++) {
      const axis: number = row.indices[entry]!,
        value: number = row.values[entry]!;
      if (axis < 0 || axis >= n)
        throw new Error("camera-sqp: admitted coordinates required");
      if (at === 0) c[axis] = value;
      else if (weights[at]! > 0 && value !== 0) map[axis] = -2;
    }
  }
  for (let axis: number = 0; axis < n; axis++)
    if (map[axis] === -2) {
      map[axis] = coordinates.length;
      coordinates.push(axis);
    }
  const q: number = coordinates.length;
  result.report.coordinates = q;
  if (H > q) return fail("working-rows-dependent-or-wide");
  const extra: number = initialExtra + 3 * q * H + 2 * H * H + 32 * H;
  const reserve: number =
    192 * options.maxSweeps * (q + H) * H * H +
    256 * q * H * H +
    1024 * (Z + physicalZ + n + m + H * H) +
    512 * n * n +
    8192;
  if (
    base + extra > options.maxEntries ||
    options.retainedEntries + extra > options.maxResidentEntries ||
    q * H > options.maxEntries ||
    H * H > options.maxEntries
  )
    return fail("auxiliary-capacity-unavailable");
  const reserved: ReturnType<typeof spend> = spend(reserve);
  if (reserved === null) return fail("auxiliary-work-unavailable");
  if (!reserved.success) return reserved;
  let factor: IAutoMovieSingularDecomposition | null = null;
  const z: number[] = c.map((value: number): number => -value);
  const lambda: number[] = new Array<number>(H).fill(0);
  if (H > 0) {
    const transpose: number[][] = Array.from({ length: q }, (): number[] =>
      new Array<number>(H).fill(0),
    );
    const right: number[] = [];
    for (let column: number = 0; column < H; column++) {
      const row: IAutoMovieSimplexAtom = model.rows[result.selected[column]!]!;
      let value: number = row.offset;
      for (let entry: number = 0; entry < row.indices.length; entry++) {
        const axis: number = row.indices[entry]!,
          coefficient: number = row.values[entry]!;
        value += coefficient * c[axis]!;
        if (coefficient !== 0) transpose[map[axis]!]![column] = coefficient;
      }
      right.push(value);
    }
    try {
      factor = AutoMovieEngineMath.decomposeSingularMatrix(transpose, {
        maxEntries: options.maxEntries,
        maxSweeps: options.maxSweeps,
        orthogonalityTolerance: 1e-12,
      });
    } catch (error: unknown) {
      if (
        error instanceof Error &&
        error.message.startsWith("singular-matrix:")
      )
        return fail("working-factor-unresolved");
      throw error;
    }
    const largest: number = factor.singularValues[0]!;
    const ratio: number = factor.singularValues[H - 1]! / largest;
    result.report.designRatio = largest > 0 ? ratio : null;
    if (
      largest <= 0 ||
      factor.numericalRank !== H ||
      ratio <= options.minimumSingularRatio
    )
      return fail("working-rank-unresolved");
    for (let k: number = 0; k < H; k++) {
      let projection: number = 0;
      for (let at: number = 0; at < H; at++)
        projection += factor.rightColumns[k]![at]! * right[at]!;
      const amount: number = projection / factor.singularValues[k]!;
      for (let at: number = 0; at < q; at++)
        z[coordinates[at]!]! += factor.leftColumns[k]![at]! * amount;
    }
  }
  let physical: number[] = model.fromMetric(z);
  if (physical.length !== n)
    throw new Error("camera-sqp: physical metric action changed coordinates");
  function equalityRight(step: readonly number[]): number[] {
    return result.selected.map((at: number): number => {
      const row: IAutoMovieSimplexAtom = model.physicalRows[at]!;
      let value: number = row.offset;
      for (let entry: number = 0; entry < row.indices.length; entry++)
        value -= row.values[entry]! * step[row.indices[entry]!]!;
      return value;
    });
  }
  const beforeRight: number[] = equalityRight(physical);
  const beforeError: number = beforeRight.reduce(
    (maximum: number, value: number): number =>
      Math.max(maximum, Math.abs(value)),
    0,
  );
  result.report.equalityBeforeRefinement = beforeError;
  if (factor !== null && beforeError > 0) {
    result.report.refinementAttempted = true;
    const adjustment: number[] = new Array<number>(n).fill(0);
    for (let k: number = 0; k < H; k++) {
      let projection: number = 0;
      for (let at: number = 0; at < H; at++)
        projection += factor.rightColumns[k]![at]! * beforeRight[at]!;
      const amount: number = projection / factor.singularValues[k]!;
      for (let at: number = 0; at < q; at++)
        adjustment[coordinates[at]!]! += factor.leftColumns[k]![at]! * amount;
    }
    for (let at: number = 0; at < n; at++) z[at]! += adjustment[at]!;
    physical = model.fromMetric(z);
    if (physical.length !== n)
      throw new Error("camera-sqp: physical metric action changed coordinates");
    const afterRight: number[] = equalityRight(physical);
    const afterError: number = afterRight.reduce(
      (maximum: number, value: number): number =>
        Math.max(maximum, Math.abs(value)),
      0,
    );
    if (afterError >= beforeError)
      return fail("working-equality-refinement-unresolved");
  }
  if (factor !== null)
    for (let k: number = 0; k < H; k++) {
      let projection: number = 0;
      for (let at: number = 0; at < q; at++)
        projection +=
          factor.leftColumns[k]![at]! *
          (z[coordinates[at]!]! + c[coordinates[at]!]!);
      const amount: number = -projection / factor.singularValues[k]!;
      for (let at: number = 0; at < H; at++)
        lambda[at]! += factor.rightColumns[k]![at]! * amount;
    }
  if (!lambda.every((value: number): boolean => value >= 0))
    return fail("working-dual-or-step-unresolved");
  const stationarity: number[] = model.toPhysicalCovector(z);
  if (physical.length !== n || stationarity.length !== n)
    throw new Error("camera-sqp: physical metric action changed coordinates");
  let equality: number = 0,
    violation: number = 0,
    scale: number = 1,
    selectedAt: number = 0;
  for (let at: number = 0; at < m; at++) {
    const row: IAutoMovieSimplexAtom = model.physicalRows[at]!;
    const selected: boolean = at > 0 && result.selected[selectedAt] === at;
    const multiplier: number =
      at === 0 ? 1 : selected ? lambda[selectedAt++]! : 0;
    let value: number = -row.offset;
    for (let entry: number = 0; entry < row.indices.length; entry++) {
      const axis: number = row.indices[entry]!,
        coefficient: number = row.values[entry]!;
      value += coefficient * physical[axis]!;
      stationarity[axis]! += multiplier * coefficient;
      // An overflowing dot would turn to NaN on its next opposite term.
      // Detects overflow of this code's own arithmetic, so no NaN reaches the solvers.
      if (
        Math.abs(value) === Infinity ||
        Math.abs(stationarity[axis]) === Infinity
      )
        return fail("full-affine-qp-unqualified");
      if (at === 0) scale = Math.max(scale, Math.abs(coefficient));
    }
    if (at > 0) {
      violation = Math.max(violation, value);
      if (selected) equality = Math.max(equality, Math.abs(value));
    }
  }
  const residual: number = stationarity.reduce(
    (maximum: number, value: number): number =>
      Math.max(maximum, Math.abs(value)),
    0,
  );
  Object.assign(result.report, {
    maximumViolation: violation,
    equalityResidual: equality,
    stationarityResidual: residual,
    stationarityScale: scale,
  });
  // Detects overflow of this code's own arithmetic, so no NaN reaches the solvers.
  if (
    [residual, violation, equality, scale].some(
      (value: number): boolean => Math.abs(value) === Infinity,
    ) ||
    violation > tolerance ||
    equality > tolerance ||
    residual > tolerance * scale
  )
    return fail("full-affine-qp-unqualified");
  result.report.qualified = true;
  result.sqpStep = physical;
  result.multipliers = lambda;
  const norm: number = length(physical),
    weight: number = Math.min(1, norm * norm);
  result.report.mixWeight = weight;
  result.report.nominalMixWeight = weight;
  if (weight <= 0 || weight >= 1)
    return fail(
      weight === 1 ? "baseline-weight-one" : "zero-or-unresolved-sqp-norm",
    );
  const mixture: IAutoMovieRecoverySqpMix = mixRecoveryFeasibleSqpStep(
    model.physicalRows,
    physical,
    tilted,
    weight,
  );
  Object.assign(result.report, {
    mixWeight: mixture.weight,
    numericalMixAttempted: mixture.numericalAttempted,
    numericalMixSupported: mixture.numericalSupported,
  });
  if (mixture.step === null) return fail("mixed-affine-descent-unresolved");
  const mixed: number[] = mixture.step;
  result.step = mixed;
  result.report.reason = mixture.numericalSupported
    ? "full-affine-qp-numerical-mixture"
    : "full-affine-qp-mixed";
  if (factor === null) return { success: true, value: result };
  const retainedFactor: NonNullable<typeof factor> = factor;
  const mixedNorm: number = length(mixed);
  const tightening: IAutoMovieRecoverySqpTightening =
    chooseRecoverySqpTightening(
      model.physicalRows,
      result.selected,
      lambda,
      mixed,
      norm,
      mixedNorm,
    );
  result.report.correctionTightening = tightening;
  result.correct = (values: readonly number[]): number[] | null => {
    if (result.report.correctionAttempted)
      throw new Error("camera-sqp: one correction per base model required");
    result.report.correctionAttempted = true;
    if (values.length !== H) {
      result.report.correctionFailure = "trial-values-unresolved";
      return null;
    }
    if (tightening.value === null) {
      result.report.correctionFailure = "target-unresolved";
      return null;
    }
    const right: number[] = [];
    for (let index: number = 0; index < H; index++) {
      const margin: number =
        length(model.physicalRows[result.selected[index]!]!.values) *
        tightening.value;
      const value: number = -values[index]! - margin;
      // The desired negative margin must survive in this RHS; the RHS itself may be positive.
      if (margin <= 0 || value >= -values[index]!) {
        result.report.correctionFailure = "trial-target-unresolved";
        return null;
      }
      right.push(value);
    }
    const correction: number[] = new Array<number>(n).fill(0);
    for (let k: number = 0; k < H; k++) {
      let projection: number = 0;
      for (let at: number = 0; at < H; at++)
        projection += retainedFactor.rightColumns[k]![at]! * right[at]!;
      const amount: number = projection / retainedFactor.singularValues[k]!;
      for (let at: number = 0; at < q; at++)
        correction[coordinates[at]!]! +=
          retainedFactor.leftColumns[k]![at]! * amount;
    }
    const answer: number[] = model.fromMetric(correction);
    if (answer.length !== n) {
      result.report.correctionFailure = "correction-unresolved";
      return null;
    }
    if (length(answer) > mixedNorm) {
      result.report.correctionFailure = "correction-too-large";
      return null;
    }
    for (let at: number = 0; at < H; at++) {
      const row: IAutoMovieSimplexAtom =
        model.physicalRows[result.selected[at]!]!;
      let value: number = -right[at]!;
      for (let entry: number = 0; entry < row.indices.length; entry++)
        value += row.values[entry]! * answer[row.indices[entry]!]!;
      if (Math.abs(value) > tolerance * Math.max(1, Math.abs(right[at]!))) {
        result.report.correctionFailure = "correction-equality-unresolved";
        return null;
      }
    }
    result.report.correctionSupported = true;
    return answer;
  };
  return { success: true, value: result };
}
