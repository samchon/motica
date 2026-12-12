import { AutoMovieEngineRigidTransform } from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionEntityReader,
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionFrameTargetSegment,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { HumanFrameBefore } from "./HumanFrameBefore";
import type { HumanPostureAt } from "./HumanPostureAt";
import type { IHumanFrameEntityReader } from "./IHumanFrameEntityReader";
import { prepareHumanFramePosture } from "./prepareHumanFramePosture";
import { prepareHumanPostureLinkFrame } from "./prepareHumanPostureLinkFrame";
import { prepareHumanPostureSiteFrame } from "./prepareHumanPostureSiteFrame";
import { preparePointHumanLink } from "./preparePointHumanLink";
import { readHumanPostureRootFrame } from "./readHumanPostureRootFrame";

/**
 * The acting performer's reader on its posture so far: the `before` reader's,
 * else the carrier's for an overlay, else the entry posture held still.
 */
export function prepareHumanFrameScopeActing(
  context: IAutoMovieMotionHumanActionContext,
  before: HumanFrameBefore | undefined,
): IHumanFrameEntityReader {
  const body: IAutoMovieMotionHumanBody = context.body;
  const offset: number = context.offset;
  const carrier: IAutoMovieMotionHumanActionContext.ICarrier | undefined =
    before === undefined ? context.carrier : undefined;
  const read: ReturnType<typeof prepareHumanFramePosture> = prepareHumanFramePosture(context, before);
  const rests: boolean = before === undefined && carrier === undefined;
  function posture(
    film: number,
    input?: HumanPostureAt,
  ): IAutoMovieMotionHumanPosture {
    return read(film - offset, input);
  }
  return {
    entity: context.subject,
    type: "body",
    body,
    root: (film: number, input?: HumanPostureAt): IAutoMovieRigidTransform =>
      readHumanPostureRootFrame(posture(film, input)),
    link: (link: string): ReturnType<IHumanFrameEntityReader["link"]> => {
      const read: (
        posture: IAutoMovieMotionHumanPosture,
      ) => IAutoMovieRigidTransform = prepareHumanPostureLinkFrame(
        body,
        link as AutoMovieHumanoidBone,
      );
      return (film: number, input?: HumanPostureAt): IAutoMovieRigidTransform =>
        read(posture(film, input));
    },
    segment: (
      link: string,
      share: number,
      face: IAutoMovieMotionFrameTargetSegment["face"],
    ): ReturnType<IHumanFrameEntityReader["segment"]> => {
      const read: (
        posture: IAutoMovieMotionHumanPosture,
      ) => IAutoMovieRigidTransform = prepareHumanPostureLinkFrame(
        body,
        link as AutoMovieHumanoidBone,
      );
      const point: ReturnType<ReturnType<typeof preparePointHumanLink>> = preparePointHumanLink(
        body,
        link as AutoMovieHumanoidBone,
      )(share, face);
      if (!point.success) throw new Error("Invalid prebound actor segment", { cause: point });
      return (film: number, input?: HumanPostureAt): IAutoMovieRigidTransform =>
        AutoMovieEngineRigidTransform.prepareCompose(
          read(posture(film, input)),
        )(point.value);
    },
    site: (site: string): ReturnType<IHumanFrameEntityReader["site"]> => {
      const read: (
        posture: IAutoMovieMotionHumanPosture,
      ) => IAutoMovieRigidTransform = prepareHumanPostureSiteFrame(body, site);
      return (film: number, input?: HumanPostureAt): IAutoMovieRigidTransform =>
        read(posture(film, input));
    },
    rate: (
      target: IAutoMovieMotionEntityReader.ITarget,
    ): ReturnType<IHumanFrameEntityReader["rate"]> =>
      target.type === "root" && carrier !== undefined
        ? (film: number): IAutoMovieMotionFrameSample =>
            carrier.frame(film - offset)
        : (): null => null,
    cycle: (): undefined => undefined,
    instant: (): undefined => undefined,
    claims: (): [] => [],
    restsThrough: (): boolean => rests,
  };
}
