import { readHumanPerformerBinding } from "../human-performance-reading/readHumanPerformerBinding";
import { locateHumanFrameFailure } from "./locateHumanFrameFailure";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPerformerReader,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_LAP_LEGS } from "./HUMAN_LAP_LEGS";
import type { HumanFrameBefore } from "./HumanFrameBefore";
import type { HumanFrameAtResult } from "./HumanFrameAtResult";
import type { HumanFrameDelay } from "./HumanFrameDelay";
import type { HumanPostureAt } from "./HumanPostureAt";
import { humanFrameTurn } from "./humanFrameTurn";
import { humanLapMidpoint } from "./humanLapMidpoint";
import { humanLapSitePoint } from "./humanLapSitePoint";
import { prepareHumanFramePosture } from "./prepareHumanFramePosture";
import { prepareHumanPostureBones } from "./prepareHumanPostureBones";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Read the midpoint of the displayed thigh fronts in their horizontal heading. */
export function prepareHumanLapFrame(
  context: IAutoMovieMotionHumanActionContext,
  entity: string | undefined,
  props: { before: HumanFrameBefore | undefined; delay: HumanFrameDelay },
): HumanFrameAtResult {
  const subject: string = entity ?? context.subject;
  const bound: ReturnType<typeof readHumanPerformerBinding> | undefined =
    subject === context.subject ? undefined : readHumanPerformerBinding({ performer: context.performer }, subject);
  if (bound !== undefined && !bound.success)
    return (film: number): ReturnType<HumanFrameAtResult> =>
      locateHumanFrameFailure(bound, context.subject, film);
  const partner: IAutoMovieMotionHumanPerformerReader | undefined = bound?.value;
  const body: IAutoMovieMotionHumanActionContext["body"] = partner?.body ?? context.body;
  const left: IAutoMovieHumanoidSurfaces.IFrame = body.surfaces.regions.thighFrontLeft;
  const right: IAutoMovieHumanoidSurfaces.IFrame = body.surfaces.regions.thighFrontRight;
  const requested: readonly AutoMovieHumanoidBone[] = [
    ...HUMAN_LAP_LEGS,
    left.bone,
    right.bone,
  ];

  const offset: number = context.offset;
  const delay: HumanFrameDelay = props.delay;
  let bonesAt: (film: number, input?: HumanPostureAt) => IAutoMovieResolvedBones;
  if (partner === undefined) {
    const read = prepareHumanFramePosture(context, props.before);
    const posed = prepareHumanPostureBones(body, requested);
    bonesAt = (film, input) => posed(read(film - offset, input));
  } else {
    const bones = partner.prepareBones(requested);
    bonesAt = (film) => bones(film - (typeof delay === "number" ? delay : delay(film)));
  }
  // sitOnLap.ts at eb9a001caed3a263b994c92a27c0cd49d8ac988f reads the same
  // thigh sites and the heading from the mean hip to the mean knee.
  return (film: number, input?: HumanPostureAt): ReturnType<HumanFrameAtResult> => {
    const bones: IAutoMovieResolvedBones = bonesAt(film, input);
    const hips: IAutoMovieVector3 = humanLapMidpoint(
      bones[AutoMovieEngineBoneIndex.leftUpperLeg]!.worldPosition,
      bones[AutoMovieEngineBoneIndex.rightUpperLeg]!.worldPosition,
    );
    const knees: IAutoMovieVector3 = humanLapMidpoint(
      bones[AutoMovieEngineBoneIndex.leftLowerLeg]!.worldPosition,
      bones[AutoMovieEngineBoneIndex.rightLowerLeg]!.worldPosition,
    );
    const dx: number = knees.x - hips.x;
    const dz: number = knees.z - hips.z;
    if (dx === 0 && dz === 0)
      return refuseHumanMotion({
        kind: "base",
        axis: "target.entity",
        value: subject,
        performer: context.subject,
        reason: "the thighs have no horizontal heading",
        fix: "seat the performer with their knees ahead of their hips",
      }, film);
    return {
      success: true,
      value: {
        position: humanLapMidpoint(
          humanLapSitePoint(
            left.point,
            bones[AutoMovieEngineBoneIndex[left.bone]]!,
          ),
          humanLapSitePoint(
            right.point,
            bones[AutoMovieEngineBoneIndex[right.bone]]!,
          ),
        ),
        rotation: humanFrameTurn((Math.atan2(dx, dz) * 180) / Math.PI),
      },
    };
  };
}
