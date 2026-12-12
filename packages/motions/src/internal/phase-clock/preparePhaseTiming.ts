import type {
  IAutoMovieMotionClock,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanVariation,
  IAutoMovieMotionPhasesAt,
  IAutoMovieMotionPhasesCycleSpan,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IPhaseTiming } from "./IPhaseTiming";
import type { IPhaseTimingAnchor } from "./IPhaseTimingAnchor";
import type { IPhaseTimingAxis } from "./IPhaseTimingAxis";
import type { IPhaseTimingLayout } from "./IPhaseTimingLayout";
import type { IPhaseTimingMeasured } from "./IPhaseTimingMeasured";
import { measurePhaseLength } from "./measurePhaseLength";
import { placePinnedPhaseDurations } from "./placePinnedPhaseDurations";
import { preparePhaseOpenings } from "./preparePhaseOpenings";
import { preparePhaseTimingAnchor } from "./preparePhaseTimingAnchor";

/**
 * A clock built from the phases' seconds, its anchors checked at their openings.
 * Authored pins depend on the preceding spans. Cycle readers also observe the
 * provisional openings, so their original iteration remains in order.
 *
 * Pin prefix accumulation follows OpenTimelineIO's linear child-range layout
 * (`AcademySoftwareFoundation/OpenTimelineIO`, Apache-2.0,
 * `src/opentimelineio/track.cpp:206-256`, `Track::range_of_child_at_index`).
 *
 * @param context The action's context.
 * @param lengths Each phase's length and axis, in order.
 * @param build The clock of the phases' seconds.
 * @param layout The spans and manner pins are placed against.
 * @returns The clock and the variation reads its phases made.
 */
export function preparePhaseTiming(
  context: IAutoMovieMotionHumanActionContext,
  lengths: readonly IPhaseTimingAxis[],
  build: (durations: readonly number[]) => IAutoMovieResult<IAutoMovieMotionClock, IAutoMovieMotionError, null>,
  layout: () => IPhaseTimingLayout,
): IAutoMovieResult<IPhaseTiming, IAutoMovieMotionError, null> {
  const warnings: IAutoMovieMotionError[] = [];
  // Each phase's anchor, none for a phase of its own length.
  const anchors: (IPhaseTimingAnchor | undefined)[] = [];
  for (const axis of lengths) {
    const anchor: ReturnType<typeof preparePhaseTimingAnchor> =
      preparePhaseTimingAnchor(context, axis);
    warnings.push(...(anchor.warnings ?? []));
    if (!anchor.success) return { ...anchor, ...notices() };
    anchors.push(anchor.value);
  }
  const count: number = anchors.filter(
    (anchor: IPhaseTimingAnchor | undefined): boolean => anchor !== undefined,
  ).length;
  const pins: Map<number, number> | undefined =
    count !== 0 &&
    anchors.every((anchor): boolean => anchor === undefined || anchor.pin !== undefined)
      ? new Map()
      : undefined;
  // A range drawn again is its next trial: each phase counts the earlier
  // phases that drew the same range key.
  const drawn: Map<string, number> = new Map();
  const repeats: readonly number[] = lengths.map(
    (axis: IPhaseTimingAxis): number => {
      const length: IAutoMovieMotionHumanPhases.Length = axis.length;
      if (typeof length === "number" || length.type !== "range") return 0;
      const repeat: number = drawn.get(length.range.key) ?? 0;
      drawn.set(length.range.key, repeat + 1);
      return repeat;
    },
  );
  // Opaque cycle callbacks still read each provisional opening in order.
  const first: IPhaseTimingMeasured[] = [];
  for (const [i, axis] of lengths.entries()) {
      const anchor: IPhaseTimingAnchor | undefined = anchors[i];
      if (pins !== undefined && anchor?.pin !== undefined) {
        const time: number = anchor.pin.time;
        pins.set(i, time);
        first.push({ duration: Math.max(0, time), uses: [] });
        continue;
      }
      if (anchor !== undefined) {
        const measured: ReturnType<IPhaseTimingAnchor["measure"]> = anchor.measure(0);
        warnings.push(...(measured.warnings ?? []));
        if (!measured.success) return { ...measured, ...notices() };
        first.push({ duration: measured.value, uses: [] });
      } else {
        const measured: ReturnType<typeof measurePhaseLength> = measurePhaseLength(
            context,
            axis.axis,
            axis.length as Exclude<
              IAutoMovieMotionHumanPhases.Length,
              IAutoMovieMotionPhasesCycleSpan | IAutoMovieMotionPhasesAt
            >,
            repeats[i],
          );
        warnings.push(...(measured.warnings ?? []));
        if (!measured.success) return { ...measured, ...notices() };
        first.push(measured.value);
      }
  }
  let durations: readonly number[] = first.map(
    (phase: IPhaseTimingMeasured): number => phase.duration,
  );
  const prepared: readonly number[] | undefined =
    pins === undefined
      ? undefined
      : placePinnedPhaseDurations(layout(), durations, pins);
  const initial: ReturnType<typeof build> = build(prepared ?? durations);
  warnings.push(...(initial.warnings ?? []));
  if (!initial.success) return { ...initial, ...notices() };
  let clock: IAutoMovieMotionClock = initial.value;
  if (prepared === undefined && count !== 0) {
    // Each pass lays the openings out from the durations instead of building
    // the clock, and reads an anchor again only where its opening moved: a
    // reading at the same second returns the same length, so the provisional
    // readings, refusals included, stay those of a rebuilt clock.
    const open: (durations: readonly number[]) => readonly number[] | undefined =
      preparePhaseOpenings(layout(), lengths.length);
    let built: IAutoMovieMotionClock | undefined = clock;
    let openings: readonly number[] = lengths.map(
      (axis: IPhaseTimingAxis): number => clock.time(axis.opening),
    );
    const read: (number | undefined)[] = [];
    const measured: number[] = [];
    for (let pass: number = 0; pass < count; ++pass) {
      const next: number[] = [];
      for (const [i, duration] of durations.entries()) {
          const anchor: IPhaseTimingAnchor | undefined = anchors[i];
          if (anchor === undefined) {
            next.push(duration);
            continue;
          }
          const at: number = openings[i]!;
          if (!Object.is(read[i], at)) {
            read[i] = at;
            const sampled: ReturnType<IPhaseTimingAnchor["measure"]> = anchor.measure(at);
            warnings.push(...(sampled.warnings ?? []));
            if (!sampled.success) return { ...sampled, ...notices() };
            measured[i] = sampled.value;
          }
          next.push(measured[i]!);
      }
      const changed: boolean = next.some(
        (value: number, i: number): boolean => value !== durations[i],
      );
      if (!changed) break;
      durations = next;
      const laid: readonly number[] | undefined = open(durations);
      if (laid !== undefined) {
        built = undefined;
        openings = laid;
      } else {
        const rebuilt: ReturnType<typeof build> = build(durations);
        warnings.push(...(rebuilt.warnings ?? []));
        if (!rebuilt.success) return { ...rebuilt, ...notices() };
        const laidClock: IAutoMovieMotionClock = rebuilt.value;
        built = laidClock;
        openings = lengths.map(
          (axis: IPhaseTimingAxis): number => laidClock.time(axis.opening),
        );
      }
    }
    if (built === undefined) {
      const settled: ReturnType<typeof build> = build(durations);
      warnings.push(...(settled.warnings ?? []));
      if (!settled.success) return { ...settled, ...notices() };
      clock = settled.value;
    } else clock = built;
  }
  for (const [i, anchor] of anchors.entries()) {
    const refusal: IAutoMovieMotionError | undefined = anchor?.check?.(clock.time(lengths[i]!.opening));
    if (refusal !== undefined)
      return { success: false, value: null, errors: [refusal], ...notices() };
  }
  return {
    success: true,
    value: {
      clock,
      uses: first.flatMap(
        (phase: IPhaseTimingMeasured): readonly IAutoMovieMotionHumanVariation.IUse[] =>
          phase.uses,
      ),
    },
    ...notices(),
  };

  function notices(): Pick<IAutoMovieResult<IPhaseTiming, IAutoMovieMotionError, null>, "warnings"> {
    return warnings.length === 0 ? {} : { warnings };
  }
}
