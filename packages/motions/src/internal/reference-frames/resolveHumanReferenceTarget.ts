import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFrame,
  IAutoMovieMotionTarget,
  IAutoMovieResult,
} from "@automovie/interface";

import { HUMAN_TARGET_DEFAULTS } from "./HUMAN_TARGET_DEFAULTS";
import { prepareResolveHumanTarget } from "./prepareResolveHumanTarget";
import { readHumanPersonFrameTarget } from "./readHumanPersonFrameTarget";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Resolve an authored target into a frame interpreted at the performer's entry. */
export function resolveHumanReferenceTarget(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanFrame.IOf,
): IAutoMovieResult<IAutoMovieMotionFrameTarget, IAutoMovieMotionError, null> {
  const target: IAutoMovieMotionTarget = props.target;
  switch (target.kind) {
    case "person":
      return { success: true, value: readHumanPersonFrameTarget(target) };
    case "self":
      return { success: true, value: { type: "site", site: target.region } };
    case "prop":
      return { success: true, value: { type: "site", entity: target.subject, site: target.point } };
    case "point": {
      // The point in its own frame (world, the performer's or in
      // statures), placed as every legacy point target is.
      const placed: ReturnType<ReturnType<typeof prepareResolveHumanTarget>> =
        prepareResolveHumanTarget(context, target, HUMAN_TARGET_DEFAULTS.ahead)(
          context.entry.time,
          context.entry.posture,
        );
      if (!placed.success) return placed;
      return {
        ...placed,
        value: {
          type: "world",
          transform: {
            position: placed.value.point,
            rotation:
              props.facing === "entry"
                ? AutoMovieEngineQuaternion.prepareAxisAngle({
                    x: 0,
                    y: 1,
                    z: 0,
                  })(context.entry.posture.yaw)
                : AutoMovieEngineQuaternion.identity(),
          },
        },
      };
    }
    case "none":
      return refuseHumanMotion({
        kind: "parameter",
        axis: "target",
        value: target,
        performer: context.subject,
        reason: "the target names nothing a frame can be read on",
        fix: "name a person, a prop or a point",
      }, context.entry.time);
  }
}
