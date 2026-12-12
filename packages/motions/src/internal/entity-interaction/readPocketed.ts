import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBilliards,
  IAutoMovieMotionHumanPrecisionDeck,
  IAutoMoviePhysicalFrame,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import type { IRolling } from "./readPocketed-operations/IRolling";
import { plan } from "./readPocketed-operations/plan";
import { radius } from "./readPocketed-operations/radius";

/**
 * Credit the balls a baked precision shot drops into a pocket or a cup, in the
 * order they drop.
 *
 * The bed, a cue table's or a green's, has open mouths at its pockets or cup,
 * so a pocketed ball leaves the bed plane. A ball is credited at the first
 * cache frame where its centre is more than one radius below the bed plane, so
 * the whole ball has passed the bed, to the mouth whose plan reach holds it at
 * that frame. A ball that falls below the bed outside every reach left the
 * table over a rail and is never credited.
 * Parameter props: The `balls` to credit, each one rigid sphere whose centre of
 * mass is its centre, the table's `pockets` at bed height and the baked
 * `result` shot.
 * Returns credited balls in drop order and findings for any ball that could
 * not be measured.
 */
export function readPocketed(
  props: IAutoMovieMotionHumanBilliards.IReadPocketed,
): IAutoMovieResult<IAutoMovieMotionHumanPrecisionDeck.IPocketed[], IAutoMovieMotionError, IAutoMovieMotionHumanPrecisionDeck.IPocketed[] | null> {
  const { balls, pockets, result }: IAutoMovieMotionHumanBilliards.IReadPocketed =
    props;
  if (pockets.length === 0)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "pockets",
      value: pockets.length,
      feasible: { kind: "range", minimum: 1, maximum: null, unit: "mouths" },
      reason: "A pocket credit needs at least one mouth",
      fix: "Supply the table's pockets or the green's cup.",
    });
  const bed: number = pockets[0]!.point.y;
  const errors: IAutoMovieMotionError[] = [];
  let pending: IRolling[] = [];
  for (const [index, ball] of balls.entries()) {
    const axis: string = `balls[${index}]`;
    const sphere = radius(ball, `${axis}.profile`);
    if (!sphere.success) {
      errors.push(...sphere.errors);
      continue;
    }
    pending.push({ id: ball.id, axis, centre: ball.profile.segments[0]!.centerOfMass, radius: sphere.value });
  }
  const value: IAutoMovieMotionHumanPrecisionDeck.IPocketed[] = [];
  let measured: boolean = false;
  const frames: number = Math.round(result.cache.end * result.cache.rate);
  for (let index: number = 0; index <= frames && pending.length > 0; ++index) {
    const t: number = index / result.cache.rate;
    const frame: IAutoMoviePhysicalFrame = result.cache.at(t);
    const left: IRolling[] = [];
    for (const rolling of pending) {
      const { id }: IRolling = rolling;
      const root: IAutoMovieRigidTransform | undefined = frame.bodies[id]?.root;
      if (root === undefined) {
        errors.push(toHumanMotionError({
          kind: "participant",
          axis: rolling.axis,
          value: id,
          reason: `Ball ${id} is not in the deck cache`,
          fix: "Bake the ball with the deck or select a baked ball.",
        }, result.release + t));
        continue;
      }
      measured = true;
      const centre: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        root.position,
        AutoMovieEngineQuaternion.rotateVector(
          root.rotation,
          rolling.centre,
        ),
      );
      if (centre.y >= bed - rolling.radius) {
        left.push(rolling);
        continue;
      }
      const mouth: IAutoMovieMotionHumanPrecisionDeck.IPocket | undefined =
        pockets.find(
          (pocket: IAutoMovieMotionHumanPrecisionDeck.IPocket): boolean =>
            plan(centre, pocket.point) <= pocket.reach,
        );
      if (mouth !== undefined)
        value.push({
          ball: id,
          pocket: mouth.id,
          time: result.release + t,
        });
    }
    pending = left;
  }
  return errors.length === 0
    ? { success: true, value }
    : { success: false, value: measured ? value : null, errors };
}
