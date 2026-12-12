import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanStep,
} from "@automovie/interface";

import { prepareStepFollowWindow } from "./prepareStepFollowWindow";

/**
 * Place the existing native walk on a second actor's translated stance.
 *
 * Like ozz-animation `744eb9d`, `samples/blend/sample_blend.cc`
 * (`UpdateRuntimeParameters`), the tracks use one gait clock. Here the
 * affine clock placement has scale one, preserving the support events.
 */
export function prepareStepFollow<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanStep.IFollowPartner<Instant>,
): ReturnType<typeof prepareStepFollowWindow> {
  return prepareStepFollowWindow(context, {
    partner: props.partner,
    anchor: props.anchor,
    start: props.phases.time(props.start),
    end: props.phases.time(props.end),
    delay: 0,
    holdEnd: props.phases.end,
    actionEnd: props.phases.end,
  });
}
