import { AutoMovieEngineGravity } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFlight,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import { prepareHumanCurve } from "../prepared-tracks/prepareHumanCurve";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Place the virtual root using the uniform-acceleration stages in AutoMovie
 * eb9a001caed3a263b994c92a27c0cd49d8ac988f,
 * packages/motions/src/reaction/internal/wireArrest.ts.
 */
export function prepareHumanFlightArrest<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanFlight.IArrest<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  const { phases, drop, stop }: IAutoMovieMotionHumanFlight.IArrest<Instant> =
    props;
  const start: number = phases.time(props.start);
  const end: number = phases.time(props.end);
  const g: number = AutoMovieEngineGravity.STANDARD;
  const bound: number = props.deceleration ?? 2 * g;
  const hold: number = props.hold ?? 0.4;
  const entered: ReturnType<ReturnType<typeof prepareHumanBeneathObservation>> =
    prepareHumanBeneathObservation(context)(start);
  if (!entered.success) return entered;
  const entry: IAutoMovieMotionHumanPosture = entered.value;
  const stopMaximum: number = entry.root.y - drop;
  const room: number = stopMaximum - stop;
  for (const [axis, value, unit, open] of [
    ["drop", drop, "m", "minimum"], ["deceleration", bound, "m/s²", "minimum"],
    ["hold", hold, "s", undefined], ["stop", stop, "m", undefined],
  ] as const) {
    const admitted = admitHumanNumericRange(axis, value, {
      kind: "range", minimum: 0, maximum: null, unit, ...(open === undefined ? {} : { open }),
    });
    if (!admitted.success) return withContactWarnings(admitted, entered);
  }
  const { x, y, z } = entry.root;
  const times: number[] = [start];
  const coefficients: number[] = [];
  const events: IAutoMovieMotionEvent[] = [];
  const speed: number = Math.sqrt(2 * g * drop);
  const caught: number = start + speed / g;
  if (room <= 0) {
    const finding = refuseHumanMotion({
      kind: "parameter",
      axis: "stop",
      value: stop,
      feasible: stopMaximum <= 0
        ? null
        : { kind: "range", minimum: 0, maximum: stopMaximum, open: "maximum", unit: "m" },
      reason: "the virtual root has no braking interval left after the drop",
      fix: "set a lower stop or a shorter drop in the animation",
    }, context.offset + caught, { x, y: stopMaximum, z });
    return withContactWarnings({ ...finding, value: prefixFall() }, entered);
  }
  const braking: number = (g * drop) / room;
  const admitted = admitHumanNumericRange("deceleration", braking, {
    kind: "range", minimum: 0, maximum: bound, unit: "m/s²",
  });
  if (!admitted.success) return withContactWarnings({ ...admitted, value: prefixFall() }, entered);
  const stopped: number = caught + speed / braking;
  const lowering: number = stopped + hold;
  const finishes = admitHumanNumericRange("end", end, {
    kind: "range", minimum: lowering, maximum: null, unit: "s", open: "minimum",
  });
  if (!finishes.success && end <= caught) return withContactWarnings({ ...finishes, value: prefixFall() }, entered);
  times.push(caught, Math.min(stopped, end));
  segment(y, 0, -g / 2);
  segment(stopMaximum, -speed, braking / 2);
  events.push({ name: "caught", time: caught });
  if (stopped <= end) events.push({ name: "stopped", time: stopped });
  if (lowering > stopped && end > stopped) {
    times.push(Math.min(lowering, end));
    segment(stop);
  }
  if (!finishes.success) return withContactWarnings({ ...finishes, value: place(false) }, entered);
  times.push(end);
  // Flash and Hogan (1985), minimum jerk between two stops. Express the
  // quintic in seconds, in the same power basis as the fall and brake.
  const rate: number = 1 / (end - lowering);
  segment(
    stop,
    0,
    0,
    -10 * stop * rate ** 3,
    15 * stop * rate ** 4,
    -6 * stop * rate ** 5,
  );

  events.push({ name: "land", time: end });
  return withContactWarnings({ success: true, value: place(true) }, entered);

  function prefixFall(): IAutoMovieMotionHumanPreparedPart | null {
    const until = Math.min(end, caught, start + Math.sqrt(2 * Math.max(0, y) / g));
    if (!(until > start)) return null;
    times.push(until);
    segment(y, 0, -g / 2);
    return place(false);
  }

  function place(landed: boolean): IAutoMovieMotionHumanPreparedPart {
    const land: number = end / phases.end;
    return prepareHumanPart({
    tracks: [
      {
        type: "root",
        start,
        end: times.at(-1)!,
        position: { times, width: 3, degree: 5, coefficients },
        rotation: prepareHumanCurve({
          type: "rotation",
          keys: [
            { time: start, type: "stop", value: humanPostureHeading(entry) },
          ],
        }),
      },
    ],
    events,
    contacts: landed ? (["leftFoot", "rightFoot"] as const).map((part) => ({
      part,
      kind: "plant",
      start: land,
      end: land,
      support: { kind: "ground" },
    })) : [],
    ...(landed ? { ends: { kind: "standing" as const } } : {}),
    flights: 1,
    });
  }

  function segment(
    a: number,
    b: number = 0,
    c: number = 0,
    d: number = 0,
    e: number = 0,
    f: number = 0,
  ): void {
    coefficients.push(x, 0, 0, 0, 0, 0, a, b, c, d, e, f, z, 0, 0, 0, 0, 0);
  }
}
