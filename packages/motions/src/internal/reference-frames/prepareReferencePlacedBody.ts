import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResolvedBones,
} from "@automovie/interface";

import { prepareHumanPostureBones } from "./prepareHumanPostureBones";
import { prepareReadHumanCarrier } from "./prepareReadHumanCarrier";
import { readHumanPerformerBinding } from "../human-performance-reading/readHumanPerformerBinding";
import type { IReferencePlacedBody } from "./IReferencePlacedBody";

/** Bind the acting posture or named performer's posed body at a delayed second. */
export function prepareReferencePlacedBody(
  context: IAutoMovieMotionHumanActionContext,
  props: {
    entity?: string;
    before?: (t: number) => IAutoMovieMotionHumanPosture;
    delay?: number;
    links?: readonly AutoMovieHumanoidBone[];
  },
): IAutoMovieResult<IReferencePlacedBody, IAutoMovieMotionError, null> {
  const entity: string = props.entity ?? context.subject;
  if (entity === context.subject) {
    const posture: (t: number) => IAutoMovieMotionHumanPosture =
      props.before ?? prepareReadHumanCarrier(context);
    // Only the links a read tests are resolved exactly, as the acting reader
    // resolves them.
    const posed: (
      posture: IAutoMovieMotionHumanPosture,
    ) => IAutoMovieResolvedBones = prepareHumanPostureBones(
      context.body,
      props.links,
    );
    return { success: true, value: {
      body: context.body,
      bones: (t: number): IAutoMovieResolvedBones => posed(posture(t)),
    } };
  }
  const reader: ReturnType<typeof readHumanPerformerBinding> =
    readHumanPerformerBinding({ performer: context.performer }, entity);
  if (!reader.success) return reader;
  const offset: number = context.offset;
  const delay: number = props.delay ?? 0;
  const bones: (t: number) => IAutoMovieResolvedBones = reader.value.prepareBones(props.links);
  return { ...reader, value: {
    body: reader.value.body,
    bones: (t: number): IAutoMovieResolvedBones => bones(offset + t - delay),
  } };
}
