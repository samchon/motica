import type { AutoMovieEngineMotionBallistic } from "@automovie/engine";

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
 * Send the staged pieces along separately authored horizontal paths.
 *
 * @see AutoMovieEngineMotionBallistic.prepareFlight
 * @see AutoMovieEnginePhysicalProjectile.firstPlaneContact
 */
export function fractureSeparate(
  props: AutoMovieMotionProp.IFractureSeparation,
): AutoMovieMotionProp.IFractureResult<AutoMovieMotionProp.IFractureSeparationPlan, AutoMovieMotionProp.FractureFallCause | "velocity-count"> {
  const prepared: ReturnType<typeof prepareFractureSupport> =
    prepareFractureSupport(props);
  if (!prepared.success)
    return {
      ...prepared, value: prepared.value === null ? null : held(prepared.value),
      errors: prepared.errors.map((error) => ({
        ...error, act: "fractureSeparate",
        location: {
          filmTime: props.source.instant.time,
          ...(prepared.value === null ? {} : { point: prepared.value.frame.position }),
          ...error.location,
        },
      })),
    };
  const { instant, scope, shards, floor, frame }: IFractureSupport = prepared.value;
  const { start, end }: typeof scope = scope;
  function held(capture: IFractureCapture): AutoMovieMotionProp.IFractureSeparationPlan {
    const { instant, frame, shards } = capture;
    return {
      instant, end: instant.time,
      at: (t: number) => t < instant.time ? null : shards.map((shard) => ({ shard, frame, velocity: ZERO })),
    };
  }
  const { velocities }: AutoMovieMotionProp.IFractureSeparation = props;
  if (velocities.length !== shards.length)
    return refusePropMotion("", "fractureSeparate", held(prepared.value), "velocity-count", {
      axis: "velocities.length",
      value: velocities.length,
      feasible: {
        kind: "range",
        minimum: shards.length,
        maximum: shards.length,
        unit: "",
      },
      fix: "Give one horizontal world rate per fracture site, in site order.",
    }, { filmTime: start, point: frame.position });

  const flights: AutoMovieEngineMotionBallistic.IFlightLeg[] = [];
  for (const { x, z } of velocities) {
    const flight: ReturnType<typeof prepareFractureLeg> = prepareFractureLeg(
      prepared.value,
      { x, y: 0, z },
    );
    if (!flight.success)
      return { success: false, value: held(prepared.value), errors: flight.errors.map((error) =>
        describePropMotionFinding("", "fractureSeparate", error.cause, error, { filmTime: start, point: frame.position })) };
    if (flight.value === null) return { success: true, value: held(prepared.value) };
    flights.push(flight.value);
  }
  const clear: ReturnType<typeof checkFractureFloor> = checkFractureFloor(
    flights[0]!,
    floor,
  );
  if (!clear.success)
    return { success: false, value: held(prepared.value), errors: clear.errors.map((error) =>
      describePropMotionFinding("", "fractureSeparate", error.cause, error, { filmTime: start, point: frame.position })) };
  const stop: number = clear.value === null ? end : start + clear.value.time;
  const elapsedLimit: number = clear.value?.time ?? flights[0]!.interval.end;
  const value: AutoMovieMotionProp.IFractureSeparationPlan = {
    instant,
    end: stop,
    at: (t: number): readonly AutoMovieMotionProp.IFracturePiecePlacement[] | null => {
      if (t < start) return null;
      const elapsed: number = t >= stop ? elapsedLimit : t - start;
      return flights.map(
        (
          flight: AutoMovieEngineMotionBallistic.IFlightLeg,
          index: number,
        ): AutoMovieMotionProp.IFracturePiecePlacement => {
          const {
            position,
            rotation,
            velocity,
          }: AutoMovieEngineMotionBallistic.IFlightLegState =
            flight.at(elapsed);
          return {
            frame: { position, rotation: rotation! },
            shard: shards[index]!,
            velocity: t > stop ? ZERO : velocity,
          };
        },
      );
    },
  };
  return clear.value === null ? { success: true, value }
    : refusePropMotion("", "fractureSeparate", value, "floor", {
        axis: "floor", value: stop, feasible: null,
        fix: "Start clear of the floor and end the fall by its first contact.",
      }, { filmTime: stop, point: { ...clear.value.witness.point, y: props.floor } });
}
