import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanTiming,
  IAutoMovieMotionHumanTimingSpanSource,
} from "@automovie/interface";

import {
  HUMAN_TIMING_PAUSES,
} from "../../authored-motion-timing/HUMAN_TIMING_PAUSES";
import {
  prepareHumanTimingAimed,
} from "../../authored-motion-timing/prepareHumanTimingAimed";
import {
  humanTimingTransport,
} from "../../partner-contact/humanTimingTransport";
import { admitSpan } from "./human-timing-seconds/admitSpan";
import { admitHumanNumericRange } from "../../human-refusal-diagnostics/admitHumanNumericRange";
import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";

/**
 * The seconds of a span.
 *
 * @param input The span, on any rung.
 * @returns Seconds or findings when a scale lies outside [0.5, 1.5], explicit seconds are
 *   negative, or an explicit source is empty.
 */
export function humanTimingSeconds(input: IAutoMovieMotionHumanTiming.Span): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  const span: IAutoMovieMotionHumanTimingSpanSource = admitSpan(input);
  switch (span.type) {
    case "pause":
      return { success: true, value: HUMAN_TIMING_PAUSES[span.pause] };
    case "travel":
      return { success: true, value: span.width === undefined
        ? humanTimingTransport(span.distance)
        : prepareHumanTimingAimed(span.width)(span.distance) };
    case "scaledPause": {
      const scale: ReturnType<typeof admitHumanNumericRange> =
        admitHumanNumericRange("pause.scale", span.scale, {
          kind: "range", minimum: 0.5, maximum: 1.5, unit: "",
        });
      return scale.success
        ? { ...scale, value: HUMAN_TIMING_PAUSES[span.pause] * scale.value }
        : scale;
    }
    case "seconds": {
      const seconds: ReturnType<typeof admitHumanNumericRange> =
        admitHumanNumericRange("seconds", span.seconds, {
          kind: "range", minimum: 0, maximum: null, unit: "s",
        });
      if (span.source.trim() !== "") return seconds;
      const source: IAutoMovieMotionError = toHumanMotionError({
        kind: "parameter",
        axis: "seconds.source",
        value: span.source,
        reason: "explicit seconds state their source",
        fix: "cite the study or measurement the seconds come from",
      });
      return {
        ...seconds, success: false, value: null,
        errors: seconds.success ? [source] : [source, ...seconds.errors],
      };
    }
  }
}
