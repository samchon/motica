import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPerformerReader,
} from "@automovie/interface";

import type { HumanFrameDelay } from "./HumanFrameDelay";
import type { IHumanFrameEntityReader } from "./IHumanFrameEntityReader";
import { prepareHumanPerformerReferenceReader } from "./prepareHumanPerformerReferenceReader";
import { prepareHumanPropReferenceReader } from "./prepareHumanPropReferenceReader";
import { readHumanFramePerformer } from "./readHumanFramePerformer";

/** Resolve an unqualified entity as a performer first, then as a prop. */
export function prepareHumanFrameScopeOther(
  context: IAutoMovieMotionHumanActionContext,
  entity: string,
  delay: HumanFrameDelay,
): IHumanFrameEntityReader {
  const performer: IAutoMovieMotionHumanPerformerReader | undefined =
    readHumanFramePerformer(context, entity);
  return performer === undefined
    ? prepareHumanPropReferenceReader(context, entity, context.prop(entity))
    : prepareHumanPerformerReferenceReader(entity, performer, delay);
}
