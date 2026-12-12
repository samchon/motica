import { AutoMovieEngineHingedArmSwivel } from "@automovie/engine";
import type {
  AutoMovieHumanLimb,
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanResolveHumanPosture,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieSwivelNear,
  IAutoMovieSwivelSeed,
} from "@automovie/interface";

import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { prepareFitHumanLimb } from "../../arm-pose-planning/prepareFitHumanLimb";
import { HUMAN_ARM_TRAJECTORY_STEP } from "../../arm-trajectory/HUMAN_ARM_TRAJECTORY_STEP";
import { prepareResolveHumanPosture } from "../../body-kinematics/prepareResolveHumanPosture";
import type { ITrajectoryLimbSwivelKnotsSwivelKnot } from "../../limb-swivel/ITrajectoryLimbSwivelKnotsSwivelKnot";
import { prepareTrajectoryLimbSwivelKnotsRates as trajectoryLimbSwivelKnotsRates } from "../../limb-swivel/prepareTrajectoryLimbSwivelKnotsRates";
import type { IHeld as IAquaticHeldHeld } from "./IHeld";
import type { IProps as IAquaticHeldProps } from "./IProps";
import type { IReading as IAquaticHeldReading } from "./IReading";
import { patterns } from "./patterns";
import { prepareClear as aquaticHeldPrepareClear } from "./prepareClear";
import { prepareDeepest } from "./prepareDeepest";
import { prepareSeeds as aquaticHeldPrepareSeeds } from "./prepareSeeds";
import { seeded as aquaticHeldSeeded } from "./seeded";

/*
 * Arms that hold a moving control (a tiller, a scull's handle) through a span,
 * placed in closed form from fits at the span's own instants.
 *
 * Each arm is fitted once at each instant the law names (a stroke's catch and
 * finish, a tack's foot changes): the first on its own and each later one
 * continuing the one before (`IAutoMovieSwivelNear`), so the arm keeps its bend
 * branch and elbow side. Between them its swivel and forearm twist follow the
 * minimum-jerk path through those fits (Flash and Hogan 1985,
 * `trajectoryLimbSwivelKnots`). The law writes that seed on the arm's goal
 * (`IAutoMovieHumanLimbGoal.seed`), so the display and every audit place the
 * arm there in closed form (`refitHumanPosture`), one arm for all of them, with
 * no fit searched per sample, as ozz-animation's `IKTwoBoneJob` places a chain
 * from its target and pole alone (744eb9d,
 * `src/animation/runtime/ik_two_bone_job.cc`). The placement reads no bend hint,
 * since the swivel is given (`fitHingedChainAt`), so a sample's goal needs none
 * of the law's elbow search.
 *
 * The fits are made in order when the law's plan is made, so a read only
 * evaluates them and gives the same arm in any order. Each fit, and the arm
 * between fits, is read against the arm's own body (`prepare`, `clear`)
 * before any second is shown.
 */

/**
 * Fit the held arms at the instants and prepare the seeds between them.
 *
 * The instants are refined where the closed-form arm needs it, as AutoKnots
 * keeps the knots at a path's own instants and adds others only where the
 * required bound fails (Vitenti et al. 2024): the bound here is the
 * clearance the tangle audit reads (`clear`). Each interval between two fits
 * is read at its middle on the arm its seeds place there; an interval whose
 * middle passes an arm into the body is cut there by one more fit,
 * continuing the fit before it, and its halves are read the same way, down
 * to the frame step (`HUMAN_ARM_TRAJECTORY_STEP`). A middle still
 * failing at that step is kept among the readings, which `clear` then
 * refuses.
 *
 * @param props The body, the law's posture, the arms and the instants.
 * @returns The seeds at any second and the poses read.
 */
export function prepare(props: IAquaticHeldProps): IAutoMovieResult<IAquaticHeldHeld, IAutoMovieMotionError, null> {
  interface IFit {
    knot: ITrajectoryLimbSwivelKnotsSwivelKnot;
    reading: IAquaticHeldReading;
  }
  const warnings: IAutoMovieMotionError[] = [];
  const { body, sides, instants, loop }: IAquaticHeldProps = props;
  const limbs: readonly AutoMovieHumanLimb[] = sides.map(
    (side: AutoMovieHumanSide): AutoMovieHumanLimb => `${side}Arm`,
  );
  const under: AutoMovieHumanLimb | undefined =
    props.beneath === undefined ? undefined : `${props.beneath}Arm`;
  const shown: (t: number) => IAutoMovieMotionHumanPosture =
    props.shown ?? props.posture;
  const arms: readonly RegExp[] = patterns(sides);
  const resolve = prepareResolveHumanPosture(body);
  const refitUnder =
    under === undefined ? undefined : prepareFitHumanLimb(body, under);

  // One fit at a second, continuing the knot before it.
  function fit(
    t: number,
    before: ITrajectoryLimbSwivelKnotsSwivelKnot | undefined,
  ): IAutoMovieResult<IFit, IAutoMovieMotionError, null> {
    const near: Partial<Record<AutoMovieHumanLimb, IAutoMovieSwivelNear>> =
      {};
    for (const limb of limbs) {
      const seed: IAutoMovieSwivelSeed | undefined = before?.seeds[limb];
      if (seed === undefined) continue;
      near[limb] = {
        ...seed,
        tolerance: AutoMovieEngineHingedArmSwivel.RESOLUTION,
      };
    }
    const posture: IAutoMovieMotionHumanPosture = props.posture(t);
    const solved: IAutoMovieMotionHumanResolveHumanPosture.ISeeded = resolve(
      posture,
      { near },
    );
    const goal: IAutoMovieHumanLimbGoal | undefined =
      under === undefined ? undefined : posture.limbs[under];
    if (
      under !== undefined &&
      refitUnder !== undefined &&
      goal !== undefined
    ) {
      const paired: IAutoMovieSwivelSeed | null | undefined =
        solved.seeds[under];
      const refit: ReturnType<typeof refitUnder> = refitUnder(
        solved.pose,
        goal,
        ["left", "right"],
        undefined,
        near[under] ??
          (paired === undefined || paired === null
            ? undefined
            : {
                ...paired,
                tolerance: AutoMovieEngineHingedArmSwivel.RESOLUTION,
              }),
      );
      if (!refit.success) return refit;
      warnings.push(...(refit.warnings ?? []));
      solved.pose = refit.value.pose;
      solved.seeds[under] = refit.value.seed;
    }
    const seeds: Partial<Record<AutoMovieHumanLimb, IAutoMovieSwivelSeed>> =
      {};
    for (const limb of limbs) {
      const seed: IAutoMovieSwivelSeed | null | undefined =
        solved.seeds[limb];
      if (seed === undefined || seed === null)
        return refuseHumanMotion({
          kind: "reach",
          axis: "control",
          value: limb,
          reason: "the " + limb + " cannot fit its control at " + t + " s",
          fix: "bring the control within the held arm’s hinged reach",
        });
      seeds[limb] = seed;
    }
    return {
      success: true,
      value: {
        knot: { time: t, seeds, held: limbs },
        reading: { time: t, pose: solved.pose },
      },
    };
  }

  const knots: ITrajectoryLimbSwivelKnotsSwivelKnot[] = [];
  const readings: IAquaticHeldReading[] = [];
  for (const [i, t] of instants.entries()) {
    if (loop === true && i === instants.length - 1 && i > 0) {
      knots.push({ ...knots[0]!, time: t });
      continue;
    }
    const fitted: ReturnType<typeof fit> = fit(t, knots.at(-1));
    if (!fitted.success) return withContactWarnings(fitted, { warnings });
    knots.push(fitted.value.knot);
    readings.push(fitted.value.reading);
  }

  // Whether the interval between a knot and the next was read, by the
  // knot's place; a cut replaces its interval by its two halves.
  const read: boolean[] = knots.slice(1).map((): boolean => false);
  const tangled: ReturnType<typeof prepareDeepest> = prepareDeepest(body, arms);
  const clear: IAquaticHeldHeld["clear"] = aquaticHeldPrepareClear(tangled);
  for (;;) {
    const seedsAt: IAquaticHeldHeld["seeds"] = aquaticHeldPrepareSeeds(
      knots,
      trajectoryLimbSwivelKnotsRates(knots, limbs),
    );
    const cut: number[] = [];
    for (let i: number = 0; i + 1 < knots.length; ++i) {
      if (read[i] === true) continue;
      read[i] = true;
      const start: number = knots[i]!.time;
      const end: number = knots[i + 1]!.time;
      const middle: number = (start + end) / 2;
      const reading: IAquaticHeldReading = {
        time: middle,
        pose: resolve(aquaticHeldSeeded(shown(middle), seedsAt(middle))).pose,
      };
      if (tangled(reading.pose) === undefined) continue;
      if (end - start < 2 * HUMAN_ARM_TRAJECTORY_STEP) readings.push(reading);
      else cut.push(i);
    }
    if (cut.length === 0)
      return withContactWarnings({ success: true, value: { readings, seeds: seedsAt, clear } }, { warnings });
    for (const i of cut.reverse()) {
      const middle: number = (knots[i]!.time + knots[i + 1]!.time) / 2;
      const fitted: ReturnType<typeof fit> = fit(middle, knots[i]);
      if (!fitted.success) return withContactWarnings(fitted, { warnings });
      knots.splice(i + 1, 0, fitted.value.knot);
      read.splice(i, 1, false, false);
      readings.push(fitted.value.reading);
    }
  }
}
