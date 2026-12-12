import type {
  IAutoMovieError,
  IAutoMovieIntent,
  IAutoMovieIntentTiming,
  IAutoMovieIntentUntilAnchorEvent,
  IAutoMovieIntentUntilEvent,
  IAutoMovieIntentUntilProximity,
  IAutoMovieIntentUntilShare,
  IAutoMovieMotionEvent,
  IAutoMovieResult,
  IAutoMovieScheduleContext,
  IAutoMovieScheduleCue,
  IAutoMovieScheduleCut,
  IAutoMovieScheduleError,
} from "@automovie/interface";

import type { ISchedulePlacementWalk } from "../internal/schedule-placement/ISchedulePlacementWalk";
import { refuseSchedulePlacement } from "../internal/schedule-placement/refuseSchedulePlacement";
import { AutoMovieEngineScheduleWalk } from "./AutoMovieEngineScheduleWalk";

/** Normalization and placement of intent schedule cuts. */
export namespace AutoMovieEngineScheduleCut {
  /**
   * Read a saved cut, admitting only its exact tagged form.
   *
   * @param value A saved cut.
   * @returns The same cut.
   * @throws {TypeError} When the value is malformed, mixed, or ambiguous.
   */
  export function normalize(value: unknown): IAutoMovieIntent.IUntil {
    if (typeof value !== "object" || value === null || Array.isArray(value))
      throw new TypeError("Invalid schedule cut: expected an object");
    const record: Record<string, unknown> = value as Record<string, unknown>;
    function hasKeys(
      props: Record<string, unknown>,
      required: readonly string[],
      optional: readonly string[] = [],
      allowAdditional: boolean = false,
    ): boolean {

      return (
        required.every((key: string): boolean => Object.hasOwn(props, key)) &&
        Reflect.ownKeys(props).every(
          (key: string | symbol): boolean =>
            typeof key === "string" && (allowAdditional || required.includes(key) || optional.includes(key)),
        )
      );
    }
    function isRecord(input: unknown): input is Record<string, unknown> {
      return typeof input === "object" && input !== null && !Array.isArray(input);
    }
    function isVector(input: unknown): boolean {
      return (
        isRecord(input) &&
        hasKeys(input, ["x", "y", "z"], [], true) &&
        typeof input.x === "number" &&
        typeof input.y === "number" &&
        typeof input.z === "number"
      );
    }
    function isLine(line: unknown): boolean {
      return line === "low" || line === "middle" || line === "high";
    }
    function isTarget(input: unknown): boolean {
      if (!isRecord(input)) return false;
      switch (input.kind) {
        case "person":
          return (
            hasKeys(input, ["kind", "region", "subject"]) &&
            typeof input.region === "string" &&
            typeof input.subject === "string"
          );
        case "self":
          return (
            hasKeys(input, ["kind", "region"]) && typeof input.region === "string"
          );
        case "prop":
          return (
            hasKeys(input, ["kind", "point", "subject"]) &&
            typeof input.point === "string" &&
            typeof input.subject === "string"
          );
        case "point":
          return (
            hasKeys(input, ["at", "frame", "kind"], ["normal"]) &&
            isVector(input.at) &&
            (input.frame === "world" ||
              input.frame === "performer" ||
              input.frame === "stature") &&
            (input.normal === undefined || isVector(input.normal))
          );
        case "none":
          return (
            hasKeys(input, ["kind"], ["line", "range"]) &&
            (input.line === undefined || isLine(input.line)) &&
            (input.range === undefined || typeof input.range === "number")
          );
        default:
          return false;
      }
    }
    function isProximity(input: unknown): boolean {
      if (!isRecord(input)) return false;
      return (
        hasKeys(input, ["distance", "effector", "target"]) &&
        typeof input.distance === "number" &&
        typeof input.effector === "string" &&
        isTarget(input.target)
      );
    }
    function owns(key: string): boolean {
      return Object.hasOwn(record, key);
    }
    const variant: string | undefined =
      owns("type") && typeof record.type === "string" ? record.type : undefined;
    switch (variant) {
      case undefined:
        break;
      case "share":
        if (
          hasKeys(record, ["type", "ratio"]) &&
          typeof record.ratio === "number"
        )
          return record as unknown as IAutoMovieIntentUntilShare;
        break;
      case "event":
        if (
          hasKeys(record, ["type", "event"]) &&
          typeof record.event === "string"
        )
          return record as unknown as IAutoMovieIntentUntilEvent;
        break;
      case "anchor-event":
        if (
          hasKeys(record, ["type", "event", "of"], ["index"]) &&
          typeof record.event === "string" &&
          typeof record.of === "string" &&
          (record.index === undefined || typeof record.index === "number")
        )
          return record as unknown as IAutoMovieIntentUntilAnchorEvent;
        break;
      case "proximity":
        if (
          hasKeys(record, ["type", "proximity"]) &&
          isProximity(record.proximity)
        )
          return record as unknown as IAutoMovieIntentUntilProximity;
    }
    throw new TypeError(
      "Invalid schedule cut: expected one exact tagged variant",
    );
  }
}

/** Placement-only operations for resolving an authored cut. */
export namespace ScheduleCutPreparation {
  /**
   * Prepare an intent's cut.
   *
   * @param walk The walk.
   * @param intent The intent.
   * @returns The reader of its timing, where it starts, film seconds, and what
   *   the laws see while it is placed: the cut, or undefined when nothing cuts
   *   it.
   */
  export function prepareOf(
    walk: ISchedulePlacementWalk,
    intent: IAutoMovieIntent,
  ): (
    timing: IAutoMovieIntentTiming,
    start: number,
    context: IAutoMovieScheduleContext,
  ) => IAutoMovieResult<IAutoMovieScheduleCut.ICut | undefined, IAutoMovieError.Mapper["schedule" | "motion"], null> {
    const until: IAutoMovieIntent.IUntil | undefined = intent.until;
    if (until === undefined)
      return (): IAutoMovieResult.ISuccess<undefined, IAutoMovieError.Mapper["schedule" | "motion"]> => ({
        success: true,
        value: undefined,
      });
    const who: Pick<IAutoMovieScheduleError, "subject" | "capability"> = {
      subject: intent.subject,
      capability: intent.capability,
    };
    return (
      timing: IAutoMovieIntentTiming,
      start: number,
      context: IAutoMovieScheduleContext,
    ): IAutoMovieResult<IAutoMovieScheduleCut.ICut | undefined, IAutoMovieError.Mapper["schedule" | "motion"], null> => {
      let cut: IAutoMovieScheduleCut.ICut | undefined;
      switch (until.type) {
        case "proximity": {
          const untilLaw: typeof walk.laws.until = walk.laws.until;
          if (untilLaw === undefined)
            return refuseSchedulePlacement(
              walk.site!(),
              `${intent.subject}.${intent.capability} cuts on proximity, which these laws cannot resolve`,
              { ...who, kind: "law", value: "until" },
            );
          const ratio: IAutoMovieResult<number | undefined, IAutoMovieError.Mapper["schedule" | "motion"], null> = walk.read(
            "until",
            () => untilLaw.call(walk.laws, intent, { start, duration: timing.duration }, context),
          );
          if (!ratio.success) return ratio;
          if (ratio.value !== undefined)
            cut = { ratio: ratio.value, time: ratio.value * timing.duration };
          break;
        }
        case "anchor-event": {
          const reading: ReturnType<typeof AutoMovieEngineScheduleWalk.instants> =
            AutoMovieEngineScheduleWalk.instants(walk, until.of);
          if (!reading.success) return reading;
          const events: readonly IAutoMovieScheduleCue[] | undefined = reading.value;
          if (events === undefined)
            return refuseSchedulePlacement(
              walk.site!(),
              `Cut of ${intent.subject}.${intent.capability} waits for ${until.of}, which is not placed earlier`,
              {
                ...who,
                kind: "anchor",
                of: until.of,
                value: until.of,
                alternatives: AutoMovieEngineScheduleWalk.placed(walk),
              },
            );
          const instant: ReturnType<typeof AutoMovieEngineScheduleWalk.instant> = AutoMovieEngineScheduleWalk.instant(
            walk,
            until.of,
            events,
            until.event,
            until.index ?? 0,
            intent,
          );
          if (!instant.success) return instant;
          const time: number = instant.value - start;
          cut = {
          ratio: timing.duration === 0 ? 0 : time / timing.duration,
          time,
          event: `${until.of}.${until.event}`,
        };
          break;
        }
        case "event": {
          const event: IAutoMovieMotionEvent | undefined = timing.events?.find(
            (e: IAutoMovieMotionEvent): boolean => e.name === until.event,
          );
          if (event === undefined)
            return refuseSchedulePlacement(
              walk.site!(),
              `${intent.subject}.${intent.capability} has no event ${until.event}; its events are ${(timing.events ?? []).map((e: IAutoMovieMotionEvent): string => e.name).join(", ") || "none"}`,
              {
                ...who,
                kind: "event",
                value: until.event,
                alternatives: (timing.events ?? []).map(
                  (e: IAutoMovieMotionEvent): string => e.name,
                ),
              },
            );
          cut = {
          ratio: timing.duration === 0 ? 0 : event.time / timing.duration,
          time: event.time,
          event: event.name,
        };
          break;
        }
        case "share":
          cut = { ratio: until.ratio, time: until.ratio * timing.duration };
          break;
      }
      if (
        cut !== undefined &&
        !(cut.ratio >= 0 && cut.ratio <= 1 &&
          cut.time >= 0 && cut.time <= timing.duration)
      )
        return refuseSchedulePlacement(
          walk.site!(),
          `Cut share of ${intent.subject}.${intent.capability} lies outside [0, 1]`,
          {
            ...who,
            kind: "share",
            value: cut.ratio,
            ...(until.type === "anchor-event" ? { of: until.of } : {}),
          },
        );
      return { success: true, value: cut };
    };
  }
}
