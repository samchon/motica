import { AutoMovieEngineKeyframeSearch } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFlight,
  IAutoMovieMotionHumanFlightTethered,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanPart } from "../../action-preparation/prepareHumanPart";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import type { IElastic as IPrepareHumanFlightTetherElastic } from "./IElastic";
import type { ISpan as IPrepareHumanFlightTetherSpan } from "./ISpan";
import type { IState as IPrepareHumanFlightTetherState } from "./IState";
import type { ITether as IPrepareHumanFlightTetherTether } from "./ITether";
import { prepareFree as prepareHumanFlightTetherPrepareFree } from "./prepareFree";
import { prepareTether as prepareHumanFlightTetherPrepareTether } from "./prepareTether";
import { admitHumanNumericRange } from "../../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/** Prepare the theatrical cord's vertical root trajectory on the named clock. */
export function prepare<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanFlight.ITether<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  const start: number = props.phases.time(props.start);
  const end: number = props.phases.time(props.end);
  const begins = admitHumanNumericRange("start", start, {
    kind: "range", minimum: 0, maximum: props.phases.end, unit: "s",
  });
  if (!begins.success) return begins;
  const ends = admitHumanNumericRange("end", end, {
    kind: "range", minimum: start, maximum: props.phases.end, open: "minimum", unit: "s",
  });
  if (!ends.success) return ends;
  const tether = prepareHumanFlightTetherPrepareTether(
    context,
    props,
    start,
    props.velocity,
  );
  if (!tether.success && tether.value === null) return { ...tether, value: null };
  const prepared: IPrepareHumanFlightTetherTether = tether.value!;
  const { taut, lowest }: IAutoMovieMotionHumanFlightTethered = prepared.measure;
  let duration: number = Math.min(end - start, prepared.limit ?? Infinity);
  let refused: IAutoMovieResult.IFailure<unknown, IAutoMovieMotionError> | undefined = tether.success ? undefined : tether;
  const spans: IPrepareHumanFlightTetherSpan[] = [
    { start: 0, read: prepared.free },
  ];
  let cursor: number = taut;
  let elastic: IPrepareHumanFlightTetherElastic = prepared.first;
  let cycle: number | undefined;
  while (cursor < duration) {
    spans.push({ start: cursor, read: elastic.read });
    const release: number = elastic.release();
    if (cursor + release >= duration) break;
    const leaving: IPrepareHumanFlightTetherState = elastic.read(release);
    const detached: number = cursor + release;
    const free: (t: number) => IPrepareHumanFlightTetherState = prepareHumanFlightTetherPrepareFree(
      leaving,
    );
    const next: number = prepared.recapture(leaving);
    const caught: number = detached + next;
    if (detached <= cursor || caught <= detached) {
      refused ??= withContactWarnings(refuseHumanMotion({
        kind: "parameter", axis: "stiffness", value: props.stiffness,
        reason: "slack and taut cannot be ordered on the action clock",
        fix: "use a slower virtual cord response",
      }, context.offset + start + detached, { ...prepared.entry.root, y: prepared.level - leaving.extension }), tether);
      duration = detached;
      break;
    }
    spans.push({ start: detached, read: free });
    if (prepared.undamped) {
      cycle = caught - taut;
      break;
    }
    cursor = caught;
    if (cursor < duration) elastic = prepared.elastic(free(next));
  }
  const select: (t: number) => number = AutoMovieEngineKeyframeSearch.prepareFirstAfter(
    spans.length,
    (i: number): number => spans[i]!.start,
  );
  function read(t: number): IAutoMovieMotionHumanPosture {
    const seconds: number = t - start;
    const elapsed: number = cycle === undefined || seconds < taut
      ? seconds
      : taut + ((seconds - taut) % cycle);
    const span: IPrepareHumanFlightTetherSpan = spans[select(elapsed) - 1]!;
    return {
      ...prepared.entry,
      root: {
        ...prepared.entry.root,
        y: prepared.level - span.read(elapsed - span.start).extension,
      },
    };
  }
  const through = start + duration;
  if (refused !== undefined && through <= start) return { ...refused, value: null };
  const value = prepareHumanPart({
    tracks: [{
      type: "posture", name: `flightTether:${start}:${end}`, slot: 0,
      start, end: through, over: true, channels: ["root"], driven: ["root"], read,
    }],
    events: [
      { name: "taut", time: start + taut },
      { name: "lowest", time: start + lowest },
      { name: "rebound", time: start + lowest },
    ].filter((event): boolean => event.time <= through),
    ...(refused === undefined ? { ends: { kind: "airborne" as const } } : {}),
    flights: 1,
  });
  return refused === undefined ? withContactWarnings({ success: true, value }, tether) : { ...refused, value };
}
