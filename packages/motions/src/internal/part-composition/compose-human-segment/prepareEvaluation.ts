import type { AutoMovieEngineKeyframeSearch } from "@automovie/engine";
import type {
  AutoMovieMotionHumanChannel,
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanComposed,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedInput,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieMotionHumanResolveHumanPosture,
} from "@automovie/interface";

import { AutoMovieMotionHumanEvaluator } from "../../../perform/AutoMovieMotionHumanEvaluator";
import { readsOwnFrame } from "../../human-performance-reading/readsOwnFrame";
import { prepareExternalHumanFrame } from "../../reference-frames/prepareExternalHumanFrame";
import { prepareLiveHumanFrame } from "../../reference-frames/prepareLiveHumanFrame";
import type { Evaluate } from "./Evaluate";
import type { IEvaluationSource } from "./IEvaluationSource";
import type { IInput } from "./IInput";
import { NO_FRAMES } from "./NO_FRAMES";
import { continued } from "./continued";
import { live } from "./live";
import { poseInput } from "./poseInput";

/**
 * The evaluation of an action's motion with overlays written over it. A live
 * frame of the body itself is read on what the tracks that read no such frame
 * make of it, so it forms no cycle.
 *
 * These tracks use only the transform at their requested second. Sampling a
 * frame's rates reads neighboring seconds across a custody change: a hand
 * reaching a driven prop near its stop would also read the later frame that
 * depends on that very hand.
 */
export function prepareEvaluation(
  { subject, context, still }: IEvaluationSource,
  body: IAutoMovieMotionHumanBody,
  motion: IAutoMovieMotionHumanPrepared,
  beneath: IAutoMovieMotionHumanPosture | undefined,
): Evaluate {
  const inputs: readonly IInput[] = motion.inputs.map(
    (input: IAutoMovieMotionHumanPreparedInput, i: number): IInput => {
      const { target, delay }: IAutoMovieMotionHumanPreparedInput = input;
      const own: boolean = readsOwnFrame(target, subject);
      const spans: AutoMovieEngineKeyframeSearch.IInterval[] = [];
      for (const track of motion.tracks)
        if (track.type !== "prop" && track.source === i)
          spans.push({ start: track.start, end: track.end });
      if (!own) {
        const frame: ReturnType<typeof prepareExternalHumanFrame> =
          prepareExternalHumanFrame(context, target, delay);
        return {
          own,
          spans,
          sample: (t: number): IAutoMovieMotionFrameSample =>
            poseInput(frame.pose(t)),
        };
      }
      const frame: ReturnType<typeof prepareLiveHumanFrame> =
        prepareLiveHumanFrame(context, target, delay);
      return {
        own,
        spans,
        sample: (t: number, before?: (time: number) => IAutoMovieMotionHumanPosture): IAutoMovieMotionFrameSample =>
          poseInput(frame.pose(before!, t)),
      };
    },
  );
  const whole: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareSample> =
    AutoMovieMotionHumanEvaluator.prepareSample(body, motion, still);
  const hasSelf: boolean = inputs.some(
    ({ own, spans }): boolean => own && spans.length !== 0,
  );
  const free: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareSample> =
    hasSelf
      ? AutoMovieMotionHumanEvaluator.prepareSample(
          body,
          {
            ...motion,
            tracks: motion.tracks.filter(
              (track: IAutoMovieMotionHumanPreparedTrack): boolean =>
                track.source === undefined || !inputs[track.source]!.own,
            ),
          },
          still,
        )
      : whole;
  const { offset: start } = context;
  return (
    t: number,
    channels: readonly AutoMovieMotionHumanChannel[] | undefined,
    near: IAutoMovieMotionHumanComposed.INear | undefined,
  ): ReturnType<Evaluate> => {
    const actionTime: number = t - start;
    const frames: (IAutoMovieMotionFrameSample | undefined)[] =
      inputs.length === 0
        ? NO_FRAMES
        : inputs.map((input: IInput): IAutoMovieMotionFrameSample | undefined =>
            input.own || !live(input, t) ? undefined : input.sample(actionTime),
          );
    function before(local: number): IAutoMovieMotionHumanPosture {
      return free(start + local, frames, undefined, beneath).posture;
    }
    // The preceding evaluator has no tracks that read these slots.
    if (hasSelf)
      for (let i: number = 0; i < inputs.length; ++i) {
        const input: IInput = inputs[i]!;
        if (input.own && live(input, t))
          frames[i] = input.sample(actionTime, before);
      }
    return whole(
      t,
      frames,
      channels,
      beneath,
      near?.fits.leaf.map(
        (
          seeds: IAutoMovieMotionHumanComposed.Seeds | undefined,
        ): IAutoMovieMotionHumanResolveHumanPosture.INear =>
          continued(seeds, near.tolerance),
      ),
    );
  };
}
