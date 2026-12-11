import { humanCalibratedValue } from "../../result/humanCalibratedValue";
import {
  AutoMovieEngineLoftRelief,
  AutoMovieEngineSolidVector,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieLoftRelief,
} from "@automovie/interface";

import type { AutoMovieHumanConicReliefRecentre } from "../../../generation/AutoMovieHumanConicReliefRecentre";
import { normalizeHumanDirection as unit } from "../../kinematics/direction/normalizeHumanDirection";
import { humanConicReliefRecentreAngle } from "./humanConicReliefRecentreAngle";
import { humanConicReliefRecentreComposed } from "./humanConicReliefRecentreComposed";
import { humanConicReliefRecentreLay } from "./humanConicReliefRecentreLay";
import { humanConicReliefRecentreRows } from "./humanConicReliefRecentreRows";

/**
 * Every stored net re-expressed on the made wall, in the stored order (the namespace's text).
 *
 * @evidence contracts/development/implementation.md#principled-implementation Each target is the one height that puts the new figure's point on the stored skin (or, for a kept axis, the stored height of the same skin point); the net is the least squares of a tensor spline on a tensor grid, which separates into one solve per direction.
 * @evidence contracts/development/implementation.md#clear-and-simple-structure Per net: lay the window, read the targets row by row, solve along the phases and along the stations.
 * @evidence contracts/development/implementation.md#prohibited-implementation-shortcuts A row without a target is left out and counted; a kept axis on skin that left its section plane is refused; no height is clamped and no residual hidden.
 * @evidence contracts/development/implementation.md#efficient-algorithms Linear in the samples times the nets before, with two dense solves of at most a net's columns.
 * @evidence contracts/development/implementation.md#reuse-equivalent-work A net's two normal matrices are factored once and serve every row and column; each target reads the nets already converted.
 * @evidence contracts/development/implementation.md#bound-retention-and-release-resources One target grid lives per net; the result holds the nets alone.
 */
export function humanConicReliefRecentreConvert(props: AutoMovieHumanConicReliefRecentre.IProps): INet[] {
  const samples: number = props.samples ?? 4;
  if (samples < 2) throw new Error("relief recentre: at least two samples per span are needed");
  const out: INet[] = [];
  const made: IAutoMovieLoftRelief[] = [];
  props.reliefs.forEach((stored: IAutoMovieLoftRelief, index: number): void => {
    const laid: IAutoMovieLoftRelief = props.lay === undefined ? humanConicReliefRecentreLay(props, index) : props.lay(humanConicReliefRecentreLay(props, index), stored);
    const kept: boolean =
      stored.turn === undefined && laid.turn === undefined && laid.axis.every((x: number, c: number): boolean => x === stored.axis[c]);
    const sampled: IConvertSampled = humanConicReliefRecentreRows(props, laid);
    const columns: number = samples * (laid.columns - 3);
    const width: number = laid.phases.end - laid.phases.start;
    const phases: number[] = Array.from({ length: columns }, (_: unknown, j: number): number => laid.phases.start + (width * (j + 0.5)) / columns);
    let mode: INet["mode"] = kept ? "carried" : "cast";
    const targets: number[][] = [];
    const observed: number[] = [];
    let unobserved: number = sampled.skipped;
    sampled.stations.forEach((s: number, i: number): void => {
      const frame = props.stored.axis.at(s);
      const normal: AutoMovieHumanConicReliefRecentre.V3 = unit(AutoMovieEngineSolidVector.cross(frame.u, frame.v));
      const flat: boolean = planar(props.reliefs, index, s, normal);
      const row: number[] = [];
      for (const t of phases) {
        const q: AutoMovieHumanConicReliefRecentre.V3 = humanConicReliefRecentreComposed(props.made, made, index, s, t);
        const start: number = humanConicReliefRecentreAngle(props.stored.axis, s, q);
        let height: number | null = null;
        if (kept) {
          // The stored address of the same skin point: the nearest point of the stored skin before this net, in the section plane.
          if (!flat) throw new Error("relief recentre: " + stored.name + " keeps its axis on skin that left its section plane at station " + s);
          function offset(tau: number): number {
            const [p0, p1]: AutoMovieHumanConicReliefRecentre.V3[] = [humanConicReliefRecentreComposed(props.stored, props.reliefs, index, s, tau - 1e-6), humanConicReliefRecentreComposed(props.stored, props.reliefs, index, s, tau + 1e-6)];
            return AutoMovieEngineSolidVector.dot(AutoMovieEngineSolidVector.sub(humanConicReliefRecentreComposed(props.stored, props.reliefs, index, s, tau), q), unit(AutoMovieEngineSolidVector.sub(p1!, p0!)));
          }
          const tau: number | null = root(offset, start, 1e-5);
          if (tau !== null) height = AutoMovieEngineLoftRelief.height(stored, s, tau)[0];
        } else {
          const e: AutoMovieHumanConicReliefRecentre.V3 = humanCalibratedValue(AutoMovieEngineLoftRelief.along(laid, s, t));
          if (flat && Math.abs(AutoMovieEngineSolidVector.dot(e, normal)) <= PLANAR && Math.abs(AutoMovieEngineSolidVector.dot(stored.axis, normal)) <= PLANAR && (stored.turn === undefined || Math.abs(AutoMovieEngineSolidVector.dot(stored.turn, normal)) <= PLANAR)) {
            // Within the section plane: the stored phase at which the stored skin with this net crosses the line through `q` along `e`.
            const across: AutoMovieHumanConicReliefRecentre.V3 = unit(AutoMovieEngineSolidVector.cross(normal, e));
            const tau: number | null = root((x: number): number => AutoMovieEngineSolidVector.dot(AutoMovieEngineSolidVector.sub(humanConicReliefRecentreComposed(props.stored, props.reliefs, index + 1, s, x), q), across), start, 1e-6);
            if (tau !== null) height = AutoMovieEngineSolidVector.dot(AutoMovieEngineSolidVector.sub(humanConicReliefRecentreComposed(props.stored, props.reliefs, index + 1, s, tau), q), e);
          } else {
            mode = "skew";
            height = skew(props, index, s, start, q, e);
          }
        }
        if (height === null) break;
        row.push(height);
      }
      if (row.length === columns) {
        targets.push(row);
        observed.push(i);
      } else ++unobserved;
    });
    if (observed.length === 0) throw new Error("relief recentre: " + stored.name + " has no observed row");

    // The least squares, one direction at a time: along the phases for every observed row, then along the stations for every column.
    const across = design(phases.map((_: number, j: number): number => ((j + 0.5) / columns) * (laid.columns - 3)), laid.columns);
    const along = design(observed.map((i: number): number => sampled.parameters[i]!), laid.rows);
    const [freeRows, freeColumns]: [number, number] = [laid.rows - 6, laid.columns - 6];
    const reduced: number[][] = targets.map((row: number[]): number[] =>
      across.solve(Array.from({ length: freeColumns }, (_: unknown, b: number): number => across.matrix.reduce((sum: number, weight: number[], j: number): number => sum + weight[b]! * row[j]!, 0))),
    );
    const heights: number[] = new Array<number>(laid.rows * laid.columns).fill(0);
    for (let b: number = 0; b < freeColumns; ++b) {
      const column: number[] = along.solve(
        Array.from({ length: freeRows }, (_: unknown, a: number): number => along.matrix.reduce((sum: number, weight: number[], i: number): number => sum + weight[a]! * reduced[i]![b]!, 0)),
      );
      for (let a: number = 0; a < freeRows; ++a) heights[(a + 3) * laid.columns + b + 3] = column[a]!;
    }
    const fitted: IAutoMovieLoftRelief = { ...laid, heights };
    const finished: IAutoMovieLoftRelief = props.store === undefined ? fitted : props.store(fitted, stored);
    let [sum, worst]: [number, number] = [0, 0];
    observed.forEach((i: number, r: number): void =>
      phases.forEach((t: number, j: number): void => {
        const d: number = Math.abs(targets[r]![j]! - AutoMovieEngineLoftRelief.height(finished, sampled.stations[i]!, t)[0]);
        sum += d;
        worst = Math.max(worst, d);
      }),
    );
    made.push(finished);
    out.push({
      relief: finished,
      mode,
      rows: { observed: observed.length, unobserved, first: sampled.stations[observed[0]!]!, last: sampled.stations[observed.at(-1)!]! },
      residual: { mean: sum / (observed.length * columns), max: worst },
    });
  });
  return out;
}

type INet = AutoMovieHumanConicReliefRecentre.INet;

/**
 * Largest share of a direction along the path for it to count as lying in the section plane.
 */
const PLANAR: number = 1e-9;

/**
 * Weight of the second-difference fairness beside the data, relative to the data's own scale: it decides only what no sample sees.
 */
const FAIR: number = 1e-9;

/**
 * Whether every net of the first `count` whose window holds the station moves its points within the section plane.
 */
function planar(nets: readonly IAutoMovieLoftRelief[], count: number, station: number, normal: Readonly<AutoMovieVector3Tuple>): boolean {
  for (let k: number = 0; k < count; ++k) {
    const net: IAutoMovieLoftRelief = nets[k]!;
    if (station <= net.stations.start || station >= net.stations.end) continue;
    if (Math.abs(AutoMovieEngineSolidVector.dot(net.axis, normal)) > PLANAR || (net.turn !== undefined && Math.abs(AutoMovieEngineSolidVector.dot(net.turn, normal)) > PLANAR)) return false;
  }
  return true;
}

/**
 * A root of `f` by Newton's method on a central difference, from `start`; null when it does not settle.
 *
 * The functions solved here are a smooth skin's offset from a line, read in millimetres over a phase in radians, so a step of 1e-6 rad
 * differences them well above rounding and an offset under 1e-9 mm is the root.
 */
function root(f: (x: number) => number, start: number, step: number): number | null {
  let x: number = start;
  for (let i: number = 0; i < 40; ++i) {
    const y: number = f(x);
    if (Math.abs(y) === Infinity) return null;
    if (Math.abs(y) < 1e-9) return x;
    const slope: number = (f(x + step) - f(x - step)) / (2 * step);
    if (Math.abs(slope) === Infinity || slope === 0) return null;
    // A step is held to a quarter radian: the offset is monotone only near the root.
    x -= Math.max(-0.25, Math.min(0.25, y / slope));
  }
  return null;
}

/**
 * The four weights of a clamped-free uniform cubic B-spline at a parameter of `[0, count - 3]` and the first control they apply to:
 * `AutoMovieEngineLoftRelief`'s own basis, which this module needs as a design matrix and the engine keeps private.
 */
function weights(x: number, count: number): [number, number[]] {
  const i: number = Math.min(count - 4, Math.max(0, Math.floor(x)));
  const f: number = x - i;
  return [
    i,
    [
      (1 - f) ** 3 / 6,
      (3 * f ** 3 - 6 * f ** 2 + 4) / 6,
      (-3 * f ** 3 + 3 * f ** 2 + 3 * f + 1) / 6,
      f ** 3 / 6,
    ],
  ];
}

/**
 * The inverse of a net's normal matrix along one direction: `B^T B` over its free controls (all but the three outer rings) for samples
 * at the given parameters, with the second-difference fairness added, as a dense solve of a symmetric positive definite system.
 * Returns: The design matrix, samples by free controls, and a solver of `(B^T B + fairness) x = b`.
 */
function design(parameters: readonly number[], count: number): IDesignResult {
  const free: number = count - 6;
  const matrix: number[][] = parameters.map((x: number): number[] => {
    const row: number[] = new Array<number>(free).fill(0);
    const [first, w]: [number, number[]] = weights(x, count);
    for (let a: number = 0; a < 4; ++a) {
      const control: number = first + a - 3;
      if (control >= 0 && control < free) row[control] = w[a]!;
    }
    return row;
  });
  const normal: number[][] = Array.from({ length: free }, (): number[] =>
    new Array<number>(free).fill(0),
  );
  for (const row of matrix) for (let i: number = 0; i < free; ++i) if (row[i] !== 0) for (let j: number = 0; j < free; ++j) normal[i]![j]! += row[i]! * row[j]!;
  let trace: number = 0;
  for (let i: number = 0; i < free; ++i) trace += normal[i]![i]!;
  const fair: number = FAIR * Math.max(trace / free, 1e-12);
  // The zero rings stand beside the free controls, so the second difference runs over them too: controls -1 and `free` are zero.
  for (let i: number = -1; i <= free; ++i) {
    const stencil: [number, number][] = [
      [i - 1, 1],
      [i, -2],
      [i + 1, 1],
    ];
    for (const [p, wp] of stencil) for (const [q, wq] of stencil) if (p >= 0 && p < free && q >= 0 && q < free) normal[p]![q]! += fair * wp * wq;
  }
  // Cholesky, `normal = L L^T`.
  const lower: number[][] = Array.from({ length: free }, (): number[] =>
    new Array<number>(free).fill(0),
  );
  for (let i: number = 0; i < free; ++i)
    for (let j: number = 0; j <= i; ++j) {
      let sum: number = normal[i]![j]!;
      for (let k: number = 0; k < j; ++k) sum -= lower[i]![k]! * lower[j]![k]!;
      if (i === j) {
        if (sum <= 0) throw new Error("relief recentre: a net's normal matrix is not positive definite");
        lower[i]![i] = Math.sqrt(sum);
      } else lower[i]![j] = sum / lower[j]![j]!;
    }
  function solve(b: number[]): number[] {
    const y: number[] = new Array<number>(free);
    for (let i: number = 0; i < free; ++i) {
      let sum: number = b[i]!;
      for (let k: number = 0; k < i; ++k) sum -= lower[i]![k]! * y[k]!;
      y[i] = sum / lower[i]![i]!;
    }
    const x: number[] = new Array<number>(free);
    for (let i: number = free - 1; i >= 0; --i) {
      let sum: number = y[i]!;
      for (let k: number = i + 1; k < free; ++k) sum -= lower[k]![i]! * x[k]!;
      x[i] = sum / lower[i]![i]!;
    }
    return x;
  }
  return { matrix, solve };
}

/**
 * The height along `e` from `q` to the stored skin with net `index`, where the stored point's station is unknown too: Newton's method on
 * the stored address `(station, phase)` for the two components of the offset square to `e`, from the address of `q`'s own station and
 * stored chart angle; null when it does not settle or leaves the wall.
 */
function skew(props: AutoMovieHumanConicReliefRecentre.IProps, index: number, station: number, phase: number, q: AutoMovieHumanConicReliefRecentre.V3, e: AutoMovieHumanConicReliefRecentre.V3): number | null {
  const helper: AutoMovieHumanConicReliefRecentre.V3 = Math.abs(e[0]) < 0.9
    ? [1, 0, 0]
    : [0, 1, 0];
  const p1: AutoMovieHumanConicReliefRecentre.V3 = unit(
    AutoMovieEngineSolidVector.cross(e, helper),
  );
  const p2: AutoMovieHumanConicReliefRecentre.V3 = AutoMovieEngineSolidVector.cross(
    e,
    p1,
  );
  const [from, to]: [number, number] = props.stored.stations;
  function offset(s: number, t: number): [number, number, AutoMovieHumanConicReliefRecentre.V3] {
    const d: AutoMovieHumanConicReliefRecentre.V3 = AutoMovieEngineSolidVector.sub(
      humanConicReliefRecentreComposed(
        props.stored,
        props.reliefs,
        index + 1,
        s,
        t,
      ),
      q,
    );
    return [
      AutoMovieEngineSolidVector.dot(d, p1),
      AutoMovieEngineSolidVector.dot(d, p2),
      d,
    ];
  }
  let [s, t]: [number, number] = [station, phase];
  for (let i: number = 0; i < 40; ++i) {
    if (s <= from || s >= to) return null;
    const [f1, f2, d]: [number, number, AutoMovieHumanConicReliefRecentre.V3] = offset(
      s,
      t,
    );
    if (Math.hypot(f1, f2) < 1e-9) return AutoMovieEngineSolidVector.dot(d, e);
    const [hs, ht]: [number, number] = [
      Math.min(1e-3, (s - from) / 2, (to - s) / 2),
      1e-6,
    ];
    const [a, b, c, g]: [number, number, AutoMovieHumanConicReliefRecentre.V3][] = [
      offset(s + hs, t),
      offset(s - hs, t),
      offset(s, t + ht),
      offset(s, t - ht),
    ];
    const [j11, j21]: [number, number] = [
      (a![0] - b![0]) / (2 * hs),
      (a![1] - b![1]) / (2 * hs),
    ];
    const [j12, j22]: [number, number] = [
      (c![0] - g![0]) / (2 * ht),
      (c![1] - g![1]) / (2 * ht),
    ];
    const det: number = j11 * j22 - j12 * j21;
    if (Math.abs(det) === Infinity || det === 0) return null;
    s -= Math.max(-5, Math.min(5, (f1 * j22 - f2 * j12) / det));
    t -= Math.max(-0.25, Math.min(0.25, (f2 * j11 - f1 * j21) / det));
  }
  return null;
}

interface IConvertSampled {
  stations: number[];
  parameters: number[];
  skipped: number;
}

interface IDesignResult {
  matrix: number[][];
  solve: (b: number[]) => number[];
}
