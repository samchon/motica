import type { IAutoMovieResult } from "@automovie/interface";

import { AutoMovieEngineMath } from "../../math/AutoMovieEngineMath";
import type { AutoMovieEngineMotionSail } from "../../motion/AutoMovieEngineMotionSail";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import { DEG2RAD as RAD } from "../rotation/quaternion/DEG2RAD";
import { refused } from "./refused";

/**
 * Solves the trim, rise and resistance of a hard-chine hull at speed.
 */
export function sailPlane(
  props: AutoMovieEngineMotionSail.IPlane,
):
  | IAutoMovieResult.ISuccess<AutoMovieEngineMotionSail.IPlaning, never>
  | IKernelRefusal<AutoMovieEngineMotionSail.RefusalKind> {
  const {
    mass,
    beam,
    centre,
    speed,
    deadrise,
    density = 1000,
    draft,
  } = props;
  for (const [axis, value] of Object.entries({ mass, beam, centre, density }))
    if (value <= 0) return refused("size", axis, value);
  if (deadrise < 0 || deadrise > 60)
    return refused("size", "deadrise", deadrise);
  if (draft < 0) return refused("size", "draft", draft);
  const scale = Math.sqrt(9.81 * beam);
  const froude = speed / scale;
  if (froude <= 0.6 || froude >= 13)
    return {
      ...refused("speed", "speed", speed),
      feasible: {
        type: "range",
        minimum: 0.6 * scale,
        maximum: 13 * scale,
        unit: "m/s",
      },
    };
  const arm = (ratio: number): number =>
    ratio *
    beam *
    (0.75 - ratio ** 2 / (5.21 * froude ** 2 + 2.39 * ratio ** 2));
  if (centre >= arm(4)) return refused("size", "centre", centre);
  const ratio = AutoMovieEngineMath.bracketedRoot(
    (r) => arm(r) - centre,
    0,
    4,
    1e-10,
  );
  const lift = (mass * 9.81) / (0.5 * density * speed ** 2 * beam ** 2);
  const correction = 0.0065 * deadrise;
  const flat =
    correction === 0
      ? lift
      : AutoMovieEngineMath.bracketedRoot(
          (c) => c - correction * c ** 0.6 - lift,
          lift,
          2 * lift + (2 * correction) ** 2.5,
          1e-12,
        );
  const trim =
    (flat /
      (0.012 * Math.sqrt(ratio) + (0.0055 * ratio ** 2.5) / froude ** 2)) **
    (1 / 1.1);
  const x = Math.sqrt(lift / 2);
  if (deadrise <= 20 && x >= 0.13 && x <= 0.3) {
    const a = ((-376.37 * x + 329.74) * x - 38.485) * x + 1.3415;
    const b = ((-356.05 * x + 314.36) * x - 41.674) * x + 3.5786;
    const c = ((-254.51 * x + 239.65) * x - 23.936) * x + 3.0195;
    const u = deadrise / 10;
    if (
      trim >
      (a * (u - 1) * (u - 2)) / 2 - b * u * (u - 2) + (c * u * (u - 1)) / 2
    )
      return refused("porpoise", "centre", centre);
  }
  if (trim >= 90) return refused("speed", "speed", speed);
  const pitch = trim * RAD;
  const wetted =
    beam * (ratio + Math.tan(deadrise * RAD) / (4 * Math.tan(pitch)));
  const friction =
    0.075 / (Math.log10((speed * ratio * beam) / 1e-6) - 2) ** 2;
  return {
    success: true,
    value: {
      trim,
      wetted,
      rise: draft + (centre - wetted) * Math.sin(pitch),
      resistance:
        mass * 9.81 * Math.tan(pitch) +
        (0.5 * density * speed ** 2 * ratio * beam ** 2 * friction) /
          (Math.cos(deadrise * RAD) * Math.cos(pitch)),
    },
  };
}
