import type {
  AutoMovieRecoveryBudgetCallback,
  IAutoMovieRecoveryError,
  IAutoMovieRecoveryFeasibleDirection,
  IAutoMovieRecoveryFeasibleDirectionReport,
  IAutoMovieRecoveryFeasibleFit,
  IAutoMovieRecoveryFeasibleModel,
  IAutoMovieRecoveryFeasibleProblem,
  IAutoMovieRecoveryFeasibleTrialSelection,
  IAutoMovieRecoveryFeasibleTrials,
  IAutoMovieRecoverySqpArc,
  IAutoMovieRecoverySqpOptions,
  IAutoMovieRecoverySqpReport,
  IAutoMovieRecoveryUntiltedEstimate,
  IAutoMovieResult,
  IAutoMovieSimplexAtom,
  IAutoMovieSimplexBudget,
} from "@automovie/interface";

import { createRecoveryFeasibleSqpArc } from "./createRecoveryFeasibleSqpArc";
import { selectRecoveryFeasibleTrial } from "./selectRecoveryFeasibleTrial";
import { solveRecoveryFeasibleDirection } from "./solveRecoveryFeasibleDirection";

/**
 * Refine a caller-defined feasible state under bounded full and half trials,
 * model work and its original gates.
 */
export function refineRecoveryFeasibleState<State>(
  problem: IAutoMovieRecoveryFeasibleProblem<State>,
  maxTrials: number,
  tolerance: number,
  directionBudget: IAutoMovieSimplexBudget,
  checkpoint: AutoMovieRecoveryBudgetCallback.Checkpoint,
  charge: AutoMovieRecoveryBudgetCallback.Charge,
  acceleration?: IAutoMovieRecoverySqpOptions,
): IAutoMovieResult<IAutoMovieRecoveryFeasibleFit<State>, IAutoMovieRecoveryError.IInterruption, null> {
  if (maxTrials < 1 || tolerance <= 0 || tolerance >= 1)
    throw new Error("camera-feasible: termination and trial limits required");
  if (
    problem.requestUntiltedEstimate === true &&
    problem.accepted === undefined
  )
    throw new Error(
      "camera-feasible: requested estimate requires an accepted owner",
    );
  let state: State = problem.initial;
  const evaluated: ReturnType<typeof problem.evaluate> = problem.evaluate(state);
  if (evaluated !== null && typeof evaluated === "object") return evaluated;
  if (evaluated === null)
    throw new Error("camera-feasible: actual feasible initial state required");
  let cost: number = evaluated;
  const initialCost: number = cost;
  let iterations: number = 0,
    acceptedSteps: number = 0,
    directionWork: number = 0;
  let stationarity: number | null = null,
    complementarity: number | null = null;
  let stationarityScale: number | null = null,
    normalKktQualified: boolean = false;
  let objectiveMultiplier: number | null = null;
  let lastDirection: IAutoMovieRecoveryFeasibleDirectionReport | null = null;
  let lastSqp: IAutoMovieRecoverySqpReport | null = null;
  const trials: IAutoMovieRecoveryFeasibleTrials = {
    baseline: 0,
    nominal: 0,
    numerical: 0,
    corrected: 0,
    half: 0,
    qualifiedUnselected: 0,
    infeasible: 0,
    nondecreasing: 0,
    armijo: 0,
    lastFailure: null,
    work: 0,
  };
  let termination: IAutoMovieRecoveryFeasibleFit<State>["termination"] =
    "iteration-budget";
  while (true) {
    const prepared: ReturnType<typeof problem.linearize> = problem.linearize(state);
    if ("success" in prepared) return prepared;
    const model: IAutoMovieRecoveryFeasibleModel = prepared;
    if (
      model.rows.length !== model.physicalRows.length ||
      model.rows.length < 1
    )
      throw new Error(
        "camera-feasible: matching complete metric and physical populations required",
      );
    const metadataWork: number = 4 * model.physicalRows.length;
    const metadata: ReturnType<typeof charge> = charge(metadataWork);
    if (metadata?.success === false) return metadata;
    const physicalWork: number =
      16 *
        model.physicalRows.reduce(
          (sum: number, row: IAutoMovieSimplexAtom): number =>
            sum + row.indices.length,
          0,
        ) +
      8 * model.width +
      16 * model.physicalRows.length +
      32;
    const physical: ReturnType<typeof charge> = charge(physicalWork);
    if (physical?.success === false) return physical;
    const directionResult: ReturnType<typeof solveRecoveryFeasibleDirection> =
      solveRecoveryFeasibleDirection(
        model.width,
        model.rows,
        tolerance * tolerance,
        directionBudget,
        charge,
      );
    if (!directionResult.success) return directionResult;
    const direction: IAutoMovieRecoveryFeasibleDirection = directionResult.value;
    directionWork += direction.work + physicalWork + metadataWork;
    lastDirection = {
      termination: direction.termination,
      gamma: direction.gamma,
      objective: direction.objective,
      gap: direction.gap,
      maximumViolation: direction.maximumViolation,
      complementarity: direction.complementarity,
      arithmeticAllowance: direction.arithmeticAllowance,
      simplexResidual: direction.simplexResidual,
      stationarityResidual: direction.stationarityResidual,
      stationarityAllowance: direction.stationarityAllowance,
      returnedRowsQualified: direction.returnedRowsQualified,
      reconstructionRowsQualified: direction.reconstructionRowsQualified,
      aggregateAllowance: direction.aggregateAllowance,
      minimumPriceAllowance: direction.minimumPriceAllowance,
      gapAllowance: direction.gapAllowance,
      gapUpperBound: direction.gapUpperBound,
      exactGapTargetMet: direction.exactGapTargetMet,
      roundoffLimited: direction.roundoffLimited,
      certified: direction.certified,
      iterations: direction.iterations,
      work: direction.work,
    };
    objectiveMultiplier = direction.multipliers[0]!;
    const gradient: number[] = new Array<number>(model.width).fill(0);
    let gradientScale: number = 1;
    complementarity = objectiveMultiplier >= Math.sqrt(tolerance) ? 0 : null;
    for (let at: number = 0; at < model.physicalRows.length; at++) {
      const row: IAutoMovieSimplexAtom = model.physicalRows[at]!;
      if (
        row.offset !== model.rows[at]!.offset ||
        row.offset < 0 ||
        row.indices.length !== row.values.length
      )
        throw new Error("camera-feasible: identical feasible offsets required");
      const multiplier: number =
        direction.multipliers[at]! / objectiveMultiplier;
      for (let entry: number = 0; entry < row.indices.length; entry++) {
        const axis: number = row.indices[entry]!;
        if (axis < 0 || axis >= model.width)
          throw new Error("camera-feasible: physical tangent required");
        if (complementarity !== null)
          gradient[axis]! += multiplier * row.values[entry]!;
        if (at === 0)
          gradientScale = Math.max(gradientScale, Math.abs(row.values[entry]!));
      }
      if (complementarity !== null)
        complementarity = Math.max(
          complementarity,
          Math.abs(multiplier * row.offset),
        );
    }
    stationarity =
      complementarity === null
        ? null
        : gradient.reduce(
            (maximum: number, value: number): number =>
              Math.max(maximum, Math.abs(value)),
            0,
          );
    stationarityScale = gradientScale;
    normalKktQualified =
      stationarity !== null &&
      complementarity !== null &&
      stationarity <= tolerance * gradientScale &&
      complementarity <= tolerance;
    // Diagnostics describe this model even when its QP is incomplete. Such a
    // model still cannot supply a successful nonlinear termination or trial.
    if (!direction.certified) {
      termination = "direction-incomplete";
      break;
    }
    if (normalKktQualified) {
      termination = "kkt";
      break;
    }
    if (iterations >= maxTrials) {
      termination = "iteration-budget";
      break;
    }
    const step: number[] = model.fromMetric(direction.step);
    if (step.length !== model.width)
      throw new Error("camera-feasible: physical direction required");
    const slopes: number[] = model.physicalRows.map(
      (row: IAutoMovieSimplexAtom): number =>
        row.indices.reduce(
          (sum: number, axis: number, entry: number): number =>
            sum + row.values[entry]! * step[axis]!,
          0,
        ),
    );
    if (
      direction.gamma >= 0 ||
      direction.objective >= 0 ||
      slopes[0]! >= 0 ||
      model.physicalRows.some(
        (row: IAutoMovieSimplexAtom, at: number): boolean =>
          row.offset === 0 && slopes[at]! >= 0,
      )
    ) {
      termination = "abnormal-or-stalled";
      break;
    }
    let arc: IAutoMovieRecoverySqpArc | null = null;
    let mixedSlope: number = slopes[0]!;
    if (
      acceleration !== undefined &&
      problem.constraintValues !== undefined &&
      maxTrials - iterations >= 2
    ) {
      const arcResult: ReturnType<typeof createRecoveryFeasibleSqpArc> = createRecoveryFeasibleSqpArc(
        model,
        direction.multipliers,
        step,
        tolerance,
        {
          ...acceleration,
          maxWork: Math.max(
            0,
            Math.min(
              acceleration.maxWork,
              directionBudget.maxWork - direction.work,
            ),
          ),
        },
        charge,
      );
      if (!arcResult.success) return arcResult;
      arc = arcResult.value;
      lastSqp = arc.report;
      directionWork += arc.report.work;
      if (arc.step !== null) {
        mixedSlope = model.physicalRows[0]!.indices.reduce(
          (sum: number, axis: number, entry: number): number =>
            sum + model.physicalRows[0]!.values[entry]! * arc!.step![axis]!,
          0,
        );
      }
    }
    const selection: ReturnType<typeof selectRecoveryFeasibleTrial<State>> =
      selectRecoveryFeasibleTrial(
        problem,
        state,
        cost,
        step,
        slopes[0]!,
        arc,
        mixedSlope,
        maxTrials - iterations,
        trials,
        checkpoint,
        charge,
      );
    if (!selection.success) return selection;
    const selected: IAutoMovieRecoveryFeasibleTrialSelection<State> = selection.value;
    iterations += selected.iterations;
    if (!selected.accepted) {
      if (selected.stalled) termination = "abnormal-or-stalled";
      break;
    }
    if (selected.increment === null)
      throw new Error("camera-feasible: selected actual increment required");
    let notified: ReturnType<NonNullable<typeof problem.accepted>>;
    if (problem.requestUntiltedEstimate === true) {
      const estimateCharge: ReturnType<typeof charge> = charge(32);
      if (estimateCharge?.success === false) return estimateCharge;
      directionWork += 32;
      const estimate: IAutoMovieRecoveryUntiltedEstimate | null =
        arc?.report.qualified === true
          ? {
              width: model.width,
              rowCount: model.physicalRows.length,
              selected: arc.selected,
              multipliers: arc.multipliers,
            }
          : null;
      notified = problem.accepted!(
        state,
        selected.increment,
        cost,
        selected.cost,
        estimate,
      );
    } else notified = problem.accepted?.(state, selected.increment, cost, selected.cost);
    if (notified?.success === false) return notified;
    state = selected.state;
    cost = selected.cost;
    acceptedSteps++;
  }
  const value: IAutoMovieRecoveryFeasibleFit<State> = {
    state,
    converged: termination === "kkt",
    termination,
    iterations,
    acceptedSteps,
    initialCost,
    finalCost: cost,
    tolerance,
    objectiveMultiplier,
    stationarity,
    stationarityScale,
    normalKktQualified,
    complementarity,
    directionWork,
    lastDirection,
    lastSqp,
    trials,
  };
  return { success: true, value };
}
