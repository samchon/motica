import { readHumanPerformerBinding } from "../human-performance-reading/readHumanPerformerBinding";
import { locateHumanFrameFailure } from "./locateHumanFrameFailure";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  AutoMovieHumanoidBone,
  IAutoMovieMotionFrameTargetSegment,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFrame,
  IAutoMovieMotionHumanPerformerReader,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_UNDER_FACES } from "./HUMAN_UNDER_FACES";
import { prepareFirstHumanBinding } from "./prepareFirstHumanBinding";
import { prepareHumanFramePosture } from "./prepareHumanFramePosture";
import { prepareHumanPerformerReferenceReader } from "./prepareHumanPerformerReferenceReader";
import { prepareHumanPostureLinkFrame } from "./prepareHumanPostureLinkFrame";
import { preparePointHumanLink } from "./preparePointHumanLink";

/** Read the lowest authored link face, breaking ties in the original order. */
export function prepareHumanReferenceUnderFace(
  context: IAutoMovieMotionHumanActionContext,
  props: Pick<
    IAutoMovieMotionHumanFrame.IUnderProps,
    "link" | "share" | "entity"
  >,
): (t: number) => IAutoMovieResult<NonNullable<IAutoMovieMotionFrameTargetSegment["face"]>, IAutoMovieMotionError, null> {
  type Read = (t: number) => IAutoMovieResult<NonNullable<IAutoMovieMotionFrameTargetSegment["face"]>, IAutoMovieMotionError, null>;
  const bind: () => Read = prepareFirstHumanBinding((): Read => {
    const entity: string = props.entity ?? context.subject;
    const bound: ReturnType<typeof readHumanPerformerBinding> | undefined =
      entity === context.subject ? undefined : readHumanPerformerBinding({ performer: context.performer }, entity);
    if (bound !== undefined && !bound.success)
      return (t: number): ReturnType<Read> =>
        locateHumanFrameFailure(bound, context.subject, context.offset + t);
    const partner: IAutoMovieMotionHumanPerformerReader | undefined = bound?.value;
    const body: IAutoMovieMotionHumanActionContext["body"] =
      partner?.body ?? context.body;
    const link: AutoMovieHumanoidBone = props.link as AutoMovieHumanoidBone;
    const point: ReturnType<typeof preparePointHumanLink> = preparePointHumanLink(body, link);
    const faces: Map<NonNullable<IAutoMovieMotionFrameTargetSegment["face"]>, IAutoMovieVector3> = new Map();
    for (const face of HUMAN_UNDER_FACES) {
      const placed: ReturnType<typeof point> = point(props.share, face);
      if (!placed.success)
        return (t: number): ReturnType<Read> =>
          locateHumanFrameFailure(placed, context.subject, context.offset + t);
      faces.set(face, AutoMovieEngineQuaternion.rotateVector(
        placed.value.rotation,
        { x: 0, y: 1, z: 0 },
      ));
    }
    let frame: (t: number) => IAutoMovieRigidTransform;
    if (partner === undefined) {
      const posture: ReturnType<typeof prepareHumanFramePosture> = prepareHumanFramePosture(context, undefined);
      const at: ReturnType<typeof prepareHumanPostureLinkFrame> = prepareHumanPostureLinkFrame(body, link);
      frame = (t: number): IAutoMovieRigidTransform => at(posture(t));
    } else {
      const at: ReturnType<ReturnType<typeof prepareHumanPerformerReferenceReader>["link"]> = prepareHumanPerformerReferenceReader(entity, partner).link(link);
      frame = (t: number): IAutoMovieRigidTransform => at(context.offset + t);
    }
    return (t: number): ReturnType<Read> => {
      const { rotation }: IAutoMovieRigidTransform = frame(t);
      let lowest: NonNullable<IAutoMovieMotionFrameTargetSegment["face"]> = "front";
      let least: number = Infinity;
      for (const [face, normal] of faces) {
        const y: number = AutoMovieEngineQuaternion.rotateVector(rotation, normal).y;
        if (y < least) {
          least = y;
          lowest = face;
        }
      }
      return { success: true, value: lowest };
    };
  });
  return (t: number): ReturnType<Read> => bind()(t);
}
