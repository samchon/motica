import {
  AutoMovieEngineMath,
  AutoMovieEngineSparseQuadratic,
} from "@automovie/engine";
import type {
  IAutoMovieConstraintError,
  IAutoMovieMotionHumanQuadraticProgram,
  IAutoMovieResult,
} from "@automovie/interface";

type Step = IAutoMovieResult<Float64Array, IAutoMovieConstraintError.IQuadratic, null>;

/**
 * Prepare one arm linearisation as a sparse quadratic program.
 *
 * A soft interval uses a nonnegative epigraph variable whose linear cost is
 * the current merit penalty; its least feasible value is the violation.
 * Positive penalty changes update those costs, as Clarabel's vector data
 * updates do, and a zero penalty omits the epigraph rows. TrajOpt's trust
 * retries change bounds (tesseract-robotics/trajopt 23335de,
 * `trajopt_sco/src/optimizers.cpp`,
 * `BasicTrustRegionSQP::setTrustBoxConstraints`), and the shared solver keeps
 * its symbolic factorization across them (Clarabel.rs b6aa042,
 * `src/qdldl/qdldl.rs`). A row whose activity stays in its interval across
 * the trust box needs no epigraph.
 */
export function prepareHumanArmTrajectoryQuadratic(
  model: IAutoMovieMotionHumanQuadraticProgram.IProblem,
): (trust: readonly IInterval[], penalty: number) => Step {
  let penalized: ReturnType<typeof prepareProgram> | undefined;
  let unpenalized: ReturnType<typeof prepareProgram> | undefined;
  let screened:
    | (IRowScreen & { solve: ReturnType<typeof prepareProgram> })
    | undefined;
  return (
    trust: readonly IInterval[],
    penalty: number,
  ): Step => {
    if (penalty === 0)
      return (unpenalized ??= prepareProgram(model, false))(trust, penalty);
    if (penalized === undefined && Number.isFinite(penalty) && penalty > 0) {
      if (screened === undefined) {
        const omitted: IRow[] = [];
        const solve: ReturnType<typeof prepareProgram> = prepareProgram(
          model,
          true,
          { box: trust, omitted },
        );
        if (omitted.length === 0) penalized = solve;
        else
          screened = {
            solve,
            box: trust.map(({ l, u }): IInterval => ({ l, u })),
            omitted,
          };
      }
      if (
        screened !== undefined &&
        trust.length === screened.box.length &&
        screened.box.every(
          ({ l, u }, i): boolean => l <= trust[i]!.l && trust[i]!.u <= u,
        )
      ) {
        const step: Step = screened.solve(trust, penalty);
        if (
          step.success &&
          screened.omitted.every((row): boolean => satisfies(row, step.value))
        )
          return step;
      }
    }
    // A larger box or a solver error falls back to the full original program.
    screened = undefined;
    return (penalized ??= prepareProgram(model, true))(trust, penalty);
  };
}

/** Bind the sparse structure for a model with or without paid violations. */
function prepareProgram(
  model: IAutoMovieMotionHumanQuadraticProgram.IProblem,
  soft: boolean,
  screen?: IRowScreen,
): (trust: readonly IInterval[], penalty: number) => Step {
  const linear: number[] = Array.from(model.q);
  const lower: number[] = [];
  const upper: number[] = [];
  const columns: IEntry[][] = linear.map((): IEntry[] => []);

  function add(
    terms: Iterable<readonly [number, number]>,
    l: number,
    u: number,
  ): void {
    const row: number = lower.length;
    lower.push(l);
    upper.push(u);
    for (const [column, value] of terms)
      if (value !== 0) columns[column]!.push({ row, value });
  }

  for (const row of model.rows) {
    const { index, coef, l, u, weight }: IRow = row;
    if ((!soft && weight !== undefined) || (l === -Infinity && u === Infinity))
      continue;
    const terms: Map<number, number> = new Map();
    let repeated: boolean = false;
    index.forEach((column: number, i: number): void => {
      const previous: number | undefined = terms.get(column);
      const coefficient: number = coef[i]!;
      if (previous !== undefined && coefficient !== 0) repeated = true;
      const value: number = (previous ?? 0) + coefficient;
      if (value === 0) terms.delete(column);
      else terms.set(column, value);
    });
    if (weight === undefined) add(terms, l, u);
    else if (terms.size !== 0) {
      if (
        screen !== undefined &&
        !repeated &&
        enclosed(row, terms, screen.box)
      ) {
        screen.omitted.push(row);
        continue;
      }
      const slack: number = linear.length;
      linear.push(0);
      columns.push([]);
      if (l !== -Infinity) {
        terms.set(slack, 1);
        add(terms, l, Infinity);
      }
      if (u !== Infinity) {
        terms.set(slack, -1);
        add(terms, -Infinity, u);
      }
      add([[slack, 1]], 0, Infinity);
    }
  }
  const trustStart: number = lower.length;
  for (let i: number = 0; i < model.n; ++i) add([[i, 1]], 0, 0);

  const curvature: IEntry[][] = columns.map((): IEntry[] => []);
  for (let row: number = 0; row < model.n; ++row) {
    const band: Float64Array = model.p[row]!;
    for (
      let off: number = 0;
      off < band.length && row + off < model.n;
      ++off
    )
      if (band[off] !== 0)
        curvature[row + off]!.push({ row, value: band[off]! });
  }

  const constraints: AutoMovieEngineSparseQuadratic.IMatrix = csc(
    lower.length,
    columns,
  );
  const hessian: AutoMovieEngineSparseQuadratic.IMatrix = csc(
    linear.length,
    curvature,
  );
  const prepared: AutoMovieEngineSparseQuadratic.IPrepared =
    AutoMovieEngineSparseQuadratic.prepare({ hessian, constraints });
  let appliedPenalty: number | undefined;
  return (
    trust: readonly IInterval[],
    penalty: number,
  ): Step => {
    if (appliedPenalty !== penalty) {
      linear.fill(penalty, model.n);
      appliedPenalty = penalty;
    }
    for (let i: number = 0; i < model.n; ++i) {
      lower[trustStart + i] = trust[i]!.l;
      upper[trustStart + i] = trust[i]!.u;
    }
    const result: ReturnType<typeof prepared.solve> = prepared.solve({
      hessian,
      constraints,
      linear,
      lower,
      upper,
    });
    if (!result.success) return result;
    const step: Float64Array = new Float64Array(model.n);
    for (let i: number = 0; i < model.n; ++i) step[i] = result.value.x[i]!;
    return { success: true, value: step };
  };
}

/**
 * HiGHS v1.12.0 (755a8e027a99a8d4ecf153a8dde4b2a767cdf384, MIT),
 * `highs/presolve/HPresolve.cpp::isRedundant` and
 * `highs/util/HighsLinearSumBounds.cpp`: select the variable bound by each
 * coefficient's sign, then compare the row's activity range to its interval.
 * Round products and partial sums outward in binary64 before omitting a cost.
 */
function enclosed(
  { l, u }: IRow,
  terms: ReadonlyMap<number, number>,
  box: readonly IInterval[],
): boolean {
  let lower: number = 0;
  let upper: number = 0;
  for (const [column, coefficient] of terms) {
    const bound: IInterval | undefined = box[column];
    if (bound === undefined || bound.l > bound.u) return false;
    if (l !== -Infinity)
      lower = outward(
        lower +
          outward(coefficient * (coefficient > 0 ? bound.l : bound.u), false),
        false,
      );
    if (u !== Infinity)
      upper = outward(
        upper +
          outward(coefficient * (coefficient > 0 ? bound.u : bound.l), true),
        true,
      );
  }
  return l <= lower && upper <= u;
}

/** A solver may return a step just outside its trust bounds within tolerance. */
function satisfies({ index, coef, l, u }: IRow, step: Float64Array): boolean {
  let value: number = 0;
  for (let i: number = 0; i < index.length; ++i)
    if (coef[i] !== 0) value += coef[i]! * step[index[i]!]!;
  return Number.isFinite(value) && l <= value && value <= u;
}

/** An unbounded activity side cannot certify a finite row bound. */
function outward(value: number, upper: boolean): number {
  return Math.abs(value) < Number.MAX_VALUE
    ? AutoMovieEngineMath.adjacentFloat64(value, upper)
    : upper
      ? Infinity
      : -Infinity;
}

/** Compress entries already in row order within their columns. */
function csc(
  rows: number,
  columns: readonly (readonly IEntry[])[],
): AutoMovieEngineSparseQuadratic.IMatrix {
  const start: number[] = [0];
  const index: number[] = [];
  const value: number[] = [];
  for (const entries of columns) {
    for (const entry of entries) {
      index.push(entry.row);
      value.push(entry.value);
    }
    start.push(index.length);
  }
  return { rows, columns: columns.length, start, index, value };
}

/** One coefficient in a column. */
interface IEntry {
  row: number;
  value: number;
}

type IRow = IAutoMovieMotionHumanQuadraticProgram.IRow;

/** The mutable bounds of one trust row. */
type IInterval = Pick<IRow, "l" | "u">;

/** The trust box and the soft rows enclosed by it. */
interface IRowScreen {
  box: readonly IInterval[];
  omitted: IRow[];
}
