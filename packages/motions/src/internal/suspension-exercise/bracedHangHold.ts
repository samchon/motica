import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import type { IHangBracedHold } from "../locomotion/IHangBracedHold";
import { UP } from "../reference-frames/UP";
import type { HangHoldAnchor } from "./HangHoldAnchor";
import type { IHangStaged } from "./IHangStaged";
import { hangStagedAt } from "./hangStagedAt";
import { readHangHoldAnchor } from "./readHangHoldAnchor";
import { stagedHangHoldName } from "./stagedHangHoldName";

/**
 * A braced hold's place and frame as the action starts.
 */
export function bracedHangHold(
  context: IAutoMovieMotionHumanActionContext,
  hold: IAutoMovieMotionHumanBase.IHold,
  staged: readonly IHangStaged[],
): IAutoMovieResult<IHangBracedHold, IAutoMovieMotionError, null> {
  const { target } = hold;
  const anchor: HangHoldAnchor = readHangHoldAnchor(target);
  const name: string | undefined =
    anchor.type === "site"
      ? stagedHangHoldName(anchor.site, target)
      : undefined;
  const place: IHangStaged | undefined =
    anchor.type === "site"
      ? hangStagedAt(staged, anchor.entity!, name!)
      : undefined;
  const reading: ReturnType<IHangStaged["frame"]> = (
    place?.frame ?? AutoMovieMotionHumanFrame.prepareAt(context, { target })
  )(0);
  if (!reading.success) return reading;
  const frame: IAutoMovieRigidTransform = reading.value;
  return { ...reading, value: {
    point: frame.position,
    normal: AutoMovieEngineQuaternion.rotateVector(frame.rotation, UP),
    along: AutoMovieEngineQuaternion.rotateVector(frame.rotation, {
      x: 1,
      y: 0,
      z: 0,
    }),
    floor: target.type === "surface",
    kind: hold.kind ?? (hold.effector.type === "hand" ? "grip" : "bear"),
    step: hold.step === true,
    support:
      anchor.type === "surface"
        ? { kind: "ground" }
        : { kind: "prop", subject: anchor.entity!, point: name! },
  } };
}
