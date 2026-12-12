import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanEffectorHeld,
  IAutoMovieMotionHumanPosture,
  IAutoMovieRigidTransform,
} from "@automovie/interface";
import { admitHumanEntryHeld } from "../action-entry/requireHumanEntryHeld";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { held } from "../reach-placement/prepare-human-reach-trajectory-arm/held";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import { prepareHumanFrame } from "../reference-frames/prepareHumanFrame";

/** Read the material impact frame on the fitted posture carried underneath. */
export function prepareCustodyImpactFrame(
  context: IAutoMovieMotionHumanActionContext,
  effector: IAutoMovieMotionHumanCustody.StrikeEffector,
  time: number,
  hand?: AutoMovieHumanSide,
): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> {
  const observation: ReturnType<ReturnType<typeof prepareHumanBeneathObservation>> =
    prepareHumanBeneathObservation(context)(time);
  if (!observation.success) return observation;
  const posture: IAutoMovieMotionHumanPosture = observation.value;
  const before: () => IAutoMovieMotionHumanPosture = (): IAutoMovieMotionHumanPosture => posture;
  const side: "Left" | "Right" =
    "side" in effector && effector.side === "right" ? "Right" : "Left";
  if (effector.type === "held") {
    const handOf: ReturnType<typeof admitHumanEntryHeld> = admitHumanEntryHeld(context, {
        prop: effector.prop,
        ...(hand === undefined ? {} : { side: hand }),
        axis: "effector.prop",
    });
    if (!handOf.success) return withContactWarnings(handOf, observation);
    const offset: ReturnType<typeof held> = held(context, handOf.value, effector);
    if (!offset.success) return withContactWarnings(offset, observation, handOf);
    return withContactWarnings(prepareHumanFrame(context, {
      type: "offset",
      of: { type: "link", link: `${handOf.value}Hand` },
      transform: offset.value,
    })(before).at(time), observation, handOf, offset);
  }
  return withContactWarnings(prepareHumanFrame(context, target(effector))(before).at(time), observation);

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
