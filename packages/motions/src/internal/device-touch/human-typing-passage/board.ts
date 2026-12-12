import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanTypeText,
  IAutoMovieResult,
} from "@automovie/interface";

import { readHumanPropBinding } from "../../human-performance-reading/readHumanPropBinding";

import type { BoardContext } from "./BoardContext";
import { placeBoard as humanTypingPassagePlaceBoard } from "./placeBoard";

/**
 * The keyboard a prop declares, where it stands at the action's start: its
 * `homeRow` contact's place, and the heading that faces it from its `+Z`
 * side, where `AutoMovieArchetypeKeyboard.create` puts the typist.
 * Parameter context: The action's context.
 * Parameter subject: The keyboard's prop subject.
 * Returns the home row's middle and the typist's heading, or a finding when
 * the keyboard has no suitable key field.
 */
export function board(
  context: Pick<IAutoMovieMotionHumanActionContext, BoardContext>,
  subject: string,
): IAutoMovieResult<IAutoMovieMotionHumanTypeText.IBoard, IAutoMovieMotionError, null> {
  const prop: ReturnType<typeof readHumanPropBinding> =
    readHumanPropBinding(context, subject);
  if (!prop.success) return prop;
  const place: ReturnType<typeof humanTypingPassagePlaceBoard> =
    humanTypingPassagePlaceBoard(prop.value, subject, context.offset);
  if (!place.success) return place;
  return { ...place, value: place.value(prop.value.frame(context.offset)) };
}
