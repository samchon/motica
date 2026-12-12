import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { mapGeometryFailureReason } from "../geometry-result/mapGeometryFailureReason";
import type {
  IAutoMovieResult,
  AutoMovieVector3Tuple,
  IAutoMovieConstructionSkinCut,
  IAutoMovieSolidSurface,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";
import type { ICreateConstructionSkinCutSample } from "./ICreateConstructionSkinCutSample";

export function createConstructionSkinCut(
  input: IAutoMovieConstructionSkinCut.IInput,
): IAutoMovieResult<IAutoMovieConstructionSkinCut.ICut, IAutoMovieGeometryError, null> {
  const { surface, planes, into }: IAutoMovieConstructionSkinCut.IInput =
    input;
  const turn: number = 2 * Math.PI;
  const m: number = input.samples;
  if (planes.length === 0)
    return refuseGeometry("construction", "the cut has no plane");
  if (m < 8)
    return refuseGeometry("construction", `the cut's ${m} samples are fewer than 8`);
  const ordered: number[] =
    into === 1 ? [...input.stations] : [...input.stations].reverse();
  if (ordered.length < 2)
    return refuseGeometry("construction", "the face has fewer than two stations");
  const low: number = Math.min(ordered[0]!, ordered[ordered.length - 1]!);
  const high: number = Math.max(ordered[0]!, ordered[ordered.length - 1]!);
  const round: number | undefined = input.round;

  /**
   * Read the cut field's residual at a point.
   *
   * `weights` is filled only for Newton's slope or the final station's
   * derivatives.
   */
  function field(p: readonly number[], weights?: number[]): number {
    const g: number[] = planes.map(
      (plane: IAutoMovieConstructionSkinCut.IPlane): number =>
        plane.normal[0] * (p[0]! - plane.point[0]) +
        plane.normal[1] * (p[1]! - plane.point[1]) +
        plane.normal[2] * (p[2]! - plane.point[2]),
    );
    const least: number = Math.min(...g);
    if (round === undefined) {
      if (weights !== undefined) {
        const first: number = g.indexOf(least);
        for (let i: number = 0; i < g.length; ++i)
          weights[i] = i === first ? 1 : 0;
      }
      return least;
    }
    const e: number[] = g.map((x: number): number =>
      Math.exp(-(x - least) / round),
    );
    const sum: number = e.reduce((a: number, b: number): number => a + b, 0);
    if (weights !== undefined)
      for (let i: number = 0; i < e.length; ++i) weights[i] = e[i]! / sum;
    return least - round * Math.log(sum);
  }
  /** Read the residual on the skin at a station and phase. */
  function residual(u: number, psi: number): IAutoMovieResult<number, IAutoMovieGeometryError, null> {
    const read = surface.jet(u, psi);
    return read.success ? { ...read, value: field(read.value.p) } : read;
  }

  /**
   * Sample the residual and its station slope at a station and phase.
   *
   * The chart's jet is kept for the implicit derivatives at the root.
   */
  function sample(u: number, psi: number): IAutoMovieResult<ICreateConstructionSkinCutSample, IAutoMovieGeometryError, null> {
    const read = surface.jet(u, psi);
    if (!read.success) return read;
    const jet: IAutoMovieSolidSurface.IJet = read.value;
    const weights: number[] = [];
    const F: number = field(jet.p, weights);
    const gradient: AutoMovieVector3Tuple = [0, 0, 0];
    planes.forEach(
      (plane: IAutoMovieConstructionSkinCut.IPlane, i: number): void => {
        gradient[0] += weights[i]! * plane.normal[0];
        gradient[1] += weights[i]! * plane.normal[1];
        gradient[2] += weights[i]! * plane.normal[2];
      },
    );
    return {
      ...read,
      value: { u, jet, weights, gradient, F, Fu: AutoMovieEngineSolidVector.dot(gradient, jet.u) },
    };
  }

  /** Read the region's Hessian along two tangent directions. */
  function quadratic(
    a: AutoMovieVector3Tuple,
    b: AutoMovieVector3Tuple,
    gradient: AutoMovieVector3Tuple,
    weights: readonly number[],
  ): number {
    if (round === undefined) return 0;
    let sum: number = 0;
    planes.forEach(
      (plane: IAutoMovieConstructionSkinCut.IPlane, i: number): void => {
        sum += weights[i]! * AutoMovieEngineSolidVector.dot(plane.normal, a) * AutoMovieEngineSolidVector.dot(plane.normal, b);
      },
    );
    return -(sum - AutoMovieEngineSolidVector.dot(gradient, a) * AutoMovieEngineSolidVector.dot(gradient, b)) / round;
  }

  /** Find the first root from the facing end by bracket and bisection. */
  function bracketed(psi: number): IAutoMovieResult<number, IAutoMovieGeometryError, null> {
    let before: number = ordered[0]!;
    const initial = residual(before, psi);
    if (!initial.success) return initial;
    if (initial.value >= 0)
      return refuseGeometry("construction", `at phase ${psi} rad the skin is already inside the cut at the end that faces the band`);
    for (let i: number = 1; i < ordered.length; ++i) {
      const here: number = ordered[i]!;
      const end = residual(here, psi);
      if (!end.success) return end;
      if (end.value > 0) {
        let lo: number = before;
        let hi: number = here;
        for (let step: number = 0; step < 200; ++step) {
          const mid: number = (lo + hi) / 2;
          if (mid === lo || mid === hi) break;
          const read = residual(mid, psi);
          if (!read.success) return read;
          if (read.value > 0) hi = mid;
          else lo = mid;
        }
        return { success: true, value: hi };
      }
      before = here;
    }
    return refuseGeometry("construction", `at phase ${psi} rad the skin never enters the cut inside its domain [${low}, ${high}] mm`);
  }

  // The admitted roots at the sample phases.
  const table: number[] = [];
  for (let k: number = 0; k < m; ++k) {
    const psi: number = (turn * k) / m;
    const root: IAutoMovieResult<number, IAutoMovieGeometryError, null> = bracketed(psi);
    if (!root.success) return root;
    const sampled = sample(root.value, psi);
    if (!sampled.success) return sampled;
    if (into * sampled.value.Fu <= 0)
      return refuseGeometry("construction", `at phase ${psi} rad the skin is tangent to the cut`);
    table.push(root.value);
  }

  /** Solve the root at a phase: Newton from admitted roots, else bracket. */
  function solve(psi: number): IAutoMovieResult<ICreateConstructionSkinCutSample, IAutoMovieGeometryError, null> {
    const x: number = (((psi % turn) + turn) % turn) * (m / turn);
    const k: number = Math.min(m - 1, Math.floor(x));
    const f: number = x - k;
    let u: number = table[k]! * (1 - f) + table[(k + 1) % m]! * f;
    for (let step: number = 0; step < 24; ++step) {
      const read = sample(u, psi);
      if (!read.success) return read;
      const { F, Fu }: ICreateConstructionSkinCutSample = read.value;
      if (into * Fu <= 0) break;
      const next: number = u - F / Fu;
      if (next < low || next > high) break;
      if (Math.abs(next - u) <= 4 * Number.EPSILON * Math.max(1, Math.abs(u)))
        return Object.is(next, u) ? read : sample(next, psi);
      u = next;
    }
    const root: IAutoMovieResult<number, IAutoMovieGeometryError, null> = bracketed(psi);
    return root.success
      ? sample(root.value, psi)
      : mapGeometryFailureReason(root, (reason) => `${surface.name}'s cut: ${reason}`);
  }
  const value: IAutoMovieConstructionSkinCut.ICut = {
    reach: { minimum: Math.min(...table), maximum: Math.max(...table) },
    at(psi: number): IAutoMovieResult<IAutoMovieConstructionSkinCut.IStationJet, IAutoMovieGeometryError, null> {
      if (!Number.isFinite(psi))
        return refuseGeometry("construction", `${surface.name}'s cut requires a finite phase`, { path: "phase", value: psi });
      const solved = solve(psi);
      if (!solved.success) return solved;
      const { u, jet, gradient, weights, Fu }: ICreateConstructionSkinCutSample = solved.value;
      if (into * Fu <= 0)
        return refuseGeometry(
          "construction",
          `${surface.name}'s cut: at phase ${psi} rad the skin is tangent to the cut`,
          { path: "phase", value: psi },
        );
      const first: number = -AutoMovieEngineSolidVector.dot(gradient, jet.v) / Fu;
      const Fuu: number =
        quadratic(jet.u, jet.u, gradient, weights) + AutoMovieEngineSolidVector.dot(gradient, jet.uu);
      const Fuv: number =
        quadratic(jet.u, jet.v, gradient, weights) + AutoMovieEngineSolidVector.dot(gradient, jet.uv);
      const Fvv: number =
        quadratic(jet.v, jet.v, gradient, weights) + AutoMovieEngineSolidVector.dot(gradient, jet.vv);
      return {
        ...solved,
        value: { station: u, first, second: -(Fvv + 2 * Fuv * first + Fuu * first * first) / Fu },
      };
    },
  };
  return { success: true, value };
}
