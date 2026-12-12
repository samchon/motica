import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanReach,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { joinHumanParts } from "../part-composition/joinHumanParts";
import { humanReachTrajectoryOwn } from "../reach-placement/humanReachTrajectoryOwn";
import { prefixed } from "./prefixed";
import { armBone } from "./reach-both/armBone";
import { ride } from "./reach-both/ride";
import { reachArm } from "./reachArm";
import { withParts } from "./withParts";

/**
 * Both arms moved through their stages, each as `arm` moves it: an arm
 * whose goal lies on the other arm (a hand on the other elbow) holds that
 * goal in the other arm's segment, read live, so it rides it, and crossed
 * arms each ride the other.
 */
export function reachBoth<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanReach.IBoth<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  for (const { side, named } of [
    { side: "left", named: props.left.side },
    { side: "right", named: props.right.side },
  ] as const)
    if (named !== side)
      return refuseHumanMotion({
        performer: context.subject,
        kind: "parameter",
        axis: `${side}.side`,
        value: named,
        feasible: { kind: "alternatives", values: [side] },
        reason: `the ${side} arm's props name the ${named} arm`,
        fix: `name the ${side} arm under ${side}`,
      }, context.offset);
  const leftFollows: boolean = follows(props.left, "right");
  const rightFollows: boolean = follows(props.right, "left");
  if (leftFollows !== rightFollows) {
    const driver: AutoMovieHumanSide = leftFollows ? "right" : "left";
    const follower: AutoMovieHumanSide = leftFollows ? "left" : "right";
    const movement: ReturnType<typeof arm> = arm(driver, context);
    if (!movement.success) return movement;
    const driven: IAutoMovieMotionHumanPreparedPart = movement.value;
    const supported: ReturnType<typeof arm> = arm(follower, withParts(context, [driven]));
    return together(movement, supported.success
      ? { ...supported, value: ride(supported.value, follower, driver) }
      : supported);
  }
  return together(arm("left", context), arm("right", context));

  function follows(
    armProps: IAutoMovieMotionHumanReach.IArm<Instant>,
    side: AutoMovieHumanSide,
  ): boolean {
    return armProps.stages.some((stage): boolean => {
      if (stage.type !== "goal" || stage.goal.track === "frozen") return false;
      const bone = humanReachTrajectoryOwn(context, stage.goal.target);
      if (bone === undefined) return false;
      return armBone(bone, side);
    });
  }

  function arm(
    side: AutoMovieHumanSide,
    base: IAutoMovieMotionHumanActionContext,
  ): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
    return prefixed(
      `${side}.`, (): ReturnType<typeof reachArm<Instant>> => reachArm(base, props[side]),
    );
  }

  function together(
    first: ReturnType<typeof arm>,
    next: ReturnType<typeof arm>,
  ): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
    const warnings: readonly IAutoMovieMotionError[] = [...(first.warnings ?? []), ...(next.warnings ?? [])];
    const notes: Pick<ReturnType<typeof arm>, "warnings"> = warnings.length === 0 ? {} : { warnings };
    if (first.success && next.success)
      return { success: true, value: joinHumanParts([first.value, next.value]), ...notes };
    return {
      success: false,
      value: first.value ?? next.value,
      errors: [...(first.success ? [] : first.errors), ...(next.success ? [] : next.errors)],
      ...notes,
    };
  }
}
