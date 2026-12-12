import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanIntercept,
  IAutoMovieResult,
} from "@automovie/interface";

import type { prepareCandidates } from "./prepareCandidates";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import type { ICandidate } from "./ICandidate";
import type { IFlight } from "./IFlight";
import { meeting } from "./meeting";
import { meets } from "./meets";
import { span } from "./span";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

export function pinned(
  t: number,
  flight: IFlight,
  observe: ReturnType<typeof prepareCandidates>,
  defaults: readonly IAutoMovieMotionHumanDefault.IUse[],
  partner: string | undefined,
  offset: number,
): IAutoMovieResult<IAutoMovieMotionHumanIntercept.IIntercept, IAutoMovieMotionError, null> {
  if (t < flight.start || t > flight.end)
    return refuseHumanMotion({
      kind: "reach",
      axis: "at",
      value: t,
      feasible: {
        kind: "range",
        minimum: flight.start,
        maximum: flight.end,
        unit: "s",
      },
      reason: `the prop is not on this flight at ${t.toFixed(3)} s`,
      fix: "pin the meeting to a second while the prop is in flight",
    }, offset + t);
  const sampled: ReturnType<typeof observe> = observe(t);
  if (!sampled.success) return sampled;
  const candidates: readonly ICandidate[] = sampled.value;
  const able: ICandidate[] = candidates.filter(
    (candidate: ICandidate): boolean => meets(candidate.reading, t),
  );
  const chosen: ICandidate | undefined = able.reduce<ICandidate | undefined>(
    (best: ICandidate | undefined, next: ICandidate): ICandidate =>
      best === undefined || next.reading.slack > best.reading.slack
        ? next
        : best,
    undefined,
  );
  if (chosen === undefined) {
    const nearest: ICandidate = candidates.reduce(
      (best: ICandidate, next: ICandidate): ICandidate =>
        next.reading.slack > best.reading.slack ? next : best,
    );
    const short: number = -nearest.reading.slack;
    const anchoredMiss: boolean = short > 0 && partner !== undefined;
    const window: ReturnType<typeof span> = span(flight, observe, t);
    if (!window.success) return withContactWarnings(window, sampled);
    const declined: ReturnType<typeof refuseHumanMotion> = refuseHumanMotion({
      kind: "reach",
      axis: anchoredMiss ? "partner" : "at",
      value: anchoredMiss ? partner : t,
      feasible: window.value,
      reason: anchoredMiss
        ? `at ${t.toFixed(3)} s the prop passes ${short.toFixed(3)} m beyond the arms allowed to receive it`
        : short > 0
          ? `at ${t.toFixed(3)} s the prop passes ${short.toFixed(3)} m beyond the ${nearest.arm.side} hand's reach`
          : `at ${t.toFixed(3)} s a reach to the prop needs ${nearest.reading.needed.toFixed(3)} s from the entry pose`,
      fix: "pin the meeting to a second the reach can make, or stand closer to the prop's path",
    }, offset + t, nearest.point);
    return withContactWarnings(declined, sampled, window);
  }
  return { ...sampled, value: meeting(flight, chosen, defaults) };
}
