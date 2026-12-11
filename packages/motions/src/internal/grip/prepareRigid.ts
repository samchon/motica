import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEffectorGoal,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { ORIGIN } from "../reference-frames/ORIGIN";
import type { IGrasp } from "./IGrasp";
import { OPPOSED } from "./OPPOSED";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * A later stage's goal on the prop just gripped, as a goal of the gripping
 * hand: the prop's point laid on the stage's frame carries the grip socket
 * where the grip holds it on the prop, so the hand follows the prop rigidly.
 * The approach is carried into the socket's frame, so a setback or retreat runs
 * along the same line.
 */
export function prepareRigid(
  context: IAutoMovieMotionHumanActionContext,
  grasp: IGrasp,
  goal: IAutoMovieMotionHumanEffectorGoal,
  i: number,
  time: number,
): IAutoMovieResult<IAutoMovieMotionHumanEffectorGoal, IAutoMovieMotionError, null> {
  const effector: IAutoMovieMotionHumanEffectorGoal["effector"] = goal.effector;
  const socket: IAutoMovieRigidTransform | undefined = grasp.socket;
  const gripped: IAutoMovieRigidTransform | undefined = grasp.prop;
  if (
    effector.type !== "held" ||
    effector.axis !== undefined ||
    socket === undefined ||
    gripped === undefined
  )
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: `stages[${i}].goal.effector`,
      value: effector.type,
      reason:
        "a prop gripped in this act is moved by laying its point, not by a held line",
      fix: "lay the prop's point on the stage's frame, or grip the prop in an earlier action",
    }], time);
  const point: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> =
    effector.site === undefined
      ? { success: true, value: gripped }
      : AutoMovieMotionHumanFrame.prepareAt(context, {
          target: { type: "site", entity: effector.prop, site: effector.site },
        })(time);
  if (!point.success) return point;
  const contact: boolean =
    (goal.align ?? (goal.target.type === "site" ? "contact" : "frame")) ===
    "contact";
  const offset: IAutoMovieRigidTransform = goal.offset ?? ORIGIN;
  const approach: IAutoMovieVector3 = goal.approach ?? { x: 0, y: -1, z: 0 };
  const opposed: (
    local: IAutoMovieRigidTransform,
  ) => IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareCompose(
    contact ? OPPOSED : ORIGIN,
  );
  const offsetBy: (
    local: IAutoMovieRigidTransform,
  ) => IAutoMovieRigidTransform =
    AutoMovieEngineRigidTransform.prepareCompose(offset);
  // The socket in the point's frame, behind the opposition a contact takes.
  const carried: IAutoMovieRigidTransform = opposed(
    AutoMovieEngineRigidTransform.prepareRelative(point.value)(socket),
  );
  const inverse: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
    carried.rotation,
  );
  return {
    ...point,
    value: {
      ...goal,
      effector: { type: "hand", side: grasp.side, surface: "grip" },
      offset: offsetBy(carried),
      align: "frame",
      approach: AutoMovieEngineQuaternion.rotateVector(inverse, approach),
    },
  };
}
