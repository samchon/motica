import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanTarget,
  IAutoMovieMotionTarget,
  IAutoMovieResult,
} from "@automovie/interface";

import { isHumanTargetTrunk } from "../trunk-pose/isHumanTargetTrunk";
import { prepareHumanTrunkRegion } from "../trunk-pose/prepareHumanTrunkRegion";
import { prepareHumanTargetFallback } from "./prepareHumanTargetFallback";
import { locateHumanFrameFailure } from "./locateHumanFrameFailure";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * A target resolved to a place.
 *
 * @param context The action's body and aim.
 * @param target The target; absent for an action without one.
 * @param place The action's default place.
 * @returns The place at film seconds, on the performer's posture then: a
 *   default place is ahead of it and a self region is read on it.
 */
export function prepareResolveHumanTarget(
  context: Pick<IAutoMovieMotionHumanActionContext, "prepareAim" | "body"> &
    Partial<Pick<IAutoMovieMotionHumanActionContext, "subject" | "handover">>,
  target: IAutoMovieMotionTarget | undefined,
  place: IAutoMovieMotionHumanTarget.IDefault,
): (
  t: number,
  posture: IAutoMovieMotionHumanPosture,
) => IAutoMovieResult<IAutoMovieMotionHumanTarget.IPlace, IAutoMovieMotionError, null> {
  const { body } = context;
  const performer: string = context.subject ?? "";
  if (
    target === undefined ||
    (target.kind === "none" &&
      target.line === undefined &&
      target.range === undefined)
  ) {
    const fallback: ReturnType<typeof prepareHumanTargetFallback> =
      prepareHumanTargetFallback(body, place);
    return (
      _t: number,
      posture: IAutoMovieMotionHumanPosture,
    ): IAutoMovieResult<IAutoMovieMotionHumanTarget.IPlace, IAutoMovieMotionError, null> =>
      ({ success: true, value: fallback(posture) });
  }
  if (target.kind === "self") {
    const region: typeof target.region = target.region;
    const bone: AutoMovieHumanoidBone = body.surfaces.regions[region].bone;
    if (!isHumanTargetTrunk(bone))
      return (film: number): ReturnType<typeof refuseHumanMotion> =>
        refuseHumanMotion({
          kind: "parameter",
          axis: "target",
          value: region,
          performer,
          reason: `The region ${region} rides ${bone}, a limb bone the posture does not place before solving its limbs`,
          fix: "aim at a region of the trunk or the head",
        }, film);
    const surface: ReturnType<typeof prepareHumanTrunkRegion> =
      prepareHumanTrunkRegion({ body, region });
    return (
      _t: number,
      posture: IAutoMovieMotionHumanPosture,
    ): IAutoMovieResult<IAutoMovieMotionHumanTarget.IPlace, IAutoMovieMotionError, null> => ({
      success: true,
      value: { ...surface(posture), solid: true },
    });
  }
  const solid: boolean =
    target.kind === "person" ||
    target.kind === "prop" ||
    (target.kind === "point" && target.normal !== undefined);
  const aim: ReturnType<typeof readHumanValidation<ReturnType<typeof context.prepareAim>>> =
    readHumanValidation(undefined, (): ReturnType<typeof context.prepareAim> =>
      context.prepareAim(target),
    );
  return (film: number): IAutoMovieResult<IAutoMovieMotionHumanTarget.IPlace, IAutoMovieMotionError, null> => {
    if (!aim.success) return locateHumanFrameFailure(aim, performer, film);
    const aimed: ReturnType<typeof aim.value> = aim.value(film);
    return aimed.success
      ? { ...aimed, value: { ...aimed.value, solid } }
      : locateHumanFrameFailure(aimed, performer, film);
  };
}
