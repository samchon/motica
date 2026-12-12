import type {
  IAutoMovieGaitTable,
  IAutoMovieMotionLegged,
  IAutoMovieMotionTrajectory,
} from "@automovie/interface";
import type { ILeggedRefusal } from "../ILeggedRefusal";

import type { ILeggedStride } from "../leggedStrides-operations/ILeggedStride";
import type { ILeggedTableSlot } from "../leggedTable-operations/ILeggedTableSlot";
import type { ILeggedStancesProps } from "./ILeggedStancesProps";
import type { ILeggedStancesResult } from "./ILeggedStancesResult";
import { planLeggedStanceCues } from "./planLeggedStanceCues";
import { prepareLeggedStanceHalt } from "./prepareLeggedStanceHalt";
import { prepareLeggedStanceRemaining } from "./prepareLeggedStanceRemaining";
import { prepareLeggedStanceWhen } from "./prepareLeggedStanceWhen";
import { prepareLeggedStopLookup } from "./prepareLeggedStopLookup";

/**
 * Plans each foot's stances over the strides along the trajectory.
 */
export function planLeggedStances<Gait extends string, Effector extends string>(
  props: ILeggedStancesProps<Gait, Effector>,
): ILeggedStancesResult<Effector> | ILeggedRefusal {
  const { reading, strides, during, trajectory } = props;
  const limbs: readonly IAutoMovieGaitTable.ILimb<Effector, string>[] =
    reading.table.limbs;
  const first: ILeggedStride<Gait> = strides[0]!;
  const start: number = first.start;
  const stops: number[] = trajectory.instants
    .filter(
      (instant: IAutoMovieMotionTrajectory.IPlanInstant): boolean =>
        /^stop\d*$/.test(instant.label) &&
        trajectory.at(instant.time).speed === 0,
    )
    .map(
      (instant: IAutoMovieMotionTrajectory.IPlanInstant): number =>
        instant.time,
    );
  const stopBetween: (lift: number, touchdown: number) => number | undefined =
    prepareLeggedStopLookup(stops);
  const finish: number = trajectory.knots[trajectory.knots.length - 1]!;
  const moving: boolean = trajectory.at(finish).speed > 0;
  const when: (stride: ILeggedStride<Gait>, turn: number) => number =
    prepareLeggedStanceWhen(strides, finish, moving);
  const remaining: ReturnType<typeof prepareLeggedStanceRemaining<Gait>> =
    prepareLeggedStanceRemaining(during);
  const halt: (t: number) => number = prepareLeggedStanceHalt(reading, during);
  const stances: IAutoMovieMotionLegged.IStance<Effector>[] = [];
  // Each stride's touchdown second per limb, for the pairs' cues; undefined where a foot did not land.
  const landed: (number | undefined)[][] = strides.map(
    (): (number | undefined)[] => limbs.map((): undefined => undefined),
  );
  for (let e: number = 0; e < limbs.length; ++e) {
    const effector: Effector = limbs[e]!.effector;
    const own: IAutoMovieMotionLegged.IStance<Effector>[] = [];
    // A flying start: the virtual stride before the first says whether the
    // foot stands at the start, or is taken as just lifting.
    if (!first.departs) {
      const lift: number =
        first.base + (first.slots[e]!.touchdown + first.slots[e]!.duty - 1);
      own.push({
        effector,
        count: 0,
        stride: -1,
        start,
        end: lift >= first.cycle.turns(start) ? first.cycle.when(lift) : start,
      });
    }
    // One stride past the last, on its clock, lands a foot still in the air
    // when the trajectory stops for good.
    const last: ILeggedStride<Gait> = strides[strides.length - 1]!;
    const after: ILeggedStride<Gait> = {
      ...last,
      index: last.index + 1,
      base: last.base + last.span,
      span: 1,
      departs: false,
    };
    for (const stride of [...strides, after]) {
      const slot: ILeggedTableSlot = stride.slots[e]!;
      let touchdown: number = when(stride, stride.base + slot.touchdown);
      const liftoff: number = when(
        stride,
        stride.base + slot.touchdown + slot.duty,
      );
      if (stride.departs) {
        // Every foot stands at a departure. Its stance lasts until this
        // stride lifts it: at its virtual stance's lift-off, summed as the
        // departure offset is (`leggedStrides`) so the first foot to move
        // lifts exactly at the departure, or, for a foot whose virtual stance
        // has already ended, through this stride's own stance.
        const lift: number = stride.base + (slot.touchdown + slot.duty - 1);
        const early: boolean = lift >= stride.cycle.turns(stride.start);
        const end: number = early ? when(stride, lift) : liftoff;
        const standing: IAutoMovieMotionLegged.IStance<Effector> | undefined =
          own[own.length - 1];
        if (standing === undefined)
          own.push({
            effector,
            count: 0,
            stride: stride.index - 1,
            start: stride.start,
            end,
          });
        else standing.end = end;
        if (!early) continue;
      }
      const before: IAutoMovieMotionLegged.IStance<Effector> | undefined =
        own[own.length - 1];
      const stop: number | undefined =
        before === undefined ? undefined : stopBetween(before.end, touchdown);
      if (stop !== undefined)
        touchdown = Math.min(
          touchdown,
          stop +
            remaining(stride, slot, stop) * halt(stop),
        );
      if (touchdown === Infinity) break;
      // A stride the trajectory halts in lands nothing after it departs again,
      // but a foot finishing its swing at the halt.
      const next: ILeggedStride<Gait> | undefined =
        strides[stride.index + 1];
      if (
        stop === undefined &&
        next?.departs === true &&
        next.start === stride.end &&
        touchdown > stride.end
      )
        continue;
      if (before !== undefined && touchdown < before.end)
        return {
          success: false,
          axis: "transition",
          value: stride.index,
          feasible: null,
          reason: `the ${effector} would land before it lifts in stride ${stride.index}, where the gait changes too quickly`,
          fix: "give the change of gait more strides",
        };
      // A landing at the final halt belongs to the stride it halts in.
      own.push({
        effector,
        count: 0,
        stride: Math.min(stride.index, last.index),
        start: touchdown,
        end: liftoff,
      });
      // The landing past a moving end is the swing's goal, not a cue.
      if (moving && touchdown > finish) break;
      if (stride !== after) landed[stride.index]![e] = touchdown;
    }
    own.forEach(
      (entry: IAutoMovieMotionLegged.IStance<Effector>, k: number): void => {
        entry.count = k + 1;
      },
    );
    stances.push(...own);
  }
  // The stances were pushed limb by limb in the table's order, and a sort
  // keeps equal starts in that order.
  stances.sort(
    (
      a: IAutoMovieMotionLegged.IStance<Effector>,
      b: IAutoMovieMotionLegged.IStance<Effector>,
    ): number => a.start - b.start,
  );
  return {
    stances,
    instants: planLeggedStanceCues(
      strides,
      props.pairs,
      stances,
      landed,
      start,
      moving ? finish : Infinity,
    ),
  };
}
