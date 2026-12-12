import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { mapGeometryFailureReason } from "../geometry-result/mapGeometryFailureReason";
import type {
  IAutoMovieResult,
  AutoMovieSolidChartVector4,
  AutoMovieVector3Tuple,
  IAutoMovieSolidAtlas,
  IAutoMovieSolidIntersection,
  IAutoMovieSolidIntersectionWalk,
  IAutoMovieSolidSurface,
  IAutoMovieSolidTraceLaw,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import type { AutoMovieEngineSolidTraceSolve } from "../../geometry/AutoMovieEngineSolidTraceSolve";
import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";
import type { ISolidIntersectionWalkAdaptiveWalk } from "./ISolidIntersectionWalkAdaptiveWalk";
import { SOLID_INTERSECTION_WALK_CLOSING } from "./SOLID_INTERSECTION_WALK_CLOSING";
import { SOLID_TRACE_SOLVE_HALVINGS } from "./SOLID_TRACE_SOLVE_HALVINGS";
import { formatSolidTraceFailure } from "./formatSolidTraceFailure";
import { recordSolidTraceFailure } from "./recordSolidTraceFailure";
import { solidDomainJet } from "./solidDomainJet";
import { solidTraceLawArc } from "./solidTraceLawArc";
import { solidTraceSolveSolve } from "./solidTraceSolveSolve";

export function solidIntersectionWalkCreate(
  part: IAutoMovieSolidSurface,
  host: IAutoMovieSolidAtlas,
  input: IAutoMovieSolidIntersection.IInput,
  count: number,
  tolerance: number,
  walkSteps: number,
  walkPoints: number,
  _closingSteps: number,
): IAutoMovieResult<IAutoMovieSolidIntersectionWalk.IWalk, IAutoMovieGeometryError, null> {
  /*
   * Read the two original surface jets and consistently orient their
   * cross-normal tangent.
   */
  function tangent(
    p: IAutoMovieSolidIntersection.IPoint,
    along: AutoMovieVector3Tuple | null,
    observation?: AutoMovieEngineSolidTraceSolve.IObservation,
  ): AutoMovieVector3Tuple | null {
    /*
     * Part partials at this accepted preimage.
     */
    const a: IAutoMovieSolidSurface.IJet | null = solidDomainJet(
      part,
      p.s,
      p.phi,
    ).value;

    /*
     * Current host-face partials at the same meeting.
     */
    const b: IAutoMovieSolidSurface.IJet | null = solidDomainJet(
      host.faces[p.face]!,
      p.y,
      p.theta,
    ).value;
    if (a === null || b === null)
      return recordSolidTraceFailure(
        observation,
        a === null ? "part-jet-unavailable" : "host-jet-unavailable",
        [p.s, p.phi, p.y, p.theta],
        p.face,
        { part: a, host: b },
      );

    /*
     * Original normalized intersection tangent, absent at degeneracy.
     */
    const t: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
      AutoMovieEngineSolidVector.cross(
        AutoMovieEngineSolidVector.cross(a.u, a.v),
        AutoMovieEngineSolidVector.cross(b.u, b.v),
      ),
    );
    if (t === null)
      return recordSolidTraceFailure(
        observation,
        "singular-tangent",
        [p.s, p.phi, p.y, p.theta],
        p.face,
        { part: a, host: b },
      );
    return along !== null && AutoMovieEngineSolidVector.dot(t, along) < 0
      ? AutoMovieEngineSolidVector.scale(t, -1)
      : t;
  }

  /*
   * The original affine plane equation for a pseudo-arclength correction.
   */
  function across(c: AutoMovieVector3Tuple, m: AutoMovieVector3Tuple): IAutoMovieSolidTraceLaw.ILaw {
    return {
      g: (p: AutoMovieVector3Tuple): number =>
        AutoMovieEngineSolidVector.dot(AutoMovieEngineSolidVector.sub(p, c), m),
      grad: (): [AutoMovieVector3Tuple, number] => [m, 0],
      gt: (): number => 0,
      extra: (): number => 0,
      angle: (): number => 0,
    };
  }

  // The seed refined on the plane through it square to the curve.

  /*
   * The caller's starting host-face identity.
   */
  const face0: number = input.seed.face ?? 0;

  /*
   * Original seed preimages, in their established coordinate order.
   */
  const x0: AutoMovieSolidChartVector4 = [
    input.seed.s,
    input.seed.phi,
    input.seed.y,
    input.seed.theta,
  ];

  /*
   * Part jet used by the original seed plane and initial chord.
   */
  const a0: IAutoMovieSolidSurface.IJet | null = solidDomainJet(
    part,
    x0[0],
    x0[1],
  ).value;

  /*
   * Host jet used by the seed-plane tangent.
   */
  const b0: IAutoMovieSolidSurface.IJet | null = solidDomainJet(
    host.faces[face0]!,
    x0[2],
    x0[3],
  ).value;
  if (a0 === null || b0 === null)
    return refuseGeometry("mesh", "the seed has no owned regular surface chart");

  /*
   * Original seed tangent before the existing correction solve.
   */
  const t0: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
    AutoMovieEngineSolidVector.cross(
      AutoMovieEngineSolidVector.cross(a0.u, a0.v),
      AutoMovieEngineSolidVector.cross(b0.u, b0.v),
    ),
  );
  if (t0 === null)
    return refuseGeometry("mesh", "the surfaces touch at the seed");

  /*
   * Seed corrected on the original tangent-normal plane.
   */
  const seed: IAutoMovieSolidIntersection.IPoint | null = solidTraceSolveSolve(
    part,
    host,
    across(a0.p, t0),
    0,
    x0,
    face0,
    tolerance,
  );
  if (seed === null)
    return refuseGeometry("mesh", "no meeting near the seed");
  // Bound after the refusal, so the hoisted walks below see a present start.
  const start: IAutoMovieSolidIntersection.IPoint = seed;

  /*
   * The same corrected tangent with its existing seed-tangent fallback.
   */
  const T0: AutoMovieVector3Tuple = tangent(start, t0) ?? t0;

  // One step of length h from a point along its tangent.

  /*
   * Original tangent prediction and correction, including its branch-distance
   * acceptance.
   */
  function step(
    p: IAutoMovieSolidIntersection.IPoint,
    T: AutoMovieVector3Tuple,
    h: number,
    previous: IAutoMovieSolidIntersection.IPoint | null,
    observation?: AutoMovieEngineSolidTraceSolve.IObservation,
    halving: number = 0,
  ): IAutoMovieSolidIntersection.IPoint | null {
    /*
     * World tangent prediction at the requested mm chord.
     */
    const predicted: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.add(
      p.point,
      AutoMovieEngineSolidVector.scale(T, h),
    );

    /*
     * Accepted preimages before the original secant guess.
     */
    const x: AutoMovieSolidChartVector4 = [p.s, p.phi, p.y, p.theta];

    /** Previous accepted world chord, which may differ from the new step. */
    const previousChord: number =
      previous === null || previous.face !== p.face
        ? 0
        : AutoMovieEngineSolidVector.norm(
            AutoMovieEngineSolidVector.sub(p.point, previous.point),
          );
    const advance: number = previousChord === 0 ? 0 : h / previousChord;

    /** Same-face secant in the requested chord's scale. */
    const guess: AutoMovieSolidChartVector4 =
      previous === null || previousChord === 0
        ? x
        : [
            x[0] + (x[0] - previous.s) * advance,
            x[1] + (x[1] - previous.phi) * advance,
            x[2] + (x[2] - previous.y) * advance,
            x[3] + (x[3] - previous.theta) * advance,
          ];

    if (observation !== undefined)
      observation.step = {
        h,
        predicted,
        tangent: T,
        guess,
        halving,
        distance: null,
        allowance: null,
      };

    /*
     * Meeting corrected using the original predicted plane.
     */
    const next: IAutoMovieSolidIntersection.IPoint | null = solidTraceSolveSolve(
      part,
      host,
      across(predicted, T),
      0,
      guess,
      p.face,
      tolerance,
      observation,
    );
    if (next === null) return null;
    const distance: number = AutoMovieEngineSolidVector.norm(
      AutoMovieEngineSolidVector.sub(next.point, predicted),
    );
    const allowance: number = 0.25 * h + 10 * tolerance;
    if (observation?.step !== undefined && observation.step !== null) {
      observation.step.distance = distance;
      observation.step.allowance = allowance;
    }
    return distance <= allowance
      ? next
      : recordSolidTraceFailure(
          observation,
          "branch-distance",
          [next.s, next.phi, next.y, next.theta],
          next.face,
        );
  }

  // The walk and its accumulated physical length.

  /*
   * Original phase-sized initial chord, reduced only by existing failed
   * halvings.
   */
  const n: number = walkPoints * count;
  const stride: number = (AutoMovieEngineSolidVector.norm(a0.v) * 2 * Math.PI) / count;

  /*
   * The walk round the loop from the seed, along `T0` times `sense`: its
   * accepted points and their accumulated chord distances, or why it failed.
   * A closed loop is the same curve walked either way, and a point where the
   * two surfaces nearly touch can be passed from one side when it loses the
   * walk from the other: an ear's mirrored hollow lost its walk at the point
   * its twin passes, the twin walking it the other way round.
   */
  const directions: AutoMovieEngineSolidTraceSolve.IDirection[] = [];
  function around(sense: 1 | -1): IAutoMovieResult<ISolidIntersectionWalkAdaptiveWalk, IAutoMovieGeometryError, null> {
    let h: number = stride;
    const points: AutoMovieVector3Tuple[] = [start.point];
    const distances: number[] = [0];

    /*
     * Current accepted point of the first length walk.
     */
    let p: IAutoMovieSolidIntersection.IPoint = start;

    /*
     * Current consistently directed tangent.
     */
    let T: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.scale(T0, sense);

    /*
     * Previous first-walk iterate used by the existing predictor.
     */
    let previous: IAutoMovieSolidIntersection.IPoint | null = null;

    /*
     * Accumulated world chords of the first walk, mm.
     */
    let length: number = 0;
    let attempt: AutoMovieEngineSolidTraceSolve.IObservation | null = null;

    /*
     * Detach only a terminal accepted/attempted pair before the other
     * direction runs.
     */
    function retain(reason: AutoMovieEngineSolidTraceSolve.Reason): void {
      const tried: AutoMovieEngineSolidTraceSolve.IDirection["step"] =
        attempt?.step ?? null;
      directions.push({
        sense,
        reason,
        length,
        last: {
          chart: [p.s, p.phi, p.y, p.theta],
          point: [...p.point],
          face: p.face,
        },
        step:
          tried === null
            ? null
            : {
                ...tried,
                predicted: [...tried.predicted],
                tangent: [...tried.tangent],
                guess: [...tried.guess],
              },
        solve: attempt?.failure ?? null,
      });
    }
    for (let k: number = 0; k < walkSteps * count; k++) {
      /*
       * Displacement from the current point back toward its start.
       */
      const ahead: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.sub(
        start.point,
        p.point,
      );
      const closing: number = AutoMovieEngineSolidVector.norm(ahead);
      if (
        k > 2 &&
        closing <= SOLID_INTERSECTION_WALK_CLOSING * h &&
        AutoMovieEngineSolidVector.dot(ahead, T) > 0 &&
        AutoMovieEngineSolidVector.dot(T0, T) * sense > 0
      ) {
        points.push(start.point);
        distances.push(length + closing);
        return { success: true, value: { points, distances } };
      }

      /*
       * Candidate retained through the original failed-halving loop.
       */
      let next: IAutoMovieSolidIntersection.IPoint | null = null;
      for (
        let halving: number = 0;
        halving < SOLID_TRACE_SOLVE_HALVINGS && next === null;
        halving++
      ) {
        attempt = { failure: null, trial: null, meeting: null, step: null };
        next = step(p, T, h, previous, attempt, halving);
        if (next === null) h /= 2;
      }
      if (next === null) {
        retain(attempt?.failure?.reason ?? "walk-step-failed");
        return refuseGeometry("mesh", `lost after ${length} mm of the walk, at [${p.point.map((x: number): string => x.toFixed(1)).join(", ")}] mm on host face ${p.face}`);
      }
      length += AutoMovieEngineSolidVector.norm(AutoMovieEngineSolidVector.sub(next.point, p.point));
      points.push(next.point);
      distances.push(length);
      previous = p;
      p = next;

      // A step that was halved to pass a tight turn grows back once it is
      // past: kept halved, the walk ran out of steps before it came round.
      h = Math.min(stride, 2 * h);

      /*
       * Continue the first walk with the same tangent orientation.
       */
      const t: AutoMovieVector3Tuple | null = tangent(
        p,
        T,
        attempt ?? undefined,
      );
      if (t === null) {
        retain(attempt?.failure?.reason ?? "singular-tangent");
        return refuseGeometry("mesh", `the surfaces touch ${length} mm along the walk`);
      }
      T = t;
    }
    retain("walk-step-limit");
    return refuseGeometry("mesh", `the walk does not return to its start in ${walkSteps * count} steps`);
  }

  /*
   * The way round the loop the walks go: along `T0`, or against it where the
   * walk along it was lost and the other way round closes.
   */
  let sense: 1 | -1 = 1;
  const forth: IAutoMovieResult<ISolidIntersectionWalkAdaptiveWalk, IAutoMovieGeometryError, null> = around(1);
  let adaptive: ISolidIntersectionWalkAdaptiveWalk;
  if (!forth.success) {
    const back: IAutoMovieResult<ISolidIntersectionWalkAdaptiveWalk, IAutoMovieGeometryError, null> = around(
      -1,
    );
    if (!back.success)
      return mapGeometryFailureReason(forth, (reason) => formatSolidTraceFailure(reason, directions));
    sense = -1;
    adaptive = back.value;
  } else adaptive = forth.value;

  // Interpolate the accepted loop by length. Each spline plane then
  // determines its own point on the actual surface intersection.
  const points: AutoMovieVector3Tuple[] = adaptive.points;
  const distances: number[] = adaptive.distances;
  const length: number = distances.at(-1)!;
  let edge: number = 1;
  const p0: AutoMovieVector3Tuple[] = Array.from(
    { length: n },
    (_: unknown, k: number): AutoMovieVector3Tuple => {
      const target: number = (length * k) / n;
      while (distances[edge]! <= target && edge + 1 < distances.length) edge++;
      const share: number =
        (target - distances[edge - 1]!) /
        (distances[edge]! - distances[edge - 1]!);
      return AutoMovieEngineSolidVector.add(
        points[edge - 1]!,
        AutoMovieEngineSolidVector.scale(AutoMovieEngineSolidVector.sub(points[edge]!, points[edge - 1]!), share),
      );
    },
  );

  // Walked against `T0`, the points are read back in its order from the seed, so the parameter still increases along `n_part x n_host`.
  const ordered: AutoMovieVector3Tuple[] =
    sense === 1 ? p0 : [p0[0]!, ...p0.slice(1).reverse()];
  return {
    success: true,
    value: {
      law: solidTraceLawArc(ordered),
      x: [start.s, start.phi, start.y, start.theta],
      face: start.face,
    },
  };
}
