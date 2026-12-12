import type {
  IAutoMovieErrorAlternatives,
  IAutoMovieMotionError,
  IAutoMovieScheduleError,
} from "@automovie/interface";

import { PREFIX as HUMAN_HIT_TRACK_PREFIX } from "../human-hit-resolution/human-hit-track/PREFIX";
import {
  UNPLAYED_HUMAN_ACTION_EVENT_FIX,
} from "../performance-cues/UNPLAYED_HUMAN_ACTION_EVENT_FIX";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import type { IHumanMotionAbortPlace } from "../human-refusal-diagnostics/IHumanMotionAbortPlace";
import { createHumanMotionAbort } from "../human-refusal-diagnostics/humanMotionAbort";

/** Translate authored placement findings with their occurrence context. */
export function createHumanScheduleRefusal(
  error: IAutoMovieScheduleError,
  instance: (subject: string, capability: string) => number,
  abandoned?: (of: string, event: string) => string | undefined,
): IAutoMovieMotionError | undefined {
  const where: Partial<IHumanMotionAbortPlace> =
    error.subject === undefined || error.capability === undefined
      ? {}
      : {
          performer: error.subject,
          act: error.capability,
          instance: instance(error.subject, error.capability),
        };
  const alternatives: IAutoMovieErrorAlternatives = {
    kind: "alternatives",
    values: error.alternatives,
  };
  switch (error.kind) {
    case "anchor":
      return toHumanMotionError({
        ...where,
        kind: "participant",
        axis: "of",
        value: error.value,
        feasible: alternatives,
        reason: `nothing is anchored ${error.value} earlier in the composition, and no cue track has that name`,
        fix: `give the action this one waits for the anchor ${error.value} and compose it earlier, or name one of the anchors and cue tracks listed`,
      });
    case "event":
      // An empty hit track names no instant at all: no strike placed
      // before this action reaches the struck body.
      if (
        error.of?.startsWith(HUMAN_HIT_TRACK_PREFIX) === true &&
        error.alternatives.length === 0
      )
        return toHumanMotionError({
          ...where,
          kind: "participant",
          axis: "hit",
          value: error.of,
          feasible: null,
          reason: `no strike placed before this action reaches ${error.of.slice(HUMAN_HIT_TRACK_PREFIX.length)}, so ${error.of} has no instant yet`,
          fix: "compose the strikers' chains first and this reaction in a chain of its own after them, or aim a strike that reaches the struck body",
        });
      {
        // The resolver lists only played events, so a planned event a cut
        // left out reads as missing there. Name it as abandoned instead.
        const lost: string | undefined =
          error.of === undefined || typeof error.value !== "string"
            ? undefined
            : abandoned?.(error.of, error.value);
        return toHumanMotionError({
          ...where,
          kind: "parameter",
          axis: "event",
          value: error.value,
          feasible: alternatives,
          reason:
            lost ??
            (error.value === ""
              ? `${error.of} is a cue track, so an instant of it must be named`
              : `${error.of ?? error.capability ?? "the action"} has no instant named ${error.value}`),
          fix:
            lost === undefined
              ? "name one of the instants listed"
              : UNPLAYED_HUMAN_ACTION_EVENT_FIX,
        });
      }
    case "index":
      return toHumanMotionError({
        ...where,
        kind: "parameter",
        axis: "index",
        value: error.value,
        feasible: {
          kind: "range",
          minimum: 0,
          maximum: error.alternatives.length - 1,
          unit: "",
          whole: true,
        },
        reason: `${error.of} has ${error.alternatives.length} instants of that name, counted from 0`,
        fix: "name an occurrence the anchor or track has",
      });
    case "duplicate":
      return toHumanMotionError({
        ...where,
        kind: "parameter",
        axis: "anchor",
        value: error.value,
        reason: `the anchor ${error.value} is already taken by an earlier action or a cue track (in use: ${error.alternatives.join(", ")})`,
        fix: "give every anchored action an id of its own, different from every cue track's name",
      });
    case "share": {
      const ratio: number = Number(error.value);
      // Only an ordered share outside the action can be corrected by moving
      // the cut. Otherwise the rejected timing has no representable order.
      if (!(ratio < 0 || ratio > 1))
        throw createHumanMotionAbort({
          ...where,
          structural: true,
          kind: "cut",
          axis: "until",
          value: error.value,
          reason: "the cut cannot be ordered on the action clock",
          fix: "provide an ordered share of the action duration",
        });
      return toHumanMotionError({
        ...where,
        kind: "cut",
        axis: "until",
        value: error.value,
        feasible: { kind: "range", minimum: 0, maximum: 1, unit: "" },
        reason: `the cut falls at share ${ratio.toFixed(3)} of the action${
          error.of === undefined ? "" : `, where ${error.of} has its instant`
        }, outside the action's own span`,
        fix: "cut on an instant that falls while the action runs, or give a share from 0 to 1",
      });
    }
    case "timing":
    case "law":
      return undefined;
  }
}
