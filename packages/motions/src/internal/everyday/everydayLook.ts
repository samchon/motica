import type {
  IAutoMovieMotionError,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGaze,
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

/**
 * Turn the eyes, head and trunk to a target, at once or, when cued by
 * something seen or heard, after the performer's reaction time: the
 * orienting response of a bystander.
 */
export function everydayLook(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLook.IParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const cue: IAutoMovieMotionHumanLook.IParams["cue"] = context.params.cue;
  const recruit: IAutoMovieMotionHumanGaze.Recruit =
    context.params.recruit ?? "auto";
  const standing: boolean =
    context.carrier === undefined && context.entry.base.kind === "standing";
  const focus: IAutoMovieResult<IAutoMovieMotionFrameTarget, IAutoMovieMotionError, null> =
    AutoMovieMotionHumanFrame.of(context, { target: context.params.target });
  if (!focus.success) return focus;
  const target: IAutoMovieMotionFrameTarget = focus.value;
  const oriented: ReturnType<typeof AutoMovieMotionHumanLook.orienting> =
    AutoMovieMotionHumanLook.orienting(context, {
      target,
      recruit,
      field: 60,
      hold: LOOK_HOLD,
      ...(cue === undefined ? {} : { cue }),
      ...(context.params.duration === undefined
        ? {}
        : { duration: context.params.duration }),
    });
  if (!oriented.success) return withContactWarnings(oriented, focus);
  const { phases, timing }: AutoMovieMotionHumanLook.IOriented = oriented.value;
  const action: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    // A look holds no contact beyond the stand, so it can be cut anywhere.
    interrupts: {
      any: [{ window: { start: 0, end: 1 }, kind: "inertialize", entry: 0 }],
      walk: [
        {
          window: { start: 0, end: 1 },
          kind: "inertialize",
          entry: 0,
          blend: AutoMovieMotionHumanCut.blend("deliberate"),
        },
      ],
      run: [
        {
          window: { start: 0, end: 1 },
          kind: "inertialize",
          entry: 0,
          blend: AutoMovieMotionHumanCut.blend("deliberate"),
        },
      ],
    },
    // Over a carrier a look claims the head, and the trunk when the shift
    // recruits it.
    overlay: true,
    phases,
    base:
      standing
        ? AutoMovieMotionHumanBase.stand(context, { phases })
        : AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      AutoMovieMotionHumanLook.at(context, {
        phases,
        target,
        recruit,
        track: "live",
        start: "turn",
        end: "end",
        fall: 0,
        // A cued shift leads with the eyes; a willed one starts every part
        // together.
        ...(cue === undefined ? {} : { cue }),
        // A trunk turned on the look's own stand lets the hanging arms out
        // as a swinging arm is.
        ...(standing
          ? { hanging: ["left", "right"] as const }
          : {}),
      }),
      timing,
    ],
  });
  return withContactWarnings(action, focus, oriented);
}
