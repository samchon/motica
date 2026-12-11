import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanSupport,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { UP } from "../reference-frames/UP";
import type { HangHoldAnchor } from "./HangHoldAnchor";
import type { IHangStaged } from "./IHangStaged";
import { hangHoldPart } from "./hangHoldPart";
import { hangStagedAt } from "./hangStagedAt";
import { readHangHoldAnchor } from "./readHangHoldAnchor";
import { stagedHangHoldName } from "./stagedHangHoldName";

/**
 * A hang's hold as the support law's contact: its part, its place staged under
 * a name of its own on the entity that owns the site, and how it touches. A
 * hold bears on another entity's site; the performer's own body is no hold.
 */
export function holdHangContact(
  context: IAutoMovieMotionHumanActionContext,
  hold: IAutoMovieMotionHumanBase.IHold,
  axis: string,
  staged: IHangStaged[],
): IAutoMovieResult<IAutoMovieMotionHumanSupport.IContact, IAutoMovieMotionError, null> {
  const kind: "grip" | "bear" =
    hold.kind ?? (hold.effector.type === "hand" ? "grip" : "bear");
  const target: IAutoMovieMotionHumanBase.IHoldTarget = hold.target;
  const anchor: HangHoldAnchor = readHangHoldAnchor(target);
  // The floor under a point, or a frame offset from it (an inclined plate),
  // is a fixed world point with its normal, read once.
  if (anchor.type === "surface") {
    const measured: IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> =
      AutoMovieMotionHumanFrame.prepareAtResult(context, { target })(0);
    if (!measured.success) return measured;
    const ground: IAutoMovieRigidTransform = measured.value;
    return { ...measured, value: {
      part: hangHoldPart(hold.effector),
      target: {
        kind: "point",
        frame: "world",
        at: ground.position,
        normal: AutoMovieEngineQuaternion.rotateVector(ground.rotation, UP),
      },
      kind,
      ...(hold.step === true ? { step: true } : {}),
    } };
  }
  if (anchor.entity === undefined || anchor.entity === context.subject)
    return refuseHumanMotion({
      kind: "parameter",
      axis,
      value: anchor.site,
      reason: "a hang's hold names a site of the performer's own body",
      fix: "name the entity whose rung, rail, branch or rope the hold takes",
    }, context.offset, context.entry.posture.root);
  const name: string = stagedHangHoldName(anchor.site, target);
  if (hangStagedAt(staged, anchor.entity, name) === undefined) {
    staged.push({
      subject: anchor.entity,
      name,
      target,
      frame: AutoMovieMotionHumanFrame.prepareAt(context, { target }),
    });
  }
  return { success: true, value: {
    part: hangHoldPart(hold.effector),
    target: { kind: "prop", subject: anchor.entity, point: name },
    kind,
    ...(hold.step === true ? { step: true } : {}),
  } };
}
