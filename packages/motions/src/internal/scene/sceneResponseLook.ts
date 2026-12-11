import type {
  IAutoMovieMotionError,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanLook,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanCut } from "../../authoring/AutoMovieMotionHumanCut";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanLook } from "../../authoring/AutoMovieMotionHumanLook";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { LOOK_HOLD } from "./LOOK_HOLD";

/** Hear the cue, turn the eyes and head, then hold the speaker's face. */
export function sceneResponseLook(
  context: IAutoMovieMotionHumanActionContext<
    Pick<IAutoMovieMotionHumanLook.IParams, "target">
  >,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const focus: IAutoMovieResult<IAutoMovieMotionFrameTarget, IAutoMovieMotionError, null> =
    AutoMovieMotionHumanFrame.of(context, context.params);
  if (!focus.success) return focus;
  const target: IAutoMovieMotionFrameTarget = focus.value;
  const oriented: ReturnType<typeof AutoMovieMotionHumanLook.orienting> = AutoMovieMotionHumanLook.orienting(
    context,
    {
      target,
      cue: "signal",
      recruit: "head",
      hold: LOOK_HOLD,
    },
  );
  if (!oriented.success) return withContactWarnings(oriented, focus);
  const { phases, timing }: AutoMovieMotionHumanLook.IOriented = oriented.value;
  const action: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, {
      phases,
      standing: true,
    }),
    parts: [
      AutoMovieMotionHumanLook.at(context, {
        phases,
        target,
        recruit: "head",
        cue: "signal",
        track: "live",
        start: "turn",
        end: "end",
        fall: 0,
      }),
      timing,
    ],
    interrupts: {
      stand: [{ window: { start: 0, end: 1 }, kind: "inertialize", entry: 0 }],
      walk: [
        {
          window: { start: 0, end: 1 },
          kind: "inertialize",
          entry: 0,
          blend: AutoMovieMotionHumanCut.blend("deliberate"),
        },
      ],
      look: [{ window: { start: 0, end: 1 }, kind: "inertialize", entry: 0 }],
    },
    overlay: true,
  });
  return withContactWarnings(action, focus, oriented);
}
