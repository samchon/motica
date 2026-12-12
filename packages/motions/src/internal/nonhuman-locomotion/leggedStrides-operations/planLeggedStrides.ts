import {
  AutoMovieEngineKeyframeSearch,
  AutoMovieEngineMotionCycle,
  AutoMovieEngineMotionSampling,
} from "@automovie/engine";
import type {
  IAutoMovieMotionCycle,
  IAutoMovieMotionLegged,
  IAutoMovieMotionTrajectory,
} from "@automovie/interface";
import type { ILeggedRefusal } from "../ILeggedRefusal";

import { type ILeggedTableSlot } from "../leggedTable-operations/ILeggedTableSlot";
import { prepareLeggedTableCall } from "../leggedTable-operations/prepareLeggedTableCall";
import { prepareLeggedTableDuties } from "../leggedTable-operations/prepareLeggedTableDuties";
import { prepareLeggedTableRow } from "../leggedTable-operations/prepareLeggedTableRow";
import { readLeggedTableLead } from "../leggedTable-operations/readLeggedTableLead";
import { readLeggedTableStrides } from "../leggedTable-operations/readLeggedTableStrides";
import type { ILeggedStride } from "./ILeggedStride";
import type { ILeggedStrideBlend } from "./ILeggedStrideBlend";
import type { ILeggedStridePeriods } from "./ILeggedStridePeriods";
import type { ILeggedStrideReaders } from "./ILeggedStrideReaders";
import type { ILeggedStrideShift } from "./ILeggedStrideShift";
import type { ILeggedStridesProps } from "./ILeggedStridesProps";
import { LEGGED_STRIDE_LIMIT } from "./LEGGED_STRIDE_LIMIT";
import { prepareLeggedStrideAdmit } from "./prepareLeggedStrideAdmit";
import { prepareLeggedStrideDeparture } from "./prepareLeggedStrideDeparture";
import { shiftLeggedStride } from "./shiftLeggedStride";

/**
 * Divides the trajectory into gait strides by speed, cue and lead.
 *
 * Refuses a cue that keeps its gait where the trajectory backs, and a
 * trajectory longer than `LEGGED_STRIDE_LIMIT` strides.
 */
export function planLeggedStrides<Gait extends string, Effector extends string>(
  props: ILeggedStridesProps<Gait, Effector>,
): ILeggedStride<Gait>[] | ILeggedRefusal {
  const { reading, trajectory, profile } = props;
  const order: readonly Gait[] = reading.table.order;
  const cueStarts: number[] = props.cues.map(
    (cue: IAutoMovieMotionLegged.ICue<Gait>): number => cue.start,
  );
  // The cues that have started by a time, a cue that ends where another
  // starts passed over by the strict bound, as Godot's Animation::_find does
  // (scene/resources/animation.cpp).
  const cuesBy: (t: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAfter(
      cueStarts.length,
      (index: number): number => cueStarts[index]!,
    );
  const called: (speed: number, from: number) => number =
    prepareLeggedTableCall(reading);
  // Every gait a stride can take: the table's order, then the backward gait
  // and the cues' gaits that lie outside it. Each cue's and the backward
  // gait's place in this list is found once, where the cues and the table
  // enter.
  const gaits: Gait[] = [...order];
  for (const gait of [
    ...(reading.table.backward === undefined ? [] : [reading.table.backward]),
    ...props.cues.map(
      (cue: IAutoMovieMotionLegged.ICue<Gait>): Gait => cue.gait,
    ),
  ])
    if (!gaits.includes(gait)) gaits.push(gait);
  const cuePlaces: number[] = props.cues.map(
    (cue: IAutoMovieMotionLegged.ICue<Gait>): number => gaits.indexOf(cue.gait),
  );
  const backwardPlace: number =
    reading.table.backward === undefined
      ? -1
      : gaits.indexOf(reading.table.backward);
  // Each gait's stride clock, departure and footfall row for each lead,
  // prepared once.
  const readers: ILeggedStrideReaders[] = [];
  for (const gait of gaits) {
    const duties: ReturnType<typeof prepareLeggedTableDuties> =
      prepareLeggedTableDuties(reading, gait);
    if (!duties.success) return duties;
    const prepared = AutoMovieEngineMotionCycle.prepareFromDistance({
      name: gait,
      profile,
      strides: readLeggedTableStrides(reading, gait),
    });
    if (!prepared.success) {
      const finding = prepared.errors[0]!;
      return {
        success: false,
        axis: `gait.${gait}.${finding.axis}`,
        value: finding.value,
        feasible: finding.feasible?.kind === "range" ? finding.feasible : null,
        reason: finding.reason,
        fix: finding.fix,
        findings: prepared.errors,
      };
    }
    readers.push({
      clock: prepared.value,
      departure: prepareLeggedStrideDeparture(reading, gait),
      rows: {
        left: prepareLeggedTableRow(reading, gait, "left", duties.value),
        right: prepareLeggedTableRow(reading, gait, "right", duties.value),
      },
      leaded: readLeggedTableLead(reading, gait),
      admit: prepareLeggedStrideAdmit(reading, gait),
    });
  }
  const { share }: ReturnType<
    typeof AutoMovieEngineMotionSampling.prepareMinimumJerk
  > = AutoMovieEngineMotionSampling.prepareMinimumJerk();

  // The departures after the trajectory's pauses, where a stride ends and the
  // next starts from a square stand.
  const departures: number[] = trajectory.instants
    .filter((instant: IAutoMovieMotionTrajectory.IPlanInstant): boolean =>
      /^depart\d+$/.test(instant.label),
    )
    .map(
      (instant: IAutoMovieMotionTrajectory.IPlanInstant): number =>
        instant.time,
    );
  const departuresBy: (t: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAfter(
      departures.length,
      (index: number): number => departures[index]!,
    );
  const strides: ILeggedStride<Gait>[] = [];
  let departing: boolean = props.standing;
  // Whether the stride before ended at a cue's start, its shift then fixed.
  let cued: boolean = false;
  // The place in the order of the gait the speed last called for.
  let automatic: number = 0;
  let blend: ILeggedStrideBlend | undefined;
  let t: number = profile.start;
  for (let n: number = 0; n < LEGGED_STRIDE_LIMIT; ++n) {
    const state: IAutoMovieMotionTrajectory.IState = trajectory.at(t);
    let nextCue: number = cuesBy(t);
    const window: IAutoMovieMotionLegged.ICue<Gait> | undefined =
      props.cues[nextCue - 1];
    const cue: number =
      window !== undefined && t < window.end ? nextCue - 1 : -1;
    // A backed stretch takes the table's backward gait; the law admits a
    // reversed leg only for a table that names one.
    const backward: Gait | undefined = state.reverse
      ? reading.table.backward!
      : undefined;
    if (
      backward !== undefined &&
      cue >= 0 &&
      props.cues[cue]!.gait !== backward
    )
      return {
        success: false,
        axis: `cues[${cue}].gait`,
        value: props.cues[cue]!.gait,
        feasible: null,
        reason: `the trajectory backs here, where the table's backward gait, ${backward}, is taken`,
        fix: "end the cue before the backed leg, or command the backward gait there",
      };
    const place: number =
      backward !== undefined
        ? backwardPlace
        : cue >= 0
          ? cuePlaces[cue]!
          : called(state.speed, automatic);
    const gait: Gait = gaits[place]!;
    const prepared: ILeggedStrideReaders = readers[place]!;
    // A gait of the table's order is the one the speed calls from next.
    if (place < order.length) automatic = place;
    const lead: IAutoMovieMotionLegged.Lead = prepared.leaded
      ? (props.cues[cue]?.lead ?? props.lead(state.distance))
      : "left";
    const refused: ILeggedRefusal | null = prepared.admit(
      state,
      cue,
    );
    if (refused !== null) return refused;

    const previous: ILeggedStride<Gait> | undefined = strides[n - 1];
    const cycle: IAutoMovieMotionCycle.IPlannedDistance = prepared.clock;
    const row: (speed: number) => ILeggedTableSlot[] = prepared.rows[lead];
    let target: ILeggedTableSlot[] = row(state.speed);
    let speed: number = state.speed;
    // A departure starts its gait fresh from the square stand.
    if (departing) blend = undefined;
    else if (
      previous !== undefined &&
      (previous.gait !== gait || previous.lead !== lead)
    ) {
      const changed: boolean = previous.gait !== gait;
      // Seconds per turn of each gait's clock at the boundary: a swing
      // across the change is timed in seconds, not in either clock's turns.
      const before: number = previous.cycle.period(t);
      const after: number = cycle.period(t);
      const periods: ILeggedStridePeriods =
        before !== Infinity && after !== Infinity
          ? { from: before, to: after }
          : { from: 1, to: 1 };
      const chosen: ILeggedStrideShift = shiftLeggedStride(
        previous.slots,
        target,
        changed,
        cued ? previous.span - 1 : undefined,
        periods,
      );
      if (!cued && chosen.sigma !== 0) {
        // The stride before is lengthened or shortened to end at the change.
        const lengthened: number = 1 + chosen.sigma;
        const ended: number = previous.cycle.when(previous.base + lengthened);
        strides[n - 1] = { ...previous, span: lengthened, end: ended };
        // The trajectory ends inside the lengthened stride: the change never comes.
        if (ended === Infinity) return strides;
        t = ended;
        nextCue = cuesBy(t);
        speed = trajectory.at(t).speed;
        target = row(speed);
      }
      blend = {
        start: n,
        strides: !changed
          ? 0
          : readLeggedTableLead(reading, previous.gait) === prepared.leaded
            ? props.direct
            : props.dissociating,
        // Each foot's next touchdown under the old gait, in turns of the new
        // gait's clock from the new stride's start.
        from: previous.slots.map(
          (slot: ILeggedTableSlot): ILeggedTableSlot => ({
            touchdown:
              ((slot.touchdown - chosen.sigma) * periods.from) / periods.to,
            duty: slot.duty,
          }),
        ),
        to: chosen.touchdowns,
      };
    }
    const settled: number =
      blend === undefined || blend.strides === 0
        ? 1
        : share(Math.min(1, (n - blend.start + 1) / blend.strides));
    const slots: ILeggedTableSlot[] = target.map(
      (slot: ILeggedTableSlot, e: number): ILeggedTableSlot =>
        blend === undefined
          ? slot
          : {
              touchdown:
                blend.from[e]!.touchdown +
                settled * (blend.to[e]! - blend.from[e]!.touchdown),
              duty: (1 - settled) * blend.from[e]!.duty + settled * slot.duty,
            },
    );
    if (blend !== undefined && settled === 1) {
      // The settled gait keeps the whole-stride copy its feet were moved to.
      const offsets: number[] = blend.to.map(
        (touchdown: number, e: number): number =>
          touchdown - target[e]!.touchdown,
      );
      blend = {
        start: n,
        strides: 0,
        from: slots,
        to: target.map(
          (slot: ILeggedTableSlot, e: number): number =>
            slot.touchdown + offsets[e]!,
        ),
      };
    }

    const base: number =
      cycle.turns(t) -
      (departing ? prepared.departure(slots) : 0);
    const departs: boolean = departing;
    let end: number = cycle.when(base + 1);
    let span: number = 1;
    // A cue that changes the gait takes effect at its own second: the stride
    // whose end lies within half a stride of the cue's start ends there, so
    // animals of any size given the same cue change gait together.
    const command: IAutoMovieMotionLegged.ICue<Gait> | undefined =
      props.cues[nextCue];
    cued = false;
    if (
      command !== undefined &&
      command.gait !== gait &&
      end !== Infinity &&
      trajectory.at(command.start).speed > 0
    ) {
      const at: number = cycle.turns(command.start) - base;
      if (at >= 0.5 && at < 1.5) {
        end = command.start;
        span = at;
        cued = true;
      }
    }
    // A stride the trajectory halts in ends where the trajectory departs again.
    const nextDeparture: number | undefined = departures[departuresBy(t)];
    const pause: number | undefined =
      nextDeparture !== undefined && nextDeparture <= end
        ? nextDeparture
        : undefined;
    departing = pause !== undefined;
    if (pause !== undefined) {
      end = pause;
      span = cycle.turns(pause) - base;
      cued = false;
    }
    strides.push({
      index: n,
      start: t,
      end,
      gait,
      lead,
      cycle,
      base,
      span,
      slots,
      settled,
      speed,
      departs,
    });
    if (end === Infinity) return strides;
    t = end;
  }
  return {
    success: false,
    axis: "trajectory",
    value: trajectory.end,
    feasible: null,
    reason: `the trajectory takes more than ${LEGGED_STRIDE_LIMIT} strides`,
    fix: "plan a shorter trajectory or a faster one",
  };
}
