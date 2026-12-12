import { AutoMovieEngineKinematics } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  AutoMovieHumanoidRegion,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanCarried,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanQuadraticProgram,
  IAutoMovieMotionHumanSequentialConvex,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
} from "@automovie/interface";

import { readHumanBone } from "../../body-kinematics/readHumanBone";
import { HUMAN_QUADRATIC_PROGRAM_TOLERANCE } from "../../quadratic/HUMAN_QUADRATIC_PROGRAM_TOLERANCE";
import type { IHumanQuadraticModelModel } from "../../quadratic/IHumanQuadraticModelModel";
import type {
  IHumanQuadraticSolveResult,
} from "../../quadratic/IHumanQuadraticSolveResult";
import { prepareHumanQuadraticModel } from "../../quadratic/prepareHumanQuadraticModel";
import { prepareHumanQuadraticValue } from "../../quadratic/prepareHumanQuadraticValue";
import { HUMAN_SEQUENTIAL_CONVEX_DEFAULTS } from "../../sequential-convex/HUMAN_SEQUENTIAL_CONVEX_DEFAULTS";
import { prepareHumanSequentialConvexMinimise } from "../../sequential-convex/prepareHumanSequentialConvexMinimise";
import { prepareHumanTrunkResolve } from "../../trunk-pose/prepareHumanTrunkResolve";
import { prepareResolveHumanTrunk } from "../../trunk-pose/prepareResolveHumanTrunk";
import type { IHumanCarriedGripGapsPlantedContact } from "../IHumanCarriedGripGapsPlantedContact";
import { BENT } from "./BENT";
import type { Grip } from "./Grip";
import type { HumanCarriedCouplingFitBones } from "./HumanCarriedCouplingFitBones";
import type { ICoordinate } from "./ICoordinate";
import type { IHumanCarriedCouplingFitRead } from "./IHumanCarriedCouplingFitRead";
import type { IHumanCarriedCouplingRigidRead } from "./IHumanCarriedCouplingRigidRead";
import type { IReading } from "./IReading";
import type { Registered } from "./Registered";
import { coordinate } from "./coordinate";
import { leg } from "./leg";
import { prepareHumanCarriedCouplingPoseKey } from "./prepareHumanCarriedCouplingPoseKey";
import { prepareHumanCarriedCouplingPoseStood } from "./prepareHumanCarriedCouplingPoseStood";
import { prepareHumanCarriedGripGaps } from "./prepareHumanCarriedGripGaps";
import { prepareHumanCarriedStraddleClear } from "./prepareHumanCarriedStraddleClear";
import { prepareReadHumanCarriedCouplingRigid } from "./prepareReadHumanCarriedCouplingRigid";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Register the carried region on the bearer at the authored key. If any wrist
 * cannot reach its grip, find the least change to the bearer's stance and
 * borne legs that preserves the resting contact and reaches every grip:
 * trajopt's sequential convex loop (`HumanSequentialConvex`, the port of
 * `sco::BasicTrustRegionSQP::optimize`) at sco's defaults, the grips' gaps
 * its constraints, in metres as sco's are, met to its `cnt_tolerance_` (1e-4
 * m), the tolerance the admission below reads too, each convex model solved
 * by operator splitting (`prepareHumanQuadraticModel`); a model the
 * splitting leaves unsolved ends the fit failed, as sco's ends where its
 * convex solver fails.
 * Parameter bearer: The bearer's body.
 * Parameter borne: The borne body.
 * Parameter row: The carry's row.
 * Parameter held: The borne region each bearer hand holds, left then right.
 * Parameter bends: Whether the bearer may leave upright: not when a second helper
 * shares the body, whose contacts a bend of the first would carry away.
 * Parameter planted: The additional height fixed by a second bearer standing on
 * the common floor.
 * Returns: The reader, at the borne region each hand grips where the bearer takes
 * a nearer grip than the row describes (`HumanCarriedCoupling.NEARER`), left then
 * right (the arms must reach these, while the turn stays fitted to the described
 * holds, so a grip never turns the borne body; the described holds when absent),
 * of the placement with the bones used to judge its reach.
 * A `reach` refusal on `carry` when no stance and legs
 * within their ranges bring every held region within its arm.
 */
export function prepareReadHumanCarriedCouplingFit(
  bearer: IAutoMovieMotionHumanBody,
  borne: IAutoMovieMotionHumanBody,
  row: IAutoMovieMotionHumanCarried.IRow,
  held: Grip,
  bends: boolean,
  planted?: IHumanCarriedGripGapsPlantedContact,
): (grips?: Grip) => IAutoMovieResult<IHumanCarriedCouplingFitRead, IAutoMovieMotionError, null> {
  // The borne hip flexion, knee flexion and hip
  // abduction, the bearer's trunk inclination and lowering; each one's
  // bounds, and the swivel about the fixed resting contact normal.
  const thigh: ReturnType<typeof AutoMovieEngineKinematics.getConstraint> =
    AutoMovieEngineKinematics.getConstraint(
      "leftUpperLeg",
      readHumanBone(borne, "leftUpperLeg")?.constraint ?? null,
    );
  const shank: ReturnType<typeof AutoMovieEngineKinematics.getConstraint> =
    AutoMovieEngineKinematics.getConstraint(
      "leftLowerLeg",
      readHumanBone(borne, "leftLowerLeg")?.constraint ?? null,
    );
  const legs: readonly ICoordinate[] = [
    leg(thigh?.flexion ?? undefined, row.legs[0]!),
    leg(shank?.flexion ?? undefined, row.legs[1]!),
    leg(thigh?.abduction ?? undefined, row.legs[2]!),
  ];
  // A full turn spans every distinct orientation about the fixed support normal.
  const coordinates: readonly ICoordinate[] = [
    ...legs,
    coordinate(0, 0, bends ? BENT : 0, BENT),
    coordinate(0, 0, bends ? 1 : 0, 1),
    coordinate(0, -180, 180, 360),
  ];
  const widest: number = Math.max(
    ...coordinates.map(({ span }: ICoordinate): number => span),
  );
  const start: number[] = coordinates.map((c: ICoordinate): number => c.start);
  const n: number = coordinates.length;
  // The change's curvature, diagonal, the same at every iterate.
  const curvature: Float64Array[] = coordinates.map(
    ({ weight }: ICoordinate): Float64Array => {
      const diagonal: Float64Array = new Float64Array(n);
      diagonal[0] = weight;
      return diagonal;
    },
  );
  const all: number[] = coordinates.map((_: ICoordinate, k: number) => k);
  const key: ReturnType<typeof prepareHumanCarriedCouplingPoseKey> =
    prepareHumanCarriedCouplingPoseKey(row);
  const stood: ReturnType<typeof prepareHumanCarriedCouplingPoseStood> =
    prepareHumanCarriedCouplingPoseStood(bearer);
  const trunk: ReturnType<typeof prepareResolveHumanTrunk> =
    prepareResolveHumanTrunk(borne);
  const whole: Registered = prepareReadHumanCarriedCouplingRigid(
    bearer,
    borne,
    row,
    held,
    trunk,
  );
  const straddle: ReturnType<typeof prepareHumanCarriedStraddleClear> =
    prepareHumanCarriedStraddleClear(bearer);
  const regions: IAutoMovieMotionHumanBody["surfaces"]["regions"] =
    borne.surfaces.regions;
  function boneOf(
    region: AutoMovieHumanoidRegion | null,
  ): readonly AutoMovieHumanoidBone[] {
    return region === null ? [] : [regions[region].bone];
  }

  // A perturbation of the borne legs leaves the bearer's current stance exact.
  function at(
    registered: Registered,
    x: readonly number[],
    sameStance?: HumanCarriedCouplingFitBones,
  ): IHumanCarriedCouplingFitRead {
    const stance: { incline: number; depth: number } = {
      incline: x[3]!,
      depth: x[4]!,
    };
    const theirs: HumanCarriedCouplingFitBones = sameStance ?? stood(stance);
    const registration: IHumanCarriedCouplingRigidRead = registered(
      theirs,
      [x[0]!, x[1]!, x[2]!],
      stance,
      x[5]!,
    );
    return { fit: registration.fit, mine: registration.bones, theirs };
  }
  return (grips: Grip = held): IAutoMovieResult<IHumanCarriedCouplingFitRead, IAutoMovieMotionError, null> => {
    const sides: AutoMovieHumanSide[] = [];
    if (row.holds[0] !== null && grips[0] !== null) sides.push("left");
    if (row.holds[1] !== null && grips[1] !== null) sides.push("right");
    const gaps: (reading: IHumanCarriedCouplingFitRead) => number[] =
    prepareHumanCarriedGripGaps(bearer, borne, row, grips, sides, planted);
    const keyed: IHumanCarriedCouplingFitRead = at(whole, start);
    const keyGaps: number[] = gaps(keyed);
    if (
    keyGaps.every((g: number): boolean => g <= 0) &&
    legs.every(
      (c: ICoordinate): boolean => c.start >= c.min && c.start <= c.max,
    )
  )
    return { success: true, value: keyed };

  // The trunk's reader takes a bone named twice once.
    const observed: readonly AutoMovieHumanoidBone[] = [
    regions[row.mine].bone,
    ...boneOf(held[0]),
    ...boneOf(held[1]),
    ...boneOf(grips[0]),
    ...boneOf(grips[1]),
    ...(planted === undefined ? [] : boneOf(planted.region)),
    ...(row.straddles === true
      ? (["leftLowerLeg", "rightLowerLeg"] as const)
      : []),
  ];
    const keyBones: (
    posture: IAutoMovieMotionHumanPosture,
    joints?: IAutoMovieMotionHumanPosture["joints"],
  ) => IAutoMovieResolvedBones = prepareHumanTrunkResolve(borne, observed);
  // Only an inadmissible key needs to vary the legs or the bearer's stance.
    const partial: Registered = prepareReadHumanCarriedCouplingRigid(
      bearer,
      borne,
      row,
      held,
      keyBones,
    );
    const origin: Float64Array = Float64Array.from(start);
    function evaluate(x: Float64Array): IReading {
      const read: IHumanCarriedCouplingFitRead =
      x === origin ? keyed : at(partial, [...x]);
      const g: number[] = x === origin ? keyGaps : gaps(read);
      const greatest: number = Math.max(0, ...g);
      let most: number = 0;
      let widest: number = -1;
      g.forEach((gap: number, i: number): void => {
        if (gap <= most) return;
        most = gap;
        widest = i;
      });
      return {
      read,
      objective: coordinates.reduce(
        (s: number, c: ICoordinate, k: number): number =>
          s + (c.weight * (x[k]! - c.start) ** 2) / 2,
        0,
      ),
      violation: g.reduce(
        (s: number, v: number): number => s + Math.max(0, v),
        0,
      ),
      greatest,
      // A gap that is no number is the greatest of none.
      widest: greatest === most ? widest : -1,
      gaps: g,
    };
    }
    const solved: IAutoMovieMotionHumanSequentialConvex.IResult<
    Float64Array,
    IReading
  > = prepareHumanSequentialConvexMinimise<
    Float64Array,
    IReading,
    IHumanQuadraticSolveResult
  >(
    {
      // getClosestFeasiblePoint: each coordinate clamped into its range.
      closest: (x: Float64Array): Float64Array =>
        Float64Array.from(x, (v: number, k: number): number =>
          Math.min(coordinates[k]!.max, Math.max(coordinates[k]!.min, v)),
        ),
      evaluate,
      convexify: (x: Float64Array, e: IReading, coefficient: number) => {
        // Central differences at the step that balances their truncation
        // against round-off, one-sided at a range's end; an angle pinned
        // by its range has no slope.
        const slope: number[][] = coordinates.map(
          (c: ICoordinate, k: number): number[] => {
            const up: number[] = [...x];
            const down: number[] = [...x];
            up[k] = Math.min(c.max, x[k]! + c.step);
            down[k] = Math.max(c.min, x[k]! - c.step);
            if (up[k]! <= down[k]!) return e.gaps.map((): number => 0);
            const sameStance: HumanCarriedCouplingFitBones | undefined =
              k < legs.length || k === 5 ? e.read.theirs : undefined;
            const a: number[] =
              up[k] === x[k] ? e.gaps : gaps(at(partial, up, sameStance));
            const b: number[] =
              down[k] === x[k] ? e.gaps : gaps(at(partial, down, sameStance));
            return a.map(
              (v: number, i: number): number =>
                (v - b[i]!) / (up[k]! - down[k]!),
            );
          },
        );
        const q: Float64Array = Float64Array.from(
          coordinates,
          (c: ICoordinate, k: number): number => c.weight * (x[k]! - c.start),
        );

        // The model's rows: the gaps priced at the coefficient, the ranges
        // hard; then the box's rows, whose ends each solve sets
        // (`setTrustBoxConstraints`), the box scaled to each coordinate's
        // span as the problem's variables are.
        const model: IAutoMovieMotionHumanQuadraticProgram.IProblem = {
          n,
          band: n - 1,
          p: curvature,
          q,
          rows: [
            ...e.gaps.map(
              (
                g: number,
                i: number,
              ): IAutoMovieMotionHumanQuadraticProgram.IRow => ({
                key: `g|${i}`,
                index: all,
                coef: all.map((k: number): number => slope[k]![i]!),
                l: -Infinity,
                u: -g,
                weight: coefficient,
              }),
            ),
            ...coordinates.map(
              (
                c: ICoordinate,
                k: number,
              ): IAutoMovieMotionHumanQuadraticProgram.IRow => ({
                key: `r|${k}`,
                index: [k],
                coef: [1],
                l: c.min - x[k]!,
                u: c.max - x[k]!,
              }),
            ),
          ],
        };
        const trust: readonly IAutoMovieMotionHumanQuadraticProgram.IRow[] =
          all.map(
            (k: number): IAutoMovieMotionHumanQuadraticProgram.IRow => ({
              key: `t|${k}`,
              index: [k],
              coef: [1],
              l: 0,
              u: 0,
            }),
          );
        const prepared: IHumanQuadraticModelModel =
          prepareHumanQuadraticModel(
            { ...model, rows: [...model.rows, ...trust] },
            HUMAN_QUADRATIC_PROGRAM_TOLERANCE,
          );
        const value: ReturnType<typeof prepareHumanQuadraticValue> =
          prepareHumanQuadraticValue(model);
        return {
          solve: (
            box: number,
            previous: IHumanQuadraticSolveResult | undefined,
          ) => {
            const solved: IHumanQuadraticSolveResult = prepared.solve(
              [
                ...model.rows,
                ...trust.map(
                  (
                    r: IAutoMovieMotionHumanQuadraticProgram.IRow,
                    k: number,
                  ): IAutoMovieMotionHumanQuadraticProgram.IRow => ({
                    ...r,
                    l: (-box * coordinates[k]!.span) / widest,
                    u: (box * coordinates[k]!.span) / widest,
                  }),
                ),
              ],
              previous?.state,
              undefined,
              previous?.initial,
            );
            // Only a converged state warms the next solve: an unfinished one
            // may hold a diverged iterate.
            const { state }: IHumanQuadraticSolveResult = solved;
            if (state.status !== "solved" && state.status !== "polished")
              return { trial: x, merit: Infinity, failed: true };

            // The model merit at the solution: the change's quadratic about
            // the iterate and the priced linearised gaps, plus the change's
            // value at the iterate, the constant the model omits.
            return {
              trial: Float64Array.from(
                x,
                (v: number, k: number): number => v + state.x[k]!,
              ),
              merit: e.objective + value(state.x),
              failed: false,
              state: solved,
            };
          },
        };
      },
    },
    HUMAN_SEQUENTIAL_CONVEX_DEFAULTS,
  )(origin);
    const met: IReading = solved.evaluation;
    const clear: boolean =
    met.greatest < HUMAN_SEQUENTIAL_CONVEX_DEFAULTS.cntTolerance ||
    (planted === undefined &&
      row.straddles === true &&
      sides.every(
        (_, index: number): boolean =>
          met.gaps[index]! < HUMAN_SEQUENTIAL_CONVEX_DEFAULTS.cntTolerance,
      ) &&
      straddle(met.read));
    if (!clear) {
      return refuseHumanMotion({
      kind: "reach",
      axis: "carry",
      value: solved.evaluation.greatest,
      reason: `the ${row.mine}-to-${row.theirs} carry's ${sides[met.widest] ?? "knee envelope"} clearance misses by ${(met.greatest * 1000).toFixed(2)} mm; the contact-preserving fit ended ${solved.status}`,
      fix: "choose a carry whose holds lie within the bearer's arms, or a bearer of a longer reach",
    });
    }
  // Downstream mass and contact consumers receive the full winning key.
    return {
      success: true,
      value: met.read === keyed ? keyed : { ...met.read, mine: trunk(key(met.read.fit.legs)) },
    };
  };
}
