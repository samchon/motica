import {
  AutoMovieEngineMath,
  AutoMovieEnginePopulationFormation,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPosture,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_POSTURE_LIMBS as LIMBS } from "../body-kinematics/HUMAN_POSTURE_LIMBS";
import type { IInput as IPrepareInstancePostureInput } from "./prepare-instance-posture/IInput";
import type { Reader as PrepareInstancePostureReader } from "./prepare-instance-posture/Reader";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Prepare one member as a phase-shifted rigid copy of its template.
 *
 * @param props The template reader, admitted clock and entering frame.
 * @returns A read of the instance at an action second.
 */
export function prepareInstancePosture<Body extends object>(
  props: IPrepareInstancePostureInput<Body>,
): IAutoMovieResult<
  (t: number) => IAutoMovieResult<IAutoMovieMotionHumanPosture, IAutoMovieMotionError, null>,
  IAutoMovieMotionError,
  null
> {
  const { name, template, entered, start, end, lag, turnLimit, rate } = props;
  const readable: PrepareInstancePostureReader | undefined =
    template.posture?.bind(template);
  if (readable === undefined || template.body !== props.body)
    return refuseHumanMotion({
      kind: "participant",
      axis: "of",
      value: name,
      reason:
        readable === undefined
          ? `${name}'s placed posture cannot be read here`
          : `${name} is on another body, whose limbs the instance would carry`,
      fix: "instance a template of the same body from the same pool",
    });
  // Bound after narrowing: the hoisted `shown` below reads it.
  const read: PrepareInstancePostureReader = readable;

  function shown(t: number): IAutoMovieMotionHumanPosture {
    return read(start + t - lag);
  }
  const first: IAutoMovieMotionHumanPosture = shown(0);
  for (let k: number = 1; k <= Math.ceil(end * rate); ++k) {
    const yaw: number = shown(Math.min(end, k / rate)).yaw;
    const turned: number = Math.abs(
      AutoMovieEngineMath.wrapDegrees(yaw - first.yaw),
    );
    if (turned > turnLimit)
      return refuseHumanMotion({
        kind: "participant",
        axis: "of",
        value: name,
        feasible: {
          kind: "range",
          minimum: 0,
          maximum: turnLimit,
          unit: "degrees",
        },
        reason: `${name} turns ${turned.toFixed(1)} degrees ${(k / rate).toFixed(3)} s into the span, so a rigid copy would no longer stand in its place`,
        fix: "perform the member in full through the turn",
      }, start + Math.min(end, k / rate));
  }

  const turn: number = entered.yaw - first.yaw;
  const offset: IAutoMovieVector3 =
    AutoMovieEnginePopulationFormation.prepareRotateFormationLocalOffset(
      -first.yaw,
    )({
      x: entered.root.x - first.root.x,
      y: 0,
      z: entered.root.z - first.root.z,
    });
  const turned: ReturnType<
    typeof AutoMovieEnginePopulationFormation.prepareRotateFormationLocalOffset
  > = AutoMovieEnginePopulationFormation.prepareRotateFormationLocalOffset(
    turn,
  );
  const spin: IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareAxisAngle(
    { x: 0, y: 1, z: 0 },
  )(turn);
  function value(t: number): IAutoMovieResult<IAutoMovieMotionHumanPosture, IAutoMovieMotionError, null> {
    const source: IAutoMovieMotionHumanPosture = shown(
      Math.min(end, Math.max(0, t)),
    );
    const root: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      source.root,
      AutoMovieEnginePopulationFormation.prepareRotateFormationLocalOffset(
        source.yaw,
      )(offset),
    );
    function move(point: IAutoMovieVector3): IAutoMovieVector3 {
      return AutoMovieEngineVector3.add(
        root,
        turned(AutoMovieEngineVector3.subtract(point, source.root)),
      );
    }
    const limbs: IAutoMovieMotionHumanPosture["limbs"] = {};
    for (const limb of LIMBS) {
      const goal: IAutoMovieHumanLimbGoal | undefined = source.limbs[limb];
      if (goal === undefined) continue;
      if (goal.clear !== undefined || goal.rests !== undefined)
        return refuseHumanMotion({
          kind: "participant",
          axis: "of",
          value: name,
          reason: `${name}'s ${limb} keeps clear of or rests on colliders of its own place`,
          fix: "perform the member in full while its limbs work against the scene",
        }, start + Math.min(end, Math.max(0, t)));
      limbs[limb] =
        goal.on !== undefined
          ? goal
          : {
              ...goal,
              point: move(goal.point),
              bend: move(goal.bend),
              ...(goal.rotation === undefined
                ? {}
                : {
                    rotation: AutoMovieEngineQuaternion.multiply(
                      spin,
                      goal.rotation,
                    ),
                  }),
            };
    }
    return { success: true, value: { ...source, root, yaw: source.yaw + turn, limbs } };
  }
  return { success: true, value };
}
