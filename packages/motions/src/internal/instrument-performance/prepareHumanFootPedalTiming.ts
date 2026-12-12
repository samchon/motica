import type {
  IAutoMovieMotionEvent,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFoot,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IHumanFootPedalStroke } from "./IHumanFootPedalStroke";
import type { IHumanFootPedalTiming } from "./IHumanFootPedalTiming";
import { refuseHumanFootPedalPress } from "./refuseHumanFootPedalPress";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Resolve each ramp and transfer boundary on the action clock before reading the prop. */
export function prepareHumanFootPedalTiming(
  presses: readonly IAutoMovieMotionHumanFoot.IPedalPress[],
  end: number,
  staging: IAutoMovieMotionHumanFoot.IPedalStaging | undefined,
  context?: Pick<IAutoMovieMotionHumanActionContext, "subject" | "offset">,
): IAutoMovieResult<IHumanFootPedalTiming, IAutoMovieMotionError, null> {
  function film(time: number): number | undefined {
    return context === undefined ? undefined : context.offset + time;
  }
  if (presses.length === 0)
    return refuseHumanMotion({
      performer: context?.subject ?? "",
      kind: "parameter",
      axis: "presses",
      value: 0,
      reason: "the pedal drive has no strokes",
      fix: "give at least one press",
    }, film(0));

  let heldUntil: number = 0;
  const shares: number[] = [];
  for (const [index, press] of presses.entries()) {
    const share: number = press.share ?? 1;
    if (press.start <= heldUntil || press.end < press.start || end <= press.end ||
        share < 0 || 1 < share)
      return refuseHumanFootPedalPress(index, [press.start, press.end, share], film(press.start), context?.subject);
    heldUntil = press.end;
    shares.push(share);
  }

  // A gap has one shared default boundary. An authored key on either side
  // takes its place when only one side specifies a time.
  const boundaries: number[] = presses.slice(1).map((next, index): number => {
    const previous: IAutoMovieMotionHumanFoot.IPedalPress = presses[index]!;
    return previous.released ?? next.attack ?? previous.end + (next.start - previous.end) / 2;
  });
  const events: IAutoMovieMotionEvent[] = [];
  let previous: number = 0;
  const strokes: IHumanFootPedalStroke[] = [];
  for (const [index, press] of presses.entries()) {
    const start: number = press.attack ?? boundaries[index - 1] ?? 0;
    const release: number = press.released ?? boundaries[index] ?? end;
    if (start < previous || press.start <= start || release <= press.end || end < release)
      return refuseHumanFootPedalPress(index, [start, press.start, press.end, release], film(start), context?.subject);
    previous = release;
    if (press.attack !== undefined) events.push({ name: `attack${index + 1}`, time: start });
    events.push(
      { name: `down${index + 1}`, time: press.start },
      { name: `up${index + 1}`, time: press.end },
    );
    if (press.released !== undefined) events.push({ name: `released${index + 1}`, time: release });
    strokes.push({ start, peak: press.start, release: press.end, end: release, share: shares[index]! });
  }
  const contactStart: number = staging === undefined ? 0 : strokes[0]!.start;
  const contactEnd: number = staging === undefined ? end : strokes.at(-1)!.end;
  if (staging !== undefined) {
    if (staging.start < 0 || contactStart <= staging.start ||
        staging.end <= contactEnd || end < staging.end || staging.clearance <= 0)
      return refuseHumanMotion({
        performer: context?.subject ?? "",
        kind: "parameter",
        axis: "staging",
        value: [staging.start, contactStart, contactEnd, staging.end, staging.clearance],
        reason: "the pedal needs time and clearance to leave and return to the entry plant",
        fix: "give an explicit first attack and last released key strictly inside the transfer boundaries, with positive clearance",
      }, film(staging.start));
    events.unshift({ name: "pedalApproach", time: staging.start });
    events.push({ name: "pedalReturn", time: staging.end });
  }
  return { success: true, value: { strokes, contactStart, contactEnd, events } };
}
