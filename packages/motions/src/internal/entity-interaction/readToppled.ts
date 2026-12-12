import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBowling,
  IAutoMoviePhysicalFrame,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { UP } from "../reference-frames/UP";
import { tipOver } from "./readToppled-operations/tipOver";

/**
 * Credit the pinfall of a baked bowling delivery: the pins down at the end of
 * its cache, in rack order.
 *
 * USBC counts a pin knocked down or off the deck; a pin moved but standing does
 * not count. A pin is down when its axis leans past its tip-over angle, atan(r
 * / h), where its centre of mass passes over the rim of its base: r is the
 * largest horizontal reach of the hull vertices on the base plane and h the
 * centre-of-mass height above it. Taking the vertex circumradius rather than
 * the footprint's inradius makes the angle slightly larger, so a borderline
 * lean is credited as standing.
 * Parameter props: The placed `pins`, each upright on its base with +Y along its
 * axis, and the baked `result` deck whose cache holds them.
 * Returns credited pins and findings for any pin that could not be measured.
 */
export function readToppled(
  props: IAutoMovieMotionHumanBowling.IReadPinfall,
): IAutoMovieResult<string[], IAutoMovieMotionError, string[] | null> {
  const last: IAutoMoviePhysicalFrame = props.result.cache.at(
    props.result.cache.end,
  );
  const value: string[] = [];
  const errors: IAutoMovieMotionError[] = [];
  let measured: boolean = false;
  for (const [index, pin] of props.pins.entries()) {
    const root: IAutoMovieRigidTransform | undefined = last.bodies[pin.id]?.root;
    const axis: string = `pins[${index}]`;
    if (root === undefined) {
      errors.push(toHumanMotionError({
        kind: "participant",
        axis,
        value: pin.id,
        reason: `Bowling pin ${pin.id} is not in the deck cache`,
        fix: "Bake the pin with the deck or select a baked pin.",
      }, props.result.release + props.result.cache.end));
      continue;
    }
    const tilt = tipOver(pin, axis);
    if (!tilt.success) {
      errors.push(...tilt.errors);
      continue;
    }
    measured = true;
    if (AutoMovieEngineQuaternion.rotateVector(root.rotation, UP).y < Math.cos(tilt.value))
      value.push(pin.id);
  }
  return errors.length === 0
    ? { success: true, value }
    : { success: false, value: measured ? value : null, errors };
}
