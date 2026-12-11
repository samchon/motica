import { prepareScalarProgress } from "../../../phase-clock/prepareScalarProgress";
import {
  AutoMovieEngineAir,
  AutoMovieEngineGravity,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import { withContactWarnings } from "../../../partner-contact/withContactWarnings";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanRope,
  IAutoMovieMotionHumanRopeSwing,
  IAutoMovieProjectile,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanFrame,
} from "../../../../authoring/AutoMovieMotionHumanFrame";
import {
  AutoMovieMotionHumanPhases,
} from "../../../../authoring/AutoMovieMotionHumanPhases";
import {
  prepareFrozen as gymnasticsFlightPrepareFrozen,
} from "../../../airborne-motion/gymnastics-flight/prepareFrozen";
import { prepareStandPosture } from "../../../locomotion/prepareStandPosture";
import {
  prepareHumanShapeBlend,
} from "../../../pose-shape-blend/prepareHumanShapeBlend";
import type { ILine as IRopeLineLine } from "../../../rope/rope-line/ILine";
import { read as ropeLineRead } from "../../../rope/rope-line/read";
import { refusal as ropeLineRefusal } from "../../../rope/rope-line/refusal";
import type {
  ITrajectory as IRopeSwingTrajectoryTrajectory,
} from "../../../rope/rope-swing-trajectory/ITrajectory";
import { ropeSwingTrajectory } from "../../../rope/ropeSwingTrajectory";
import { prepareStuntFallBlend } from "./prepareStuntFallBlend";
import { prepareStuntFallLiveBlend } from "./prepareStuntFallLiveBlend";
import { ABSORB } from "./rope-swing/ABSORB";
import { ARM_BONES } from "./rope-swing/ARM_BONES";
import type { IRelease } from "./rope-swing/IRelease";
import { SAMPLES } from "./rope-swing/SAMPLES";
import { STEP_OFF } from "./rope-swing/STEP_OFF";
import { TOLERANCE } from "./rope-swing/TOLERANCE";
import { perpendicular } from "./rope-swing/perpendicular";
import { surfaceCentre } from "./rope-swing/surfaceCentre";

/**
 * Swing on an upright rope and let go onto a landing.
 *
 * The body hangs from the rope's anchor as a pendulum of radius `R`, the
 * anchor-to-hips length at the take-off: `theta(t) = theta0 cos(omega t)`,
 * `omega = sqrt(g / R)` (the small-swing closed form). The hands hold the rope
 * where it reached them at the take-off. At release the hips leave on the
 * tangent with the pendulum's speed and follow the drag-free projectile; the
 * release instant is the one on the forward half swing whose touchdown, at
 * standing hip height over the landing, lies nearest the landing's centre.
 * The body then absorbs into the stand on the landing.
 *
 * @param context The action's context, standing at the take-off holding the
 *   rope's height.
 * @param p The swing.
 * @returns The swing, flight and landing.
 * Refuses if the rope cannot reach the take-off or no release lands within
 *   `TOLERANCE` of the landing.
 */
export function ropeSwing(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanRope.IParams>,
  p: IAutoMovieMotionHumanRopeSwing,
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, null> {
  const body: IAutoMovieMotionHumanBody = context.body;
  const measure: IAutoMovieMotionHumanBody["measure"] = body.measure;
  const bound: ReturnType<typeof ropeLineRead> = ropeLineRead(context, p.rope, p.line);
  if (!bound.success) return bound;
  const line: IRopeLineLine = bound.value;
  const anchor: IAutoMovieVector3 = line.high;
  const target: ReturnType<typeof surfaceCentre> = surfaceCentre(
    context,
    p.landing,
    p.surface,
  );
  if (!target.success) return withContactWarnings(target, bound);
  const landing: IAutoMovieVector3 = target.value;
  const hips: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAtResult>> = AutoMovieMotionHumanFrame.prepareAtResult(context, {
    target: { type: "link", link: "hips" },
  })(0);
  if (!hips.success) return withContactWarnings(hips, bound, target);
  const hips0: IAutoMovieVector3 = hips.value.position;
  const grip: IAutoMovieVector3 = {
    ...hips0,
    y:
      hips0.y +
      (measure.shoulderHeight - measure.hipHeight) +
      0.5 * (measure.upperArm + measure.forearm),
  };
  const hold: number = AutoMovieEngineVector3.distance(anchor, grip);
  if (hold > line.length)
    return withContactWarnings(ropeLineRefusal(
      "line",
      p.line,
      `the rope is ${(hold - line.length).toFixed(3)} m too short to reach the take-off`,
      context.offset,
    ), bound, target, hips);

  // The swing's plane holds the anchor and runs toward the landing.
  const level: IAutoMovieVector3 = {
    x: landing.x - anchor.x,
    y: 0,
    z: landing.z - anchor.z,
  };
  const u: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(level);
  const up: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
  const g: number = AutoMovieEngineGravity.STANDARD;
  const trajectory: IRopeSwingTrajectoryTrajectory = ropeSwingTrajectory(
    anchor,
    u,
    hips0,
  );
  const stood: number = landing.y + measure.hipHeight;

  // Search the forward half swing for the release that lands nearest.
  let best: IRelease | undefined;
  for (let i: number = 1; i < SAMPLES; i++) {
    const t: number = (i / SAMPLES) * trajectory.half;
    const p0: IAutoMovieVector3 = trajectory.at(t);
    const v0: IAutoMovieVector3 = trajectory.velocity(t);
    const disc: number = v0.y * v0.y + 2 * g * (p0.y - stood);
    if (disc < 0) continue;
    const flight: number = (v0.y + Math.sqrt(disc)) / g;
    if (flight <= 0) continue;
    const miss: number = Math.hypot(
      p0.x + v0.x * flight - landing.x,
      p0.z + v0.z * flight - landing.z,
    );
    if (best === undefined || miss < best.miss)
      best = { release: t, flight, miss, from: p0, velocity: v0 };
  }
  if (best === undefined || best.miss > TOLERANCE)
    return withContactWarnings(ropeLineRefusal(
      "landing",
      p.landing,
      `no release lands within ${TOLERANCE} m of the landing (nearest ${best === undefined ? "none" : best.miss.toFixed(3) + " m"})`,
      context.offset,
    ), bound, target, hips);
  const release: IRelease = best;
  // The pendulum and the flight determine these lengths, so manner, skill
  // and seeds leave every contact and event on the same physical clock.
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"swing" | "release" | "touchdown">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "swing", length: release.release, fixed: true, event: false },
      { name: "release", length: release.flight, fixed: true },
      { name: "touchdown", length: ABSORB, fixed: true },
    ],
  });
  if (!clock.success) return withContactWarnings(clock, bound, target, hips);
  const phases: IAutoMovieMotionHumanPhases<"start" | "swing" | "release" | "touchdown" | "end"> = clock.value;
  const releasedAt: number = phases.time("release");
  const touchdown: number = phases.time("touchdown");
  const end: number = phases.end;
  const yaw: number = (Math.atan2(u.x, u.z) * 180) / Math.PI;
  const standing: IAutoMovieMotionHumanPosture = prepareStandPosture(body)(
    { ...landing },
    yaw,
  );
  const flight: IAutoMovieProjectile = {
    origin: release.from,
    velocity: release.velocity,
    gravity: { x: 0, y: -g, z: 0 },
  };

  // The hanging arms reach up the rope; the body leans along it.
  const hangJoints: IAutoMovieMotionHumanPosture["joints"] = {
    ...standing.joints,
    leftUpperArm: [170, 15, 0],
    rightUpperArm: [170, 15, 0],
    leftLowerArm: [15, 0, 0],
    rightLowerArm: [15, 0, 0],
  };
  function lean(toward: IAutoMovieVector3): number {
    return (
      (Math.atan2(AutoMovieEngineVector3.dot(toward, u), toward.y) * 180) /
      Math.PI
    );
  }
  const released: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
    AutoMovieEngineVector3.subtract(anchor, release.from),
  );
  function shape(
    hips: IAutoMovieVector3,
    toward: IAutoMovieVector3,
    joints: IAutoMovieMotionHumanPosture["joints"],
  ): IAutoMovieMotionHumanPosture {
    return {
      root: AutoMovieEngineVector3.subtract(
        hips,
        AutoMovieEngineVector3.scale(toward, measure.hipHeight),
      ),
      yaw,
      pitch: lean(toward),
      roll: 0,
      joints,
      limbs: {},
    };
  }
  const landed: IAutoMovieMotionHumanPosture = { ...standing, limbs: {} };
  const flown: ReturnType<typeof AutoMovieEngineAir.prepareProjectile> =
    AutoMovieEngineAir.prepareProjectile(flight);
  const arrival: IAutoMovieMotionHumanPosture = shape(
    flown(release.flight).position,
    up,
    standing.joints,
  );
  const touching: ReturnType<typeof prepareStuntFallBlend> =
    prepareStuntFallBlend(arrival, landed);
  const entered: IAutoMovieMotionHumanPosture = {
    ...context.entry.posture,
    limbs: {},
  };

  // Solve the carried hanging arms at the first displayed hang during plan
  // preparation. Reading the film out of order cannot choose another fit.
  const firstHips: IAutoMovieVector3 = trajectory.at(0);
  const firstToward: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
    AutoMovieEngineVector3.subtract(anchor, firstHips),
  );
  const hand: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    anchor,
    AutoMovieEngineVector3.scale(firstToward, hold),
  );
  const elbows: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    hand,
    AutoMovieEngineVector3.scale(u, -measure.upperArm),
  );
  const handSide: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    perpendicular(u),
    measure.shoulderHalfWidth / 2,
  );
  const hung: IAutoMovieMotionHumanPosture = {
    ...shape(firstHips, firstToward, hangJoints),
    limbs: {
      leftArm: {
        point: AutoMovieEngineVector3.add(hand, handSide),
        bend: elbows,
      },
      rightArm: {
        point: AutoMovieEngineVector3.subtract(hand, handSide),
        bend: elbows,
      },
    },
  };
  const solved: IAutoMovieMotionHumanPosture["joints"] =
    gymnasticsFlightPrepareFrozen(body)(hung).joints;
  const hungJoints: IAutoMovieMotionHumanPosture["joints"] = { ...hangJoints };
  for (const bone of ARM_BONES) {
    const joint = solved[bone];
    if (joint !== undefined) hungJoints[bone] = joint;
  }
  const flightJoints: ReturnType<typeof prepareHumanShapeBlend> =
    prepareHumanShapeBlend(hungJoints, standing.joints);
  const absorbed: (t: number) => number = phases.ratio("touchdown", "end");
  const flying: (t: number) => number = phases.ratio("release", "touchdown");
  const righting: ReturnType<typeof AutoMovieEngineVector3.prepareLerp> =
    AutoMovieEngineVector3.prepareLerp(released, up);
  const stepped: ReturnType<typeof prepareScalarProgress> =
    prepareScalarProgress({ from: 0, to: STEP_OFF });
  const stepOff: ReturnType<
    typeof prepareStuntFallLiveBlend<IAutoMovieMotionHumanPosture>
  > = prepareStuntFallLiveBlend<IAutoMovieMotionHumanPosture>(
    entered,
    { ...hung, joints: hungJoints, limbs: {} },
    {
      toRoot: (posture): IAutoMovieVector3 => posture.root,
      toPitch: (posture): number => posture.pitch,
    },
  );
  const posture: IAutoMovieMotionHumanActionPlan["posture"] = (
    requested: number,
  ): IAutoMovieMotionHumanPosture => {
    const t: number = Math.max(0, Math.min(end, requested));
    if (t >= touchdown) return touching(absorbed(t));
    if (t >= releasedAt) {
      // In flight the body rights itself and lowers its arms by touchdown.
      const hips: IAutoMovieVector3 = flown(t - releasedAt).position;
      const k: number = flying(t);
      const joints: IAutoMovieMotionHumanPosture["joints"] = flightJoints(k);
      return shape(hips, AutoMovieEngineVector3.normalize(righting(k)), joints);
    }
    // Hanging, the hands on the rope where it reached them at the take-off.
    const hips: IAutoMovieVector3 = trajectory.at(t);
    const toward: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      AutoMovieEngineVector3.subtract(anchor, hips),
    );
    const hanging: IAutoMovieMotionHumanPosture = shape(hips, toward, {
      ...hungJoints,
    });
    return t >= STEP_OFF ? hanging : stepOff(stepped(t), hanging);
  };
  const value: IAutoMovieMotionHumanActionPlan = {
    end,
    events: phases
      .events()
      .filter(
        ({ name }): boolean => name === "release" || name === "touchdown",
      ),
    contacts: [
      {
        part: "leftHand",
        kind: "grip",
        support: { kind: "prop", subject: p.rope },
        start: 0,
        end: releasedAt / end,
      },
      {
        part: "rightHand",
        kind: "grip",
        support: { kind: "prop", subject: p.rope },
        start: 0,
        end: releasedAt / end,
      },
      {
        part: "leftFoot",
        kind: "bear",
        support: { kind: "prop", subject: p.landing },
        start: touchdown / end,
        end: 1,
      },
      {
        part: "rightFoot",
        kind: "bear",
        support: { kind: "prop", subject: p.landing },
        start: touchdown / end,
        end: 1,
      },
    ],
    base: { kind: "standing" },
    posture,
    yields: [],
  };
  return withContactWarnings({ success: true, value }, bound, target, hips, clock);
}
