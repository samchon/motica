import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanObject,
  IAutoMovieMotionHumanSeated,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanSeatDeclaredSupport } from "./prepare-human-object-seat/IHumanSeatDeclaredSupport";
import { prepareHumanSeatDeclaredSupport } from "./prepare-human-object-seat/prepareHumanSeatDeclaredSupport";
import { readHumanObjectSeatTilt } from "./prepare-human-object-seat/readHumanObjectSeatTilt";
import { prepareHumanObjectFrame } from "./prepareHumanObjectFrame";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/** Prepare the seat's world frame and its declared foot and hand supports. */
export function prepareHumanObjectSeat(
  model: IAutoMovieMotionHumanObject.IModel,
  id?: string,
  carrier?: string,
): IAutoMovieResult<IAutoMovieMotionHumanObject.SeatReader, IAutoMovieMotionError, null> {
  const seats: IAutoMovieAffordance[] = (model.affordances ?? []).filter(
    (affordance: IAutoMovieAffordance): boolean => affordance.kind === "seat",
  );
  const found: IAutoMovieAffordance | undefined =
    id === undefined
      ? seats.length === 1
        ? seats[0]
        : undefined
      : seats.find(
          (affordance: IAutoMovieAffordance): boolean => affordance.id === id,
        );
  if (found === undefined)
    return {
      success: false,
      value: null,
      errors: [toHumanMotionError({
      kind: "affordance",
      axis: "seat",
      value: id,
      feasible: {
        kind: "alternatives",
        values: seats.map(
          (affordance: IAutoMovieAffordance): string => affordance.id,
        ),
      },
      reason:
        id !== undefined
          ? `the object has no seat named ${id}`
          : seats.length === 0
            ? "the object declares no seat"
            : `the object has ${seats.length} seats, and none is named`,
      fix: "name one of the object's seats, or sit on an object that has one",
      ...(carrier === undefined ? {} : { performer: carrier }),
      })],
    };
  const footrests =
    prepareHumanSeatDeclaredSupport(
      model.affordances ?? [],
      found,
      "footrests",
    );
  const handholds =
    prepareHumanSeatDeclaredSupport(
      model.affordances ?? [],
      found,
      "handholds",
    );
  if (!footrests.success || !handholds.success)
    return {
      success: false,
      value: null,
      errors: [
        ...(footrests.success ? [] : footrests.errors),
        ...(handholds.success ? [] : handholds.errors),
      ].map((error): IAutoMovieMotionError => carrier === undefined
        ? error
        : { ...error, performer: carrier, location: { ...error.location, subject: carrier } }),
    };
  const frame: ReturnType<typeof prepareHumanObjectFrame> = prepareHumanObjectFrame();
  const read: IAutoMovieMotionHumanObject.SeatReader = (
    placement: IAutoMovieMotionHumanObject.IPlacement,
  ): IAutoMovieMotionHumanSeated.ISeat => {
    const world: IAutoMovieRigidTransform = frame(placement);
    const forward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      AutoMovieEngineQuaternion.multiply(world.rotation, found.frame.rotation),
      { x: 0, y: 0, z: 1 },
    );
    const rests: IHumanSeatDeclaredSupport = footrests.value(world);
    const holds: IHumanSeatDeclaredSupport = handholds.value(world);
    return {
      at: AutoMovieEngineVector3.add(
        world.position,
        AutoMovieEngineQuaternion.rotateVector(
          world.rotation,
          found.frame.translation,
        ),
      ),
      yaw: (Math.atan2(forward.x, forward.z) * 180) / Math.PI,
      ...readHumanObjectSeatTilt(
        AutoMovieEngineQuaternion.multiply(
          world.rotation,
          found.frame.rotation,
        ),
      ),
      ...(found.depth === undefined ? {} : { depth: found.depth }),
      ...(found.back === undefined ? {} : { back: found.back }),
      ...(found.workingSeat === undefined
        ? {}
        : { workingSeat: found.workingSeat }),
      ...(found.astride === undefined ? {} : { astride: found.astride }),
      ...(found.mount === undefined ? {} : { mount: found.mount }),
      ...(rests.at.left === undefined && rests.at.right === undefined
        ? {}
        : {
            footrests: rests.at,
            ...(carrier === undefined ? {} : { footrestPoints: rests.ids }),
          }),
      ...(holds.at.left === undefined && holds.at.right === undefined
        ? {}
        : {
            handholds: holds.frames,
            ...(carrier === undefined ? {} : { handholdPoints: holds.ids }),
          }),
      ...(carrier === undefined ? {} : { carrier, point: found.id }),
    };
  };
  return { success: true, value: read };
}
