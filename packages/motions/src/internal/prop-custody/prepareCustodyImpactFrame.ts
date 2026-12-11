import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanEffectorHeld,
  IAutoMovieRigidTransform,
} from "@automovie/interface";
import { admitHumanEntryHeld } from "../action-entry/requireHumanEntryHeld";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { held } from "../reach-placement/prepare-human-reach-trajectory-arm/held";
import { prepareHumanBeneath } from "../reference-frames/prepareHumanBeneath";
import { prepareHumanFrame } from "../reference-frames/prepareHumanFrame";

/** Read the material impact frame on the fitted posture carried underneath. */
export function prepareCustodyImpactFrame(
  context: IAutoMovieMotionHumanActionContext,
  effector: IAutoMovieMotionHumanCustody.StrikeEffector,
  time: number,
  hand?: AutoMovieHumanSide,
): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> {
  const before: ReturnType<typeof prepareHumanBeneath> = prepareHumanBeneath(context);
  const side: "Left" | "Right" =
    "side" in effector && effector.side === "right" ? "Right" : "Left";
  if (effector.type === "held") {
    const handOf: ReturnType<typeof admitHumanEntryHeld> = admitHumanEntryHeld(context, {
        prop: effector.prop,
        ...(hand === undefined ? {} : { side: hand }),
        axis: "effector.prop",
    });
    if (!handOf.success) return handOf;
    const offset: ReturnType<typeof held> = held(context, handOf.value, effector);
    if (!offset.success) return withContactWarnings(offset, handOf);
    return withContactWarnings(prepareHumanFrame(context, {
      type: "offset",
      of: { type: "link", link: `${handOf.value}Hand` },
      transform: offset.value,
    })(before).at(time), handOf, offset);
  }
  return prepareHumanFrame(context, target(effector))(before).at(time);

  function target(effector: Exclude<IAutoMovieMotionHumanCustody.StrikeEffector, IAutoMovieMotionHumanEffectorHeld>): IAutoMovieMotionFrameTarget {
    switch (effector.type) {
      case "segment":
        return effector;
      case "hand":
        return { type: "site", site: `${effector.surface ?? "palm"}${side}` };
      case "foot":
        return { type: "site", site: `${effector.point ?? "sole"}${side}` };
      case "elbow":
      case "forearm":
      case "knee":
      case "shin":
        return { type: "site", site: `${effector.type}${side}` };
      case "pelvis":
        return { type: "site", site: effector.point === "leftHip"
          ? "hipLeft" : effector.point === "rightHip" ? "hipRight" : "seat" };
      case "head":
        return { type: "site", site: effector.point === "back"
          ? "headBack" : (effector.point ?? "forehead") };
      case "back":
        return { type: "site", site: "upperBack" };
      case "chest":
        return { type: "site", site: "sternum" };
      case "worn":
        return { type: "worn", prop: effector.prop, site: effector.site };
    }
  }
}
