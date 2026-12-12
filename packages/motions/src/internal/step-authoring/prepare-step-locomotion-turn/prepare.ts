import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanFoot,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanPosture } from "../../../posture/AutoMovieMotionHumanPosture";
import { prepareHumanFootSockets } from "../../foot-support/prepareHumanFootSockets";
import { SIDES } from "../../reference-frames/SIDES";
import type { IAnchor as IPrepareStepLocomotionTurnAnchor } from "./IAnchor";
import { admitStepMovingOpening } from "./admitStepMovingOpening";
import { fail as prepareStepLocomotionTurnFail } from "./fail";
import { humanValidationFailure } from "../../human-refusal-diagnostics/humanValidationFailure";

/** Verify the existing stride continuation against the displayed cut pose. */
export function prepare(
  context: IAutoMovieMotionHumanActionContext,
  first: IAutoMovieVector3 | undefined,
  opening: number,
): IAutoMovieResult<
  (plan: IAutoMovieMotionHumanActionPlan) => IAutoMovieResult<undefined, IAutoMovieMotionError, null>,
  IAutoMovieMotionError,
  null
> {
  const { body, entry }: IAutoMovieMotionHumanActionContext = context;
  const opened: ReturnType<typeof admitStepMovingOpening> = admitStepMovingOpening(context, opening);
  if (!opened.success) return opened;
  const velocity: IAutoMovieVector3 = AutoMovieEngineVector3.horizontal(
    entry.velocity.linear,
  );
  if (first === undefined || AutoMovieEngineVector3.dot(
    AutoMovieEngineVector3.horizontal(AutoMovieEngineVector3.subtract(first, entry.posture.root)),
    velocity,
  ) <= 0)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "entry",
      value: "moving",
      reason: "the first leg does not continue in the direction of the displayed travel",
      fix: "start along the incoming travel before the corner or enter the turn from rest",
    }], 0, entry.posture.root);
  const plants: AutoMovieHumanSide[] = SIDES.filter(
    (side): boolean => entry.feet[side].planted,
  );
  if (plants.length === 0)
    return prepareStepLocomotionTurnFail(context, "support", "airborne", "the moving cut needs a displayed ground plant");
  const before: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
    entry.pose,
  );
  const anchors: IPrepareStepLocomotionTurnAnchor[] = [];
  for (const side of plants) {
    const part: IPrepareStepLocomotionTurnAnchor["part"] = `${side}Foot`;
    const support: IAutoMovieMotionHumanEntryState.ISupport | undefined = entry.supports.find((one): boolean =>
      one.part === part && one.support.kind === "ground" && (one.kind === "plant" || one.kind === "pivot"),
    );
    if (support === undefined)
      return prepareStepLocomotionTurnFail(context, "support", part, "the displayed foot has no declared ground bearing");
    const sockets: ReturnType<typeof prepareHumanFootSockets> = prepareHumanFootSockets(body, side);
    const visible: IAutoMovieMotionHumanFoot.ISocket[] = sockets(before);
    const contact: IAutoMovieMotionHumanFoot.ISocket = support.kind === "pivot"
      ? visible.find(({ socket }): boolean => socket === "ball")!
      : visible.reduce((lower, next): IAutoMovieMotionHumanFoot.ISocket => next.point.y < lower.point.y ? next : lower);
    anchors.push({ part, sockets, contact });
  }
  const display: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
    AutoMovieMotionHumanPosture.prepareDisplay(body);
  return { success: true, value: certify };

  function certify(plan: IAutoMovieMotionHumanActionPlan): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
    const errors: IAutoMovieMotionError[] = [];
    const shown: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
      display(plan.posture(0)),
    );
    for (const bone of ["hips", "leftFoot", "rightFoot"] as const) {
      const index: number = AutoMovieEngineBoneIndex[bone];
      const entered: IAutoMovieVector3 = before[index]!.worldPosition;
      const fitted: IAutoMovieVector3 = shown[index]!.worldPosition;
      const jump: number = AutoMovieEngineVector3.distance(fitted, entered);
      if (jump > AutoMovieEngineFilmTolerance.JUMP)
        errors.push(...prepareStepLocomotionTurnFail(
          context,
          "entry",
          bone,
          `the fitted gait jumps ${jump.toFixed(4)} m at the displayed cut (limit ${AutoMovieEngineFilmTolerance.JUMP} m, vertical change ${(fitted.y - entered.y).toFixed(4)} m)`,
        ).errors);
    }
    for (const { part, sockets, contact } of anchors) {
      const window: IAutoMovieMotionHumanContactWindow | undefined = plan.contacts.find((one): boolean =>
        one.part === part && one.start === 0 && one.end > 0 &&
        (one.kind === "plant" || one.kind === "pivot") && one.support.kind === "ground",
      );
      if (window === undefined) {
        errors.push(...prepareStepLocomotionTurnFail(context, "support", part, "the fitted gait drops the entered floor contact at the cut").errors);
        continue;
      }
      const opening: IAutoMovieVector3 = sockets(shown).find(
        ({ socket }): boolean => socket === contact.socket,
      )!.point;
      if (AutoMovieEngineVector3.distance(opening, contact.point) > AutoMovieEngineFilmTolerance.SLIP)
        errors.push(...prepareStepLocomotionTurnFail(context, "support", part, "the fitted gait moves the displayed floor contact at the cut").errors);
    }
    return errors.length === 0
      ? { success: true, value: undefined }
      : { success: false, value: null, errors };
  }
}
