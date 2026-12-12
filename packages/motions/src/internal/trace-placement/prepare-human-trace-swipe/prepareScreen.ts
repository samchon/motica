import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieErrorRange,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IScreen } from "./IScreen";
import type { ISwipe } from "./ISwipe";
import { admitHumanNumericRange } from "../../human-refusal-diagnostics/admitHumanNumericRange";
import { humanValidationFailure } from "../../human-refusal-diagnostics/humanValidationFailure";
import { readHumanPropBinding } from "../../human-performance-reading/readHumanPropBinding";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Resolve the fixed glass and finite width shares as world geometry.
 *
 * Adapted from AutoMovie 71aba3973e5eb28a08f51cc04124f530377faa1c,
 * `packages/motions/src/everyday/internal/swipeTouchscreenScreen.ts`.
 */
export function prepareScreen(
  context: IAutoMovieMotionHumanActionContext,
  props: ISwipe,
): IAutoMovieResult<IScreen, IAutoMovieMotionError, null> {
  const widthShare: IAutoMovieErrorRange = { kind: "range", minimum: -0.5, maximum: 0.5, unit: "" };
  const firstShare: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("from", props.from, widthShare);
  const lastShare: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("to", props.to, widthShare);
  if (!firstShare.success || !lastShare.success)
    return humanValidationFailure(context, [
      ...(firstShare.success ? [] : firstShare.errors),
      ...(lastShare.success ? [] : lastShare.errors),
    ], props.start);
  const from: number = firstShare.value;
  const to: number = lastShare.value;
  const { entity, site }: ISwipe["screen"] = props.screen;
  const prop: ReturnType<typeof readHumanPropBinding> =
    readHumanPropBinding(context, entity, props.start);
  if (!prop.success) return prop;
  const read: IAutoMovieMotionHumanPropReader = prop.value;
  const screen: IAutoMovieAffordance | undefined = read.prop.affordances?.find(
    (affordance: IAutoMovieAffordance): boolean => affordance.id === site,
  );
  if (
    screen?.kind !== "surface" ||
    screen.width === undefined ||
    screen.width <= 0 ||
    screen.rides !== undefined ||
    screen.frame.scale.x !== 1 ||
    screen.frame.scale.y !== 1 ||
    screen.frame.scale.z !== 1 ||
    read.prop.fixed !== true ||
    read.prop.motion !== undefined ||
    read.prop.soft !== undefined ||
    read.prop.worn !== undefined ||
    read.prop.mounted !== undefined
  )
    return refuseHumanMotion({
      performer: context.subject,
      kind: "affordance",
      axis: "screen",
      value: `${entity}.${site}`,
      reason: "the swipe needs an unscaled surface with positive width on a stationary rigid fixture",
      fix: "stage a fixed prop with a unit-scale surface affordance and width",
    }, context.offset + props.start);
  const first: number = from * screen.width;
  const last: number = to * screen.width;
  const extent: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("swipe distance", Math.abs(last - first), {
    kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "m",
  });
  if (!extent.success) return humanValidationFailure(context, extent.errors, props.start);
  const distance: number = extent.value;
  const frame: IAutoMovieRigidTransform =
    AutoMovieEngineRigidTransform.prepareCompose(
      read.frame(context.offset + props.start),
    )({ position: screen.frame.translation, rotation: screen.frame.rotation });
  const at: (p: IAutoMovieVector3) => IAutoMovieVector3 =
    AutoMovieEngineRigidTransform.preparePoint(frame);
  return { success: true, value: {
    first: at({ x: first, y: 0, z: 0 }),
    last: at({ x: last, y: 0, z: 0 }),
    distance,
    inward: AutoMovieEngineQuaternion.rotateVector(frame.rotation, {
      x: 0,
      y: -1,
      z: 0,
    }),
    forward: AutoMovieEngineQuaternion.rotateVector(frame.rotation, {
      x: 0,
      y: 0,
      z: 1,
    }),
  } };
}
