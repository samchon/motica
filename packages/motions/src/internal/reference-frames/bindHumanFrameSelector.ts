import { AutoMovieEngineBoneIndex, AutoMovieEngineRigidTransform } from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionFrameTargetLink,
  IAutoMovieMotionFrameTargetSegment,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import type { HumanFrameAtResult } from "./HumanFrameAtResult";
import type { HumanPostureAt } from "./HumanPostureAt";
import type { IHumanFrameEntityReader } from "./IHumanFrameEntityReader";
import { findHumanBodySurfaceFrame } from "./findHumanBodySurfaceFrame";
import { locateHumanFrameFailure } from "./locateHumanFrameFailure";
import { prepareHumanBoneSurfaceFrame } from "./prepareHumanBoneSurfaceFrame";
import { preparePointHumanLink } from "./preparePointHumanLink";

/** Bind a named feature once. Locate a missing feature at each requested film second. */
export function bindHumanFrameSelector(
  actor: string,
  provider: IHumanFrameEntityReader,
  target: IAutoMovieMotionFrameTargetSite | IAutoMovieMotionFrameTargetLink | IAutoMovieMotionFrameTargetSegment,
): HumanFrameAtResult {
  function rejected(failure: ReturnType<typeof refuseHumanMotion>): HumanFrameAtResult {
    return (film: number): ReturnType<HumanFrameAtResult> =>
      locateHumanFrameFailure(failure, actor, film);
  }
  if (target.type === "site") {
    if (provider.type === "prop") {
      const checked: ReturnType<NonNullable<typeof provider.prepareSite>> =
        provider.prepareSite(target.site);
      return (film: number): ReturnType<HumanFrameAtResult> => {
        const result: ReturnType<typeof checked> = checked(film);
        return result.success ? result : { ...result, value: null };
      };
    }
    const site: ReturnType<typeof findHumanBodySurfaceFrame> =
      findHumanBodySurfaceFrame(provider.body, target.site);
    if (!site.success) return rejected(site);
    const surface: ReturnType<typeof prepareHumanBoneSurfaceFrame> =
      prepareHumanBoneSurfaceFrame(site.value);
    const posed: ReturnType<typeof provider.link> = provider.link(site.value.bone);
    return (film: number, input?: HumanPostureAt): ReturnType<HumanFrameAtResult> => {
      const bone: IAutoMovieRigidTransform = posed(film, input);
      return { success: true, value: surface({ worldPosition: bone.position, worldRotation: bone.rotation }) };
    };
  }
  const link: AutoMovieHumanoidBone = target.link as AutoMovieHumanoidBone;
  if (provider.type === "prop" || (target.type === "link" &&
      (!Object.hasOwn(AutoMovieEngineBoneIndex, link) ||
      provider.body.bones[AutoMovieEngineBoneIndex[link]] === undefined)))
    return rejected(refuseHumanMotion({
      kind: "parameter",
      axis: "target.link",
      value: link,
      reason: `${provider.entity} has no rig link ${link}`,
      fix: "name an available bone on a performer, or a material site on a prop",
    }));
  const point: ReturnType<ReturnType<typeof preparePointHumanLink>> | undefined =
    target.type === "segment"
      ? preparePointHumanLink(provider.body, link)(target.share, target.face)
      : undefined;
  if (point?.success === false) return rejected(point);
  const read: ReturnType<typeof provider.link> = provider.link(link);
  return (film: number, input?: HumanPostureAt): ReturnType<HumanFrameAtResult> => {
    const bone: IAutoMovieRigidTransform = read(film, input);
    return {
      success: true,
      value: point === undefined ? bone : AutoMovieEngineRigidTransform.prepareCompose(bone)(point.value),
    };
  };
}
