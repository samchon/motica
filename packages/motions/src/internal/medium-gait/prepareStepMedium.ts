import {
  AutoMovieEngineGravity,
  AutoMovieEngineVector3,
  AutoMovieEngineWind,
} from "@automovie/engine";
import type {
  AutoMovieMotionHumanChannel,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanStep,
  IAutoMovieMotionHumanWalkGait,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanWater } from "../../perform/AutoMovieMotionHumanWater";
import { prepareMotionIntervalProgress } from "../phase-clock/prepareMotionIntervalProgress";
import { FORWARD } from "../reference-frames/FORWARD";
import { ZERO } from "../reference-frames/ZERO";
import { prepareHumanTrunkPosePivot } from "../trunk-pose/prepareHumanTrunkPosePivot";
import { WALK_LANDING_EVENT } from "../walk-step-schedule/WALK_LANDING_EVENT";
import type { IStepMedium } from "./IStepMedium";
import { CLEARANCE as HUMAN_MEDIUM_WALK_DATA_CLEARANCE } from "./human-medium-walk-data/CLEARANCE";
import { humanMediumTerrainPace } from "./humanMediumTerrainPace";
import { keepStepMediumPlan } from "./keepStepMediumPlan";
import { prepareHumanWadePace } from "./prepareHumanWadePace";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * Bind the entry body and media for a level route. Soft ground and water set
 * the pace by the medium walk's laws (`humanMediumTerrainPace`,
 * `prepareHumanWadePace`) on Engine's Jolt-derived segment drag. The directional tilt uses the force angle of Trunk.lean.
 *
 * @see https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/shape-effects-on-drag-2/
 */
export function prepareStepMedium(
  context: IAutoMovieMotionHumanActionContext,
  media: readonly IAutoMovieMotionHumanStep.IMedium[],
): IAutoMovieResult<
  (gait: IAutoMovieMotionHumanWalkGait, from: IAutoMovieVector3, to: IAutoMovieVector3) => IStepMedium,
  IAutoMovieMotionError,
  null
> {
  if (media.length === 0)
    return { success: true, value: (gait) => ({ gait, apply: keepStepMediumPlan }) };
  const { body, entry } = context;
  const { measure }: typeof body = body;
  const gl: number = AutoMovieEngineGravity.STANDARD * measure.hipHeight;
  const weight: number = body.massModel.mass * AutoMovieEngineGravity.STANDARD;
  const floor: number = (entry.feet.left.ankle.y + entry.feet.right.ankle.y) / 2 - measure.ankleHeight;
  const water: Extract<IAutoMovieMotionHumanStep.IMedium, { type: "water" }>[] = [];
  const wind: Extract<IAutoMovieMotionHumanStep.IMedium, { type: "wind" }>[] = [];
  let groundPace: number = 1;
  let depth: number = 0;
  const errors: IAutoMovieMotionError[] = [];
  for (const medium of media) {
    if (medium.type === "wind") {
      wind.push(medium);
      continue;
    }
    const maximum: number = medium.type === "water" ? measure.shoulderHeight
      : medium.type === "ice" ? 0 : measure.shank;
    const admitted: IAutoMovieResult<number, IAutoMovieMotionError, null> = admitHumanNumericRange("medium.depth", medium.depth, {
      kind: "range", minimum: 0, maximum, unit: "m",
    });
    if (!admitted.success) errors.push(...admitted.errors);
    if (medium.type === "water") {
      if (admitted.success && medium.depth > 0) water.push(medium);
    } else {
      if (medium.friction !== undefined)
        errors.push(...humanValidationFailure(context, [{
          kind: "parameter", axis: "medium.friction", value: medium.friction,
          reason: "the level gait does not solve friction-limited contacts",
          fix: "omit friction, or use a contact command that admits a friction bound",
        }]).errors);
      if (!admitted.success) continue;
      depth = Math.max(depth, medium.depth);
      groundPace = Math.min(groundPace, humanMediumTerrainPace(medium.type, medium.depth));
    }
  }
  if (errors.length > 0) return { success: false, value: null, errors };
  const bones: IAutoMovieResolvedBones | undefined = water.length === 0
    ? undefined
    : body.poseResolution.resolveMap(entry.pose);
  const wet: readonly ReturnType<typeof AutoMovieMotionHumanWater.prepareForces>[] = water.map(
    ({ depth: level }) =>
      AutoMovieMotionHumanWater.prepareForces(body, { surface: floor + level }),
  );
  const wade: ((drag: number) => number) | undefined =
    bones === undefined ? undefined : prepareHumanWadePace(body, bones, floor);
  const pace: number = wet.reduce(
    (current: number, forces: ReturnType<typeof AutoMovieMotionHumanWater.prepareForces>): number =>
      Math.min(
        current,
        wade!(AutoMovieEngineVector3.length(forces(bones!, FORWARD).drag)),
      ),
    groundPace,
  );
  const pivot: ReturnType<typeof prepareHumanTrunkPosePivot> = prepareHumanTrunkPosePivot(
    body,
  );
  // Approximate the trunk's frontal section as a rectangle. Cd = 1.28 is
  // NASA Glenn's normal flat-plate coefficient. The engine owns the force law.
  const area: number = measure.shoulderHalfWidth * 2 * (measure.shoulderHeight - measure.hipHeight);
  return { success: true, value: adjust };

  function adjust(
    gait: IAutoMovieMotionHumanWalkGait,
    from: IAutoMovieVector3,
    to: IAutoMovieVector3,
  ): IStepMedium {
    const delta: IAutoMovieVector3 = {
      x: to.x - from.x,
      y: 0,
      z: to.z - from.z,
    };
    const distance: number = Math.hypot(delta.x, delta.z);
    if (distance === 0) return { gait, apply: keepStepMediumPlan };
    const direction: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
      delta,
      1 / distance,
    );
    const froude: number = gait.froude * pace * pace;
    const velocity: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
      direction,
      Math.sqrt(froude * gl),
    );
    let force: IAutoMovieVector3 = ZERO;
    wet.forEach((forces: ReturnType<typeof AutoMovieMotionHumanWater.prepareForces>, index: number): void => {
      force = AutoMovieEngineVector3.add(force, forces(bones!, AutoMovieEngineVector3.subtract(velocity, water[index]!.current ?? ZERO)).drag);
    });
    for (const { velocity: air } of wind)
      force = AutoMovieEngineVector3.add(force, AutoMovieEngineWind.force({
        velocity, air, normal: direction, area, drag: 1.28, lift: 0, twoSided: true,
      }));
    const horizontal: number = Math.hypot(force.x, force.z);
    const into: IAutoMovieVector3 = horizontal === 0
      ? ZERO
      : AutoMovieEngineVector3.scale(
          { ...force, y: 0 },
          -Math.atan2(horizontal, weight) * 180 / (Math.PI * horizontal),
        );
    return {
      gait: {
        ...gait,
        froude,
        ...(depth === 0 ? {} : {
          lift: gait.lift + depth / measure.hipHeight,
          toeClearance: depth + HUMAN_MEDIUM_WALK_DATA_CLEARANCE,
        }),
      },
      apply(plan): IAutoMovieMotionHumanActionPlan {
        if (horizontal === 0 || plan.end === 0) return plan;
        const first: number = plan.events.find((event) => WALK_LANDING_EVENT.test(event.name))?.time ?? plan.end / 2;
        const ramp: number = Math.min(first > 0 ? first : plan.end / 2, plan.end / 2);
        const entering: (t: number) => number = prepareMotionIntervalProgress(0, ramp);
        const leaving: (t: number) => number = prepareMotionIntervalProgress(plan.end - ramp, plan.end);
        function lean(read: IAutoMovieMotionHumanActionPlan.Read): IAutoMovieMotionHumanActionPlan.Read {
          return (t, projection, evaluation) => {
            const posture: IAutoMovieMotionHumanPosture = read(t, projection, evaluation);
            const share: number = entering(t) - leaving(t);
            const yaw: number = posture.yaw * Math.PI / 180;
            return pivot(posture, {
              pitch: share * (into.x * Math.sin(yaw) + into.z * Math.cos(yaw)),
              roll: share * (-into.x * Math.cos(yaw) + into.z * Math.sin(yaw)),
            });
          };
        }
        return {
          ...plan,
          posture: lean(plan.posture),
          preparePosture: (channels: readonly AutoMovieMotionHumanChannel[]) =>
            lean(plan.preparePosture?.(channels) ?? plan.posture),
        };
      },
    };
  }
}
