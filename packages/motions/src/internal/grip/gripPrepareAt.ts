import type {
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionContactFreedom,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGrip,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareCloseHumanGrip } from "../grasp-target/prepareCloseHumanGrip";
import type { IHumanGripOnHeld } from "../grasp/IHumanGripOnHeld";
import { prepareHumanGripOnAt } from "../grasp/prepareHumanGripOnAt";
import { propOf } from "./propOf";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Prepare a displayed grip reader with its material and closure findings. */
export function prepareGripAt(
  context: IAutoMovieMotionHumanActionContext,
  props: Pick<IAutoMovieMotionHumanGrip.IAt, "target" | "side" | "grip">,
): IAutoMovieResult<(t: number) => IAutoMovieResult<IAutoMovieMotionHumanGrip.IHeld, IAutoMovieMotionError, null>, IAutoMovieMotionError, null> {
  const subject: ReturnType<typeof propOf> = propOf(props.target, context.offset);
  if (!subject.success) return subject;
  const wrist: number = context.body.measure.forearm;
  const held: ReturnType<typeof prepareHumanGripOnAt> = prepareHumanGripOnAt(
    context,
    context.body,
    {
      subject: subject.value,
      affordance: props.target.site,
      side: props.side,
      ...(props.grip === undefined ? {} : { kind: props.grip }),
      bend: { x: 0, y: 0, z: 0 },
    },
    context.offset,
  );
  if (!held.success) return held;
  const readHeld: NonNullable<typeof held.value> = held.value;
  function value(t: number): IAutoMovieResult<IAutoMovieMotionHumanGrip.IHeld, IAutoMovieMotionError, null> {
    const sampled: ReturnType<typeof readHeld> = readHeld(context.offset + t);
    if (!sampled.success) return sampled;
    const read: IHumanGripOnHeld = sampled.value;
    const goal: IAutoMovieHumanLimbGoal = {
      ...read.goal,
      bend: {
        x: read.goal.point.x,
        y: read.goal.point.y - wrist,
        z: read.goal.point.z,
      },
    };
    const closure: IAutoMovieMotionHumanGrip.ICloseResult =
      prepareCloseHumanGrip(
        context.body,
        props.side,
        props.grip ?? read.target.grip,
      )(
        { point: goal.point, rotation: goal.rotation! },
        read.target.colliders,
      );
    const inside: [string, number] | undefined = Object.entries(
      closure.gaps,
    ).find(
      ([, gap]: [string, number | undefined]): boolean => (gap ?? 0) < 0,
    ) as [string, number] | undefined;
    if (inside !== undefined)
      return refuseHumanMotion({
        kind: "reach",
        axis: "affordance",
        value: props.target.site,
        feasible: null,
        reason: `the ${inside[0]} would close ${(-inside[1] * 1000).toFixed(1)} mm inside the part`,
        fix: "choose another grip kind or affordance",
      }, context.offset + t, goal.point);
    const free: IAutoMovieMotionContactFreedom | undefined = goal.freedom;
    const prepared: IAutoMovieMotionHumanGrip.IHeld = {
      goal,
      closure,
      aperture: read.aperture,
      ...(free !== undefined &&
      (free.type === "cylinder" || free.type === "hook") &&
      goal.contact !== undefined
        ? { line: { point: goal.contact, axis: free.axis } }
        : {}),
    };
    return { ...sampled, value: prepared };
  }
  return { ...held, value };
}
