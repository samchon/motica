import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { AutoMovieEngineRigidTransform } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import { prepareLiveHumanFrame } from "../reference-frames/prepareLiveHumanFrame";
import { readHeldFrameTarget } from "../reference-frames/readHeldFrameTarget";
import type { IPreparedSupportingGrip } from "./IPreparedSupportingGrip";

/**
 * Read a rigid support site from the holding hand, including its fitted motion.
 * With no fitted carrying hand, the ordinary placed prop reader still owns it.
 */
export function prepareSupportingGrip(
  context: IAutoMovieMotionHumanActionContext,
  hand: AutoMovieHumanSide,
  reader: IAutoMovieMotionHumanPropReader,
  site: IAutoMovieAffordance,
): IAutoMovieResult<IPreparedSupportingGrip | undefined, IAutoMovieMotionError, null> {
  const lead: AutoMovieHumanSide = hand === "left" ? "right" : "left";
  const { prop }: IAutoMovieMotionHumanPropReader = reader;
  if (
    context.entry.holds[lead] !== prop.subject ||
    (context.beneath?.length ?? 0) === 0 ||
    prop.hasArticulations === true ||
    prop.articulate !== undefined ||
    prop.articulateSite !== undefined ||
    prop.point !== undefined ||
    prop.poseAt !== undefined
  )
    return { success: true, value: undefined };

  const held: ReturnType<typeof readHeldFrameTarget> = readHeldFrameTarget(context, prop.subject, lead);
  if (!held.success) return held;
  const local: IAutoMovieRigidTransform = {
    position: site.frame.translation,
    rotation: site.frame.rotation,
  };
  const before: ReturnType<typeof prepareHumanBeneathObservation> = prepareHumanBeneathObservation(context);
  const frameAt: ReturnType<typeof prepareLiveHumanFrame> = prepareLiveHumanFrame(context, held.value);
  const value: IPreparedSupportingGrip = {
    target: { type: "offset", of: held.value, transform: local },
    fit: (time: number): ReturnType<IPreparedSupportingGrip["fit"]> => {
      const posed: ReturnType<typeof before> = before(time);
      if (!posed.success) return posed;
      const posture: IAutoMovieMotionHumanPosture = posed.value;
      const observed: ReturnType<typeof frameAt.at> = frameAt.at((): IAutoMovieMotionHumanPosture => posture, time);
      if (!observed.success) return withContactWarnings(observed, posed);
      const frame: IAutoMovieRigidTransform = observed.value;
      return withContactWarnings({
        ...observed,
        value: {
          posture,
          frame,
          site: AutoMovieEngineRigidTransform.prepareCompose(frame)(local),
          reader: { prop, frame: (): IAutoMovieRigidTransform => frame },
        },
      }, posed);
    },
  };
  return { ...held, value };
}
