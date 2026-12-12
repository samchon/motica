import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGesture,
} from "@automovie/interface";

import { gesturePrepareStroke } from "../internal/gesture/gesturePrepareStroke";

/** Commands for timing and fitting communicative strokes. */
export namespace AutoMovieMotionHumanGesture {
  /**
   * Measure a gesture's transport and stroke before binding its motion clock.
   *
   * The first stage admits the gesture's inputs and prepares the hand paths
   * it measures. Binding fits the selected stroke once over that clock. When
   * the body rides a carrier, or the stroke is bound over parts prepared
   * beneath it (a stepping base built from the stroke's spans, passed to
   * `bind` or through `AutoMovieMotionHumanAuthoring.over`), the stroke takes
   * the body from them and writes only the claimed channels.
   *
   * @param context The entered body, supports, target readers and variation.
   * @param props The kind of gesture, its effort, repetitions and optional hold.
   * @returns The natural clock and the command that binds it or a chosen clock.
   */
  export function prepareStroke(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanGesture.IParams,
  ): ReturnType<typeof gesturePrepareStroke> {
    return gesturePrepareStroke(context, props);
  }
}
