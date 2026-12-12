import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBalance,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrimitive,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { readBalanceWindow } from "../law/human-physics/readBalanceWindow";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareWeightAt } from "../law/human-physics/prepareWeightAt";
import { unsupported as humanPhysicsUnsupported } from "../law/human-physics/unsupported";
import type { IHumanTrunkPoseCrouch } from "./IHumanTrunkPoseCrouch";
import type { IHumanTrunkPoseCrouchFit } from "./IHumanTrunkPoseCrouchFit";
import type { LegChannel } from "./LegChannel";
import { prepareHumanTrunkPoseCrouch } from "./prepareHumanTrunkPoseCrouch";
import { prepareHumanTrunkPoseCrouched } from "./prepareHumanTrunkPoseCrouched";

/**
 * A crouch: the hips sink and the trunk inclines forward over them (`sunk`),
 * the hips moved so the centre of mass stays over the feet where they bear,
 * back over flat feet and forward over a forefoot whose heel the ankle's
 * range lifts, and the body stands again (a duck, the dip before a jump, a
 * load taken into the legs). The crouch plants its legs itself on the feet
 * the standing posture shows (`footing`, `planted`), so the knees bend under
 * the sinking hips whatever the action before it left: a stance with leg
 * goals, or an exercise whose legs are joint angles alone, under which a root
 * lowered without goals would carry straight legs through the floor.
 * Parameter props: The body, the standing posture, the windows, the depth, the
 * pitch and the legs planted.
 * Returns: The primitive, on the root, the trunk and the planted legs.
 * When the depth or the pitch is negative.
 */
export function humanTrunkPoseCrouch(
  props: IHumanTrunkPoseCrouch,
): IAutoMovieResult<IAutoMovieMotionHumanPrimitive, IAutoMovieMotionError, null> {
  const requested: ReturnType<typeof readBalanceWindow> = readBalanceWindow(
    props, { balance: { by: "hips" } }, 0, { end: props.clock.end, events: [] },
    undefined, () => props.clock.events(),
  );
  if (!requested.success) return requested;
  const window: IAutoMovieMotionHumanBalance.Window = requested.value;
  if (window?.by === "trunk")
    return withContactWarnings(humanPhysicsUnsupported(
      window.by,
      "the crouch prescribes the trunk pitch and moves the hips under it",
    ), requested);
  for (const axis of ["depth", "pitch"] as const)
    if (props[axis] < 0) return withContactWarnings(refuseHumanMotion({
      kind: "parameter", axis, value: props[axis],
      feasible: { kind: "range", minimum: 0, maximum: null, unit: axis === "depth" ? "m" : "degrees" },
      reason: `a crouch's ${axis} cannot be negative`,
      fix: "give a depth and inclination of zero or more",
    }), requested);
  const fit: IHumanTrunkPoseCrouchFit = prepareHumanTrunkPoseCrouch(
    props,
    window,
  );
  const crouched: (
    posture: IAutoMovieMotionHumanPosture,
    ratio: number,
    weight?: number,
  ) => IAutoMovieMotionHumanPosture = prepareHumanTrunkPoseCrouched(fit);
  const weightAt: (t: number) => number = prepareWeightAt(window);
  const envelope: (t: number) => number = props.clock.envelope(
    props.rise,
    props.fall,
  );
  const legs: readonly AutoMovieHumanSide[] = props.legs ?? ["left", "right"];
  const value: IAutoMovieMotionHumanPrimitive = {
    channels: [
      "root",
      "trunk",
      ...legs.map((side: AutoMovieHumanSide): LegChannel => `${side}Leg`),
    ],
    start: props.clock.time(props.rise[0]),
    end: props.clock.time(props.fall[1]),
    write: (
      posture: IAutoMovieMotionHumanPosture,
      t: number,
    ): IAutoMovieMotionHumanPosture =>
      crouched(posture, envelope(t), weightAt(t)),
  };
  return { ...requested, value };
}
