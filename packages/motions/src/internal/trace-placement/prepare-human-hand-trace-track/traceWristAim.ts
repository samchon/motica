import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3, IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import type { ITraceWristReading } from "./ITraceWristReading";
import type { ITraceWrist } from "./ITraceWrist";

/** Re-aim a key from its own nominal wrist, measuring the laid hand point. */
export function traceWristAim(
  from: IAutoMovieVector3,
  target: IAutoMovieVector3,
  tolerance: number,
  aim: (point: IAutoMovieVector3) => IAutoMovieResult<ITraceWristReading, IAutoMovieMotionError, null>,
): IAutoMovieResult<ITraceWrist, IAutoMovieMotionError, null> {
  let point: IAutoMovieVector3 = from;
  let closest: IAutoMovieVector3 = from;
  let reading: ITraceWristReading = from;
  let gap: number = Infinity;
  const warnings: IAutoMovieMotionError[] = [];
  function observe(candidate: IAutoMovieVector3): ReturnType<typeof aim> {
    const placed: ReturnType<typeof aim> = aim(candidate);
    if (!placed.success) return withContactWarnings(placed, { warnings });
    if (placed.warnings !== undefined) warnings.push(...placed.warnings);
    return placed;
  }
  // Same pass budget as the generic contact re-aim in fitHumanLimbContact.
  for (let pass: number = 0; pass < 16; ++pass) {
    const placed: ReturnType<typeof aim> = observe(point);
    if (!placed.success) return placed;
    const error: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(target, placed.value);
    const miss: number = AutoMovieEngineVector3.length(error);
    if (miss >= gap) break;
    closest = point;
    reading = placed.value;
    gap = miss;
    if (gap <= tolerance) break;
    point = AutoMovieEngineVector3.add(point, error);
  }
  // A projected wrist can rotate the lever as fast as a positional
  // correction moves it. If the unit-gain iteration stalls, use Newton's
  // local derivative of the same laid point. Accept only a decreasing miss.
  point = closest;
  for (let pass: number = 0; pass < 4 && gap > tolerance; ++pass) {
    // The current point is the best observation already made, including
    // the elbow chosen before the last derivative trial.
    const shown: IAutoMovieVector3 = reading;
    const error: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      target,
      shown,
    );
    const step: number = 8 * tolerance;
    const xDerivative: ReturnType<typeof aimDerivative> = aimDerivative("x");
    if (!xDerivative.success) return xDerivative;
    const x: IAutoMovieVector3 = xDerivative.value;
    const yDerivative: ReturnType<typeof aimDerivative> = aimDerivative("y");
    if (!yDerivative.success) return yDerivative;
    const y: IAutoMovieVector3 = yDerivative.value;
    const zDerivative: ReturnType<typeof aimDerivative> = aimDerivative("z");
    if (!zDerivative.success) return zDerivative;
    const z: IAutoMovieVector3 = zDerivative.value;
    const yz: IAutoMovieVector3 = AutoMovieEngineVector3.cross(y, z);
    const determinant: number = AutoMovieEngineVector3.dot(x, yz);
    if (Math.abs(determinant) < Math.sqrt(Number.EPSILON)) break;
    const update: IAutoMovieVector3 = {
      x: AutoMovieEngineVector3.dot(error, yz) / determinant,
      y: AutoMovieEngineVector3.dot(error, AutoMovieEngineVector3.cross(z, x)) / determinant,
      z: AutoMovieEngineVector3.dot(error, AutoMovieEngineVector3.cross(x, y)) / determinant,
    };
    const next: IAutoMovieVector3 = AutoMovieEngineVector3.add(point, update);
    const advanced: ReturnType<typeof aim> = observe(next);
    if (!advanced.success) return advanced;
    const miss: number = AutoMovieEngineVector3.distance(advanced.value, target);
    if (miss >= gap) break;
    point = next;
    reading = advanced.value;
    gap = miss;

    function aimDerivative(axis: keyof IAutoMovieVector3): IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
      const mapped: ReturnType<typeof aim> = observe({
        ...point,
        [axis]: point[axis] + step,
      });
      if (!mapped.success) return mapped;
      const moved: IAutoMovieVector3 = mapped.value;
      return { success: true, value: AutoMovieEngineVector3.scale(
        AutoMovieEngineVector3.subtract(moved, shown),
        1 / step,
      ) };
    }
  }
  return { success: true, value: { position: point, gap, reading },
    ...(warnings.length === 0 ? {} : { warnings }),
  };
}
