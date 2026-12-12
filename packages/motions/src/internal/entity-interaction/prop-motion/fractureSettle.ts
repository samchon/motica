import {
  AutoMovieEngineMotionBallistic,
  AutoMovieEnginePhysicalProjectile,
} from "@automovie/engine";
import type {
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionInterval,
  IAutoMovieMotionProp,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieMotionProp } from "../../../entity/AutoMovieMotionProp";
import { ZERO } from "../../reference-frames/ZERO";
import type { IFractureCapture } from "./IFractureCapture";
import { describePropMotionFinding } from "./describePropMotionFinding";
import { fractureBottom } from "./fractureBottom";
import type { IFractureLanding } from "./fractureSettle-operations/IFractureLanding";
import { prepareFractureCapture } from "./prepareFractureCapture";
import { prepareFractureFloor } from "./prepareFractureFloor";
import { prepareFractureLeg } from "./prepareFractureLeg";

/**
 * Drop the staged pieces from rest and hold each one at its floor contact.
 *
 * @see AutoMovieEngineMotionBallistic.prepareFlight
 * @see AutoMovieEnginePhysicalProjectile.firstPlaneContact
 */
export function fractureSettle(
  props: AutoMovieMotionProp.IFractureFall,
): AutoMovieMotionProp.IFractureResult<AutoMovieMotionProp.IFractureSettlePlan, AutoMovieMotionProp.FractureFallCause> {
  const prepared: ReturnType<typeof prepareFractureCapture> =
    prepareFractureCapture(props);
  if (!prepared.success)
    return { ...prepared, value: null, errors: prepared.errors.map((error) => ({ ...error, act: "fractureSettle" })) };
  const { instant, scope, shards, frame }: IFractureCapture = prepared.value;
  const { start, end }: IAutoMovieMotionInterval = scope;
  const flight: ReturnType<typeof prepareFractureLeg> = prepareFractureLeg(
    prepared.value,
    ZERO,
  );
  if (!flight.success || flight.value === null) {
    const value: AutoMovieMotionProp.IFractureSettlePlan = {
      instant,
      end: start,
      contacts: [],
      at: (t: number) => t < start ? null : shards.map((shard) => ({ shard, frame, velocity: ZERO })),
    };
    return flight.success
      ? { success: true, value }
      : {
          success: false,
          value,
          errors: flight.errors.map((error) => describePropMotionFinding("", "fractureSettle", error.cause,
            error, { filmTime: start, point: frame.position })),
        };
  }
  const leg: AutoMovieEngineMotionBallistic.IFlightLeg = flight.value;
  const rotation: IAutoMovieRigidTransform["rotation"] = {
    ...frame.rotation,
  };
  const landings: IFractureLanding[] = [];
  const contacts: Readonly<IAutoMovieMotionEntityPlan.IInstant>[] = [];
  const errors: IAutoMovieMotionProp.IError<AutoMovieMotionProp.FractureFallCause>[] = [];
  let closingY: number | undefined;
  let last: number = start;
  for (const shard of shards) {
    const height: number = props.floor - fractureBottom(shard, rotation);
    const floor: ReturnType<typeof prepareFractureFloor> = prepareFractureFloor(
      height,
      props.floor,
    );
    if (!floor.success) {
      errors.push(...floor.errors.map((error) => ({
        ...error, act: "fractureSettle", location: { ...error.location, filmTime: start, point: frame.position },
      })));
      landings.push({ shard, time: start, height: frame.position.y });
      continue;
    }
    const contact: ReturnType<
      typeof AutoMovieEnginePhysicalProjectile.firstPlaneContact
    > = AutoMovieEnginePhysicalProjectile.firstPlaneContact(
      leg,
      [floor.value],
      {
        window: leg.interval,
        includeEnd: true,
      },
    );
    if (!contact.success) {
      for (const error of contact.errors)
        errors.push(describePropMotionFinding("", "fractureSettle", error.cause, error, { filmTime: start, point: frame.position }));
      landings.push({ shard, time: start, height: frame.position.y });
      continue;
    }
    if (contact.value === null) {
      const point: IAutoMovieVector3 = { ...leg.origin, y: (closingY ??= leg.at(leg.interval.end).position.y) };
      errors.push(describePropMotionFinding("", "fractureSettle", "floor", {
        axis: "end",
        value: end,
        feasible: null,
        fix: `End the drop at or after piece ${shard.site} reaches the floor.`,
      }, { filmTime: end, point }));
      landings.push({ shard, time: end, height: point.y });
      last = end;
      continue;
    }
    if (contact.value.type === "overlap") {
      errors.push(describePropMotionFinding("", "fractureSettle", "floor", {
        axis: "floor",
        value: start,
        feasible: null,
        fix: `Place piece ${shard.site} on or above the floor at the fracture cue.`,
      }, { filmTime: start, point: { ...contact.value.witness.point, y: props.floor } }));
      landings.push({ shard, time: start, height: frame.position.y });
      continue;
    }
    const elapsed: number = contact.value.time;
    const time: number = elapsed === leg.interval.end ? end : start + elapsed;
    if ((elapsed > 0 && time <= start) || time > end) {
      errors.push(describePropMotionFinding("", "fractureSettle", "resolution", {
        axis: "source.instant",
        value: time,
        feasible: null,
        fix: "Use a film clock that can represent the contact within the drop.",
      }, { filmTime: start, point: frame.position }));
      landings.push({ shard, time: start, height: frame.position.y });
      continue;
    }
    landings.push({ shard, time, height });
    contacts.push(Object.freeze({ name: "floor-contact", time }));
    last = Math.max(last, time);
  }
  const { x, z }: Readonly<IAutoMovieVector3> = leg.origin;
  const value: AutoMovieMotionProp.IFractureSettlePlan = {
    instant,
    end,
    contacts: Object.freeze(contacts),
    at: (t: number): readonly AutoMovieMotionProp.IFracturePiecePlacement[] | null => {
      if (t < start) return null;
      const falling: AutoMovieEngineMotionBallistic.IFlightLegState | null =
        t < last ? leg.at(t - start) : null;
      return landings.map(
        ({ shard, time, height }): AutoMovieMotionProp.IFracturePiecePlacement => {
          const moving: AutoMovieEngineMotionBallistic.IFlightLegState | null =
            t < time ? falling : null;
          // Rounding near the cue cannot move a sample past its support.
          const y: number =
            moving === null ? height : Math.max(height, moving.position.y);
          return {
            shard,
            frame: { position: { x, y, z }, rotation: { ...rotation } },
            velocity:
              moving === null ? { x: 0, y: 0, z: 0 } : { ...moving.velocity },
          };
        },
      );
    },
  };
  return errors.length === 0 ? { success: true, value } : { success: false, value, errors };
}
