import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanCustody,
  AutoMovieMotionHumanInstrumentStroke,
} from "../../authoring";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";
import { PERCUSSION_STROKE_HEIGHT } from "./PERCUSSION_STROKE_HEIGHT";

/** Compose the full stick stroke with the entering grip still held. */
export function prepareHumanPercussionStroke(
  context: IAutoMovieMotionHumanActionContext,
  hand: AutoMovieHumanSide,
  stick: string,
  prop: string,
  site: "edge" | "head",
  axis: "cymbal" | "drum",
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const stroke: ReturnType<typeof AutoMovieMotionHumanInstrumentStroke.stickStroke> = AutoMovieMotionHumanInstrumentStroke.stickStroke(context, {
    hand,
    stick,
    prop,
    site,
    axis,
    height: PERCUSSION_STROKE_HEIGHT,
  });
  const plan: (typeof stroke)["value"] = stroke.value;
  if (plan === null) return noHumanMotionValue(stroke);
  const phases: AutoMovieMotionHumanInstrumentStroke.IStickStrokePlan["phases"] = plan.phases;
  const custody: ReturnType<typeof AutoMovieMotionHumanCustody.prepareCarry> = AutoMovieMotionHumanCustody.prepareCarry(context, {
    phases,
    prop: stick,
    sides: [hand],
    start: "start",
    end: "end",
  });
  const arm: IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> = stroke.success
    ? { ...stroke, value: stroke.value.arm }
    : { ...stroke, value: null };
  return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: arm.success ? [arm, custody] : [custody, arm],
    decisive: "contact1",
  });
}
