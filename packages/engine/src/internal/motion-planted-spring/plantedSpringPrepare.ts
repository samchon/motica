import type { IAutoMovieResult } from "@automovie/interface";

import type { AutoMovieEngineMotionPlantedSpring } from "../../motion/AutoMovieEngineMotionPlantedSpring";
import { PLANTED_SPRING_STEP } from "./PLANTED_SPRING_STEP";
import { advance } from "./advance";
import { preparePlantedSpringSwing } from "./preparePlantedSpringSwing";
import { release } from "./release";

/**
 * Prepare Linthorne's flexible-pole model once, from plant through recoil.
 */
export function plantedSpringPrepare(props: AutoMovieEngineMotionPlantedSpring.IProps): AutoMovieEngineMotionPlantedSpring.Outcome {
  const { radius, velocity, mass, buckling, stiffness, gravity, upright }: AutoMovieEngineMotionPlantedSpring.IProps = props;
  const length: number = Math.hypot(radius.forward, radius.up);
  const samples: AutoMovieEngineMotionPlantedSpring.ISample[] = [];
  if (radius.up <= 0 || mass <= 0 || buckling <= 0 || stiffness <= 0 || gravity < 0)
    return failure(
      "parameter", props,
      "the plant needs an elevated end and positive mass, load and stiffness",
      "Supply an elevated end, positive mass, buckling load and stiffness, and nonnegative gravity.",
    );

  const speed: number = Math.hypot(velocity.forward, velocity.up);
  const along: number =
    (velocity.forward * radius.forward + velocity.up * radius.up) / length;
  const kinetic: number = 0.5 * mass * speed * speed;
  const lost: number = speed === 0
    ? 0
    : Math.min(
        0.5 * mass * along * along,
        (buckling * buckling / (2 * stiffness)) * (along / speed) ** 2,
      );
  const kept: number = kinetic === 0
    ? 0
    : Math.sqrt(Math.max(0, 1 - lost / kinetic));
  let now: AutoMovieEngineMotionPlantedSpring.ISample = {
    time: 0,
    position: { ...radius },
    velocity: { forward: velocity.forward * kept, up: velocity.up * kept },
    acceleration: { forward: 0, up: 0 },
  };
  // Only this contact is integrated. Refuse if it persists for three seconds.
  for (let k: number = 1; k <= 300; ++k) {
    const chord: number = Math.hypot(now.position.forward, now.position.up);
    if (chord === 0)
      return failure("pivot", now, "the moving end reaches the pivot", "Adjust the plant or entry velocity to keep the end away from the pivot.");
    const outward: number =
      (buckling / mass) * (1 + 0.6 * Math.max(0, (length - chord) / length));
    now.acceleration = {
      forward: outward * (now.position.forward / chord),
      up: outward * (now.position.up / chord) - gravity,
    };
    samples.push(now);
    const next: AutoMovieEngineMotionPlantedSpring.ISample = advance(
      now,
      k * PLANTED_SPRING_STEP,
    );
    const reached: number = Math.hypot(next.position.forward, next.position.up);
    if (reached >= length) {
      if (k === 1)
        return failure("separation", next, "the plant carries the moving end away from the pivot", "Direct the entry velocity inward so the strut compresses.");
      const released: AutoMovieEngineMotionPlantedSpring.ISample = release(
        now,
        next,
        length,
        chord,
      );
      if (released.position.up <= 0)
        return failure("height", released, "the moving end falls to the pivot's height", "Raise the plant or change the entry velocity to keep the end above the pivot.");
      samples.push(released);
      return {
        success: true,
        value: preparePlantedSpringSwing(length, samples),
      };
    }
    if (next.position.up <= 0)
      return failure("height", next, "the moving end falls to the pivot's height", "Raise the plant or change the entry velocity to keep the end above the pivot.");
    const angle: number = Math.atan2(next.position.forward, next.position.up);
    const turning: number =
      next.position.up * next.velocity.forward - next.position.forward * next.velocity.up;
    if (turning <= 0 && angle < upright)
      return failure("reversal", next, "the loaded strut turns back before reaching its outgoing angle", "Adjust the entry velocity or supported load to reach the outgoing angle.");
    now = next;
  }
  samples.push(now);
  return failure("recoil", now, "the strut has not recoiled after three seconds", "Adjust the supported load, stiffness or entry velocity to produce a complete recoil.");

  function failure(
    cause: AutoMovieEngineMotionPlantedSpring.ICompressionError["cause"],
    value: AutoMovieEngineMotionPlantedSpring.IProps | AutoMovieEngineMotionPlantedSpring.ISample,
    reason: string,
    fix: string,
  ): IAutoMovieResult.IFailure<
    AutoMovieEngineMotionPlantedSpring.ISwing | null,
    AutoMovieEngineMotionPlantedSpring.ICompressionError
  > {
    return {
      success: false,
      value: samples.length >= 2 ? preparePlantedSpringSwing(length, samples) : null,
      errors: [{
        domain: "constraint",
        kind: cause === "parameter" ? "range" : "physics",
        severity: "error",
        cause,
        path: "$input",
        value,
        expected: "A compressive plant that returns to its unloaded length above the pivot.",
        reason,
        fix,
      }],
    };
  }
}
