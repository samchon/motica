import type {
  IAutoMovieIntent,
  IAutoMovieMotionHumanResponse,
  IAutoMovieMotionHumanSegment,
  IAutoMovieScheduleAlignment,
  IAutoMovieScheduleCue,
} from "@automovie/interface";

import {
  readHumanPerformancePerson,
} from "../human-performance-reading/readHumanPerformancePerson";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import { latency as humanResponseLatency } from "../seeded-variation/human-response/latency";
import { stream as humanSkillStream } from "../striking-timing/human-skill/stream";
import type { IHumanMotionAbortPlace } from "../human-refusal-diagnostics/IHumanMotionAbortPlace";

/**
 * Draw latency on the action occurrence's seeded stream. A same-occurrence
 * preparatory cue warns the performer, and unspecified latency is zero.
 */
export function readHumanScheduleLatency(
  self: IHumanPerformanceState,
  intent: IAutoMovieIntent,
  context: IAutoMovieScheduleAlignment,
  where: IHumanMotionAbortPlace,
): number {
  const raw: unknown = intent.parameters?.latency;
  const kind: IAutoMovieMotionHumanResponse.Latency | undefined =
    raw === "reaction"
      ? "reaction"
      : typeof raw === "object" &&
          raw !== null &&
          "mean" in raw &&
          "spread" in raw
        ? { mean: Number(raw.mean), spread: Number(raw.spread) }
        : undefined;
  if (kind === undefined) return 0;
  const person: IAutoMovieMotionHumanSegment.IPerson =
    readHumanPerformancePerson(self, intent.subject);
  const event: string | undefined = context.anchor.event;
  const index: number = context.anchor.index ?? 0;
  const warned: boolean =
    event !== undefined &&
    context.anchor.instants.filter(
      (cue: IAutoMovieScheduleCue): boolean => cue.name === `${event}Caution`,
    ).length > index;
  return humanResponseLatency(
    person.skill,
    humanSkillStream(
      person.skill,
      intent.subject,
      intent.anchor ?? intent.capability,
      where.instance,
      "latency",
    ),
    kind,
    warned,
    person.performer.attributes,
  );
}
