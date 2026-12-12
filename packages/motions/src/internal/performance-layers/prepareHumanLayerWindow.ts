import type {
  AutoMovieMotionHumanChannel,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanLayer,
  IAutoMovieMotionHumanLayerWholeFilm,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieMotionHumanSegment,
} from "@automovie/interface";

import { findHumanAnchor } from "../action-placement";
import { FADE as HUMAN_SEGMENT_CLOCK_FADE } from "../action-placement/human-segment-clock/FADE";
import { readHumanLayerAction } from "../performance-cues/readHumanLayerAction";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import { stream as humanSkillStream } from "../striking-timing/human-skill/stream";
import { createHumanLayerInstants } from "./createHumanLayerInstants";
import { findHumanLayer } from "./findHumanLayer";
import { prepareHumanRamp } from "./prepareHumanRamp";
import { readHumanPerformanceInstant } from "./readHumanPerformanceInstant";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import type { IHumanMotionAbortProps } from "../human-refusal-diagnostics/IHumanMotionAbortProps";

/**
 * Place a layer and refuse overlap with held channels. A whole-film track
 * reaching the film end remains visible at the terminal sample.
 */
export function prepareHumanLayerWindow(
  self: IHumanPerformanceState,
  person: IAutoMovieMotionHumanSegment.IPerson,
  scheduled:
    | IAutoMovieMotionHumanLayer.IScheduled
    | IAutoMovieMotionHumanLayerWholeFilm,
): IAutoMovieResult<IAutoMovieMotionHumanSegment.ILayered, IAutoMovieMotionError, null> {
  const wholeFilm: boolean = scheduled.type === "wholeFilm";
  const from = readHumanPerformanceInstant(self, scheduled.start ?? 0);
  const to = readHumanPerformanceInstant(self, scheduled.end ?? self.schedule.end);
  const subject: string = person.performer.subject;
  const errors: IAutoMovieMotionError[] = [];
  for (const boundary of [from, to])
    if (!boundary.success)
      for (const finding of boundary.errors)
        errors.push({
          ...finding,
          performer: subject,
          location: { ...finding.location, subject },
        });
  if (!from.success || !to.success) return { success: false, value: null, errors };
  const start: number = from.value;
  const end: number = to.value;
  const layer: IAutoMovieMotionHumanLayer =
    scheduled.type === "factory"
      ? scheduled.factory({ start: start, end: end })
      : typeof scheduled.layer === "function"
        ? scheduled.layer({ start: start, end: end })
        : scheduled.layer;
  function located(
    refusal: IHumanMotionAbortProps,
  ): IAutoMovieMotionError {
    return toHumanMotionError({
      performer: subject,
      ...refusal,
    }, start, person.initial.root);
  }
  if (end <= start)
    return { success: false, value: null, errors: [located({
      kind: "parameter",
      axis: "layers",
      value: layer.name,
      reason: `the layer ${layer.name} would run from ${start.toFixed(2)} s to ${end.toFixed(2)} s`,
      fix: "end the layer after it starts",
    })] };
  const fade: number = Math.min(
    scheduled.fade ?? (wholeFilm ? 0 : HUMAN_SEGMENT_CLOCK_FADE),
    (end - start) / 2,
  );
  for (const segment of person.segments) {
    const D: number = segment.motion.end;
    for (const contact of segment.motion.contacts) {
      const held: AutoMovieMotionHumanChannel[] =
        contact.part === "leftHand" || contact.part === "rightHand"
          ? contact.part === "leftHand"
            ? ["leftHand", "leftArm"]
            : ["rightHand", "rightArm"]
          : contact.part === "leftUpperArm" || contact.part === "leftLowerArm"
            ? ["leftArm"]
            : contact.part === "rightUpperArm" ||
                contact.part === "rightLowerArm"
              ? ["rightArm"]
              : contact.part === "leftFoot"
                ? ["leftLeg"]
                : contact.part === "rightFoot"
                  ? ["rightLeg"]
                  : [];
      const taken: AutoMovieMotionHumanChannel[] = held.filter(
        (c: AutoMovieMotionHumanChannel): boolean =>
          layer.channels?.includes(c) === true,
      );
      const since: number = Math.max(
        start,
        segment.entryTime,
        segment.offset + contact.start * D,
      );
      const until: number = Math.min(
        end,
        segment.end,
        segment.offset + contact.end * D,
      );
      if (taken.length !== 0 && until > since + 1e-9)
        errors.push(located({
          kind: "channel",
          axis: "layers",
          value: layer.name,
          reason: `the layer ${layer.name} writes ${taken.join(", ")}, which ${segment.name} holds by a ${contact.kind} of the ${contact.part} from ${since.toFixed(2)} s to ${until.toFixed(2)} s`,
          fix: "end the layer before that contact or start it after, or use a layer that leaves that limb alone",
        }));
    }
  }
  if (scheduled.anchor !== undefined) {
    if (findHumanAnchor(self, scheduled.anchor) !== undefined)
      errors.push(located({
        kind: "parameter",
        axis: "layers",
        value: scheduled.anchor,
        reason: `the layer anchor ${scheduled.anchor} is also the anchor of an action, so an instant of that name would be ambiguous`,
        fix: "give the layer a name no action is anchored under",
      }));
    if (errors.length === 0)
      findHumanLayer(self, scheduled.anchor)!.cues =
        createHumanLayerInstants(start, end, scheduled.fade);
  }
  if (errors.length !== 0) return { success: false, value: null, errors };
  const part: IAutoMovieMotionHumanPreparedPart = layer.prepare(
    {
      ...person.layer,
      actions: (): readonly IAutoMovieMotionHumanLayer.IAction[] =>
        person.segments.map(
          (segment: IAutoMovieMotionHumanSegment): IAutoMovieMotionHumanLayer.IAction =>
            readHumanLayerAction(segment, self.placements),
        ),
      random: (channel: string): ReturnType<typeof humanSkillStream> =>
        humanSkillStream(
          person.skill,
          person.performer.subject,
          `layer:${layer.name}`,
          0,
          channel,
        ),
    },
    { start: start, end: end },
  );
  if (part.tracks.length === 0) return { success: true, value: { layer, start, end, fade, part } };
  const mask: ReturnType<typeof prepareHumanRamp> = prepareHumanRamp(
    start,
    end,
    fade,
  );
  return { success: true, value: {
    layer,
    start: start,
    end: end,
    fade,
    part: {
      ...part,
      tracks: part.tracks.map(
        (
          track: IAutoMovieMotionHumanPreparedTrack,
        ): IAutoMovieMotionHumanPreparedTrack => {
          const first: number = Math.max(track.start, start);
          // As with placed action tracks, an open end keeps the terminal
          // sample in the evaluator's half-open interval.
          return {
            ...track,
            start: first,
            end:
              wholeFilm && first < end && track.end >= end
                ? Infinity
                : Math.min(track.end, end),
            mask,
          };
        },
      ),
    },
  } };
}
