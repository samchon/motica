import {
  AutoMovieEngineMotionBallistic,
} from "@automovie/engine";

import type { AutoMovieMotionProp } from "../../../entity/AutoMovieMotionProp";
import { ZERO } from "../../reference-frames/ZERO";
import type { IFractureCapture } from "./IFractureCapture";
import type { IFractureSupport } from "./IFractureSupport";
import { checkFractureFloor } from "./checkFractureFloor";
import { describePropMotionFinding } from "./describePropMotionFinding";
import { prepareFractureLeg } from "./prepareFractureLeg";
import { prepareFractureSupport } from "./prepareFractureSupport";
import { refusePropMotion } from "./refusePropMotion";

/**
 * Drop the staged pieces vertically from the fracture cue.
 *
 * All pieces start at the displayed fracture pose, from rest, with their
 * rotations fixed. They share the same displacement under standard gravity,
 * so their local arrangement stays fixed. The lowest rotated vertex must
 * clear the level floor from release until `end`. It may touch the floor
 * at `end`; any further descent or response needs its own action.
 *
 * @param props The prepared fracture, the film-second end and the floor height.
 * @returns The fall reader or a typed source, span, floor or Engine refusal.
 * @see AutoMovieEngineMotionBallistic.prepareFlight
 * @see AutoMovieEnginePhysicalProjectile.firstPlaneContact
 * @evidence contracts/development/common.md#meaningful-documentation Names the film clock, from-rest release, fixed orientation, floor and endpoint behavior.
 * @evidence contracts/development/implementation.md#principled-implementation Common vertical translation preserves geometry and its lowest rotated offset. The Engine's half-open plane query certifies the interval.
 * @evidence contracts/development/implementation.md#efficient-algorithms Preparation reads one capture, reduces its vertices once and prepares one leg; sampling only reads that leg and returns shared meshes.
 */
export function fractureFall(
  props: AutoMovieMotionProp.IFractureFall,
): AutoMovieMotionProp.IFractureResult<AutoMovieMotionProp.IFractureFallPlan, AutoMovieMotionProp.FractureFallCause> {
  const prepared: ReturnType<typeof prepareFractureSupport> =
    prepareFractureSupport(props);
  if (!prepared.success)
    return {
      ...prepared, value: prepared.value === null ? null : held(prepared.value),
      errors: prepared.errors.map((error) => ({
        ...error, act: "fractureFall",
        location: {
          filmTime: props.source.instant.time,
          ...(prepared.value === null ? {} : { point: prepared.value.frame.position }),
          ...error.location,
        },
      })),
    };
  const { instant, scope, shards, floor, frame }: IFractureSupport = prepared.value;
  const { start, end }: typeof scope = scope;
  function held(capture: IFractureCapture): AutoMovieMotionProp.IFractureFallPlan {
    const { instant, frame, shards } = capture;
    return { instant, end: instant.time, at: (t: number) => t < instant.time ? null : { frame, shards, velocity: ZERO } };
  }
  const flight: ReturnType<typeof prepareFractureLeg> = prepareFractureLeg(
    prepared.value,
    ZERO,
  );
  if (!flight.success)
    return { success: false, value: held(prepared.value), errors: flight.errors.map((error) =>
      describePropMotionFinding("", "fractureFall", error.cause, error, { filmTime: start, point: frame.position })) };
  const leg = flight.value;
  if (leg === null) return { success: true, value: held(prepared.value) };
  const clear: ReturnType<typeof checkFractureFloor> = checkFractureFloor(
    leg,
    floor,
  );
  if (!clear.success)
    return { success: false, value: held(prepared.value), errors: clear.errors.map((error) =>
      describePropMotionFinding("", "fractureFall", error.cause, error, { filmTime: start, point: frame.position })) };
  const stop: number = clear.value === null ? end : start + clear.value.time;
  const elapsedLimit: number = clear.value?.time ?? leg.interval.end;
  const value: AutoMovieMotionProp.IFractureFallPlan = {
    instant,
    end: stop,
    at: (t: number): AutoMovieMotionProp.IFractureFallPlacement | null => {
      if (t < start) return null;
      const {
        position,
        rotation,
        velocity,
      }: AutoMovieEngineMotionBallistic.IFlightLegState = leg.at(
        t >= stop ? elapsedLimit : t - start,
      );
      return { frame: { position, rotation: rotation! }, shards, velocity: t > stop ? ZERO : velocity };
    },
  };
  return clear.value === null ? { success: true, value }
    : refusePropMotion("", "fractureFall", value, "floor", {
        axis: "floor", value: stop, feasible: null,
        fix: "Start clear of the floor and end the fall by its first contact.",
      }, { filmTime: stop, point: { ...clear.value.witness.point, y: props.floor } });
}
