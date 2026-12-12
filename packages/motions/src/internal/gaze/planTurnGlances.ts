import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanConversation,
  IAutoMovieMotionHumanGaze,
  IAutoMovieMotionHumanLook,
  IAutoMovieMotionTarget,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IHumanMotionAbortProps } from "../human-refusal-diagnostics/IHumanMotionAbortProps";
import { createHumanRangeRefusal } from "../human-refusal-diagnostics/createHumanRangeRefusal";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { GLANCE_LISTENING } from "./GLANCE_LISTENING";
import { GLANCE_SPEAKING } from "./GLANCE_SPEAKING";
import type { IGlanceDraws } from "./IGlanceDraws";
import type { IGlanceMeans } from "./IGlanceMeans";
import type { IGlancesPlanned } from "./IGlancesPlanned";
import { drawAversion } from "./drawAversion";
import { glanceAway } from "./glanceAway";

/**
 * One turn's glances on the partner's face and away, until the turn ends, after
 * the draws already taken from the participant's stream.
 */
export function planTurnGlances(
  props: IAutoMovieMotionHumanLook.IGlances,
  turn: IAutoMovieMotionHumanConversation.ITurn,
  draws: IGlanceDraws,
  before: number,
  startFloor: number,
): IAutoMovieResult<IGlancesPlanned, IAutoMovieMotionError, null> {
  function decline(finding: IHumanMotionAbortProps): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
    return refuseHumanMotion({ ...finding, performer: props.subject });
  }
  // A span must end: its glances are drawn until its end.
  if (!(turn.end > turn.start && turn.end < Infinity))
    return createHumanRangeRefusal("turns.end", turn.end, {
      kind: "range", minimum: turn.start === -Infinity ? null : turn.start, maximum: null, unit: "s", open: "both",
    }, decline);
  if (!(turn.start >= startFloor))
    return createHumanRangeRefusal("turns.start", turn.start, {
      kind: "range", minimum: startFloor, maximum: null, unit: "s",
    }, decline);
  const speaking: boolean = turn.speaker === props.subject;
  const mean: IGlanceMeans = speaking ? GLANCE_SPEAKING : GLANCE_LISTENING;
  const face: IAutoMovieMotionTarget = {
    kind: "person",
    subject: props.partner(turn),
    region: "face",
  };
  const layers: IAutoMovieMotionHumanGaze.ILayer[] = [];
  const end: number = turn.end;
  let start: number = turn.start;
  let drawn: number = before;
  for (let index: number = 0; start < end; ++index) {
    const on: boolean = index % 2 === 0;
    // A look away draws its direction where it has several, then its side; a
    // glance draws its length last.
    const sideAt: number = drawn + (!on && speaking ? draws.taken : 0);
    const durationAt: number = sideAt + (on ? 0 : draws.taken);
    const target: IAutoMovieMotionTarget = on
      ? face
      : glanceAway(
          props.eyes,
          speaking ? drawAversion(draws.direction(index, drawn)) : "diagonal",
          draws.side(index, sideAt) < 0.5 ? 1 : -1,
        );
    const next: number =
      start -
      (on ? mean.on : mean.away) *
        Math.log(Math.max(1e-12, 1 - draws.duration(index, durationAt)));
    drawn = durationAt + draws.taken;

    // If rounding makes a draw shorter than the clock can express, hold the
    // request to the span end to keep its starts strictly ordered.
    const last: boolean = next >= end || next <= start;
    layers.push({
      target,
      start,
      with: "head",
      ...(props.release === true && last ? { end } : {}),
    });
    if (last) break;
    start = next;
  }
  return { success: true, value: { layers, drawn } };
}
