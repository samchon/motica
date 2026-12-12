import type {
  IAutoMovieMotionFrameSample,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineVector3 } from "../../math/AutoMovieEngineVector3";
import type { AutoMovieEngineMotionOrbit } from "../../motion/AutoMovieEngineMotionOrbit";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import { refuseKernel } from "../motion-validation/refuseKernel";
import { vectorOverflows } from "../motion-validation/vectorOverflows";
import { copyOrbitalFrame as copyFrame } from "../orbit/copyOrbitalFrame";
import { holdOrbitalFrame as hold } from "../orbit/holdOrbitalFrame";
import { DEG2RAD as DEGREE } from "../rotation/quaternion/DEG2RAD";
import type { IRange } from "./IRange";
import { landingClearanceSign } from "./landingClearanceSign";
import { polynomialRange } from "./polynomialRange";
import { squaredQuadratic } from "./squaredQuadratic";
import { thrustFrame } from "./thrustFrame";
import { zero } from "./zero";

/**
 * Plans a powered landing onto a pad.
 */
export function orbitLand(
  props: AutoMovieEngineMotionOrbit.ILanding,
):
  | IAutoMovieResult.ISuccess<AutoMovieEngineMotionOrbit.ILandingPlan, never>
  | IKernelRefusal<AutoMovieEngineMotionOrbit.RefusalKind> {
  const {
    start,
    touchdown: end,
    gravity,
    sink,
    minimum,
    maximum,
    tilt,
  }: AutoMovieEngineMotionOrbit.ILanding = props;
  if (end <= start)
    return refuseKernel(
      "time",
      "touchdown",
      end,
      "move touchdown after ignition",
      { minimum: start, unit: "s" },
    );
  if (sink < 0)
    return refuseKernel(
      "ground",
      "sink",
      sink,
      "give a downward touchdown speed",
      { minimum: 0, unit: "m/s" },
    );
  if (tilt <= 0 || tilt >= 90)
    return refuseKernel(
      "tilt",
      "tilt",
      tilt,
      "give a tilt strictly between 0 and 90 degrees",
      { minimum: 0, maximum: 90, unit: "°" },
    );
  const from: AutoMovieEngineMotionOrbit.IState = {
    position: AutoMovieEngineVector3.copy(props.from.position),
    velocity: AutoMovieEngineVector3.copy(props.from.velocity),
  };
  const pad: IAutoMovieVector3 = AutoMovieEngineVector3.copy(props.pad);
  const duration: number = end - start;
  const inverse: number = 1 / duration;
  const terminal: IAutoMovieVector3 = { x: 0, y: -sink, z: 0 };
  const b1: IAutoMovieVector3 = { x: 0, y: sink * duration, z: 0 };
  const offset: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    from.position,
    pad,
  );
  const displacement: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    offset,
    b1,
  );
  const slope: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    AutoMovieEngineVector3.scale(from.velocity, -duration),
    b1,
  );
  // Integrate Klumpp's quadratic in time-to-go with zero terminal acceleration.
  const b3: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    AutoMovieEngineVector3.scale(displacement, 4),
    slope,
  );
  const b4: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    slope,
    AutoMovieEngineVector3.scale(displacement, 3),
  );
  function precision(): IKernelRefusal<"precision"> {
    return refuseKernel(
      "precision",
      "touchdown",
      end,
      "choose a representable burn duration, displacement and thrust scale",
    );
  }

  if (vectorOverflows(b1) || vectorOverflows(b3) || vectorOverflows(b4))
    return precision();
  const clearance: number = landingClearanceSign(b1.y, b3.y, b4.y);
  if (offset.y <= 0 || clearance <= 0) {
    let lowest: number = Math.min(offset.y, 0);
    if (clearance < 0) {
      const height: IRange | null = polynomialRange([0, b1.y, 0, b3.y, b4.y]);
      if (height === null) return precision();
      lowest = Math.min(lowest, height.minimum);
    }
    return refuseKernel(
      "ground",
      "from",
      lowest,
      "raise the initial state or choose a different touchdown second",
      { minimum: 0, unit: "m" },
    );
  }

  const weight: IAutoMovieVector3 = { x: 0, y: gravity, z: 0 };
  const linear: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    b3,
    6 * inverse ** 2,
  );
  const quadratic: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    b4,
    12 * inverse ** 2,
  );
  const size: IRange | null = polynomialRange(
    squaredQuadratic(weight, linear, quadratic),
  );
  if (size === null) return precision();
  if (
    size.minimum < minimum ** 2 ||
    size.maximum > maximum ** 2 ||
    minimum < 0 ||
    maximum < minimum
  )
    return refuseKernel(
      "thrust",
      "touchdown",
      end,
      "choose a touchdown second that keeps thrust inside its limits",
    );
  const rise: IRange | null = polynomialRange([gravity, linear.y, quadratic.y]);
  const tangent: number = Math.tan(tilt * DEGREE);
  const horizontal: number[] = squaredQuadratic(
    zero(),
    { x: linear.x, y: 0, z: linear.z },
    { x: quadratic.x, y: 0, z: quadratic.z },
  );
  const cone: IRange | null = polynomialRange(
    squaredQuadratic(
      { x: 0, y: gravity * tangent, z: 0 },
      { x: 0, y: linear.y * tangent, z: 0 },
      { x: 0, y: quadratic.y * tangent, z: 0 },
    ).map((value: number, i: number): number => value - horizontal[i]!),
  );
  if (rise === null || cone === null) return precision();
  if (rise.minimum <= 0 || cone.minimum < 0)
    return refuseKernel(
      "tilt",
      "touchdown",
      end,
      "choose a touchdown second that keeps thrust inside the tilt cone",
    );

  const terminalJerk: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    linear,
    -inverse,
  );
  const jerkSlope: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    quadratic,
    -2 * inverse,
  );
  const v3: IAutoMovieVector3 = AutoMovieEngineVector3.scale(b3, -3 * inverse);
  const v4: IAutoMovieVector3 = AutoMovieEngineVector3.scale(b4, -4 * inverse);
  if (
    vectorOverflows(v3) ||
    vectorOverflows(v4) ||
    vectorOverflows(terminalJerk) ||
    vectorOverflows(jerkSlope)
  )
    return precision();

  function acceleration(u: number): IAutoMovieVector3 {
    return AutoMovieEngineVector3.scale(
      AutoMovieEngineVector3.add(
        linear,
        AutoMovieEngineVector3.scale(quadratic, u),
      ),
      u,
    );
  }
  function frame(
    u: number,
    position: IAutoMovieVector3,
    velocity: IAutoMovieVector3,
  ): IAutoMovieMotionFrameSample {
    const net: IAutoMovieVector3 = acceleration(u);
    const force: IAutoMovieVector3 = AutoMovieEngineVector3.add(weight, net);
    const derivative: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      terminalJerk,
      AutoMovieEngineVector3.scale(jerkSlope, u),
    );
    return {
      ...thrustFrame(position, force, derivative),
      velocity,
      acceleration: net,
    };
  }
  const first: IAutoMovieMotionFrameSample = frame(
    1,
    from.position,
    from.velocity,
  );
  const last: IAutoMovieMotionFrameSample = frame(0, pad, terminal);
  const initialThrust: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    weight,
    first.acceleration,
  );
  return {
    success: true,
    value: {
      start,
      end,
      instants: [
        { time: start, label: "ignition" },
        { time: end, label: "touchdown" },
      ],
      thrust: (t: number): IAutoMovieVector3 => {
        if (t < start || t > end) return zero();
        if (t === start) return AutoMovieEngineVector3.copy(initialThrust);
        if (t === end) return AutoMovieEngineVector3.copy(weight);
        return AutoMovieEngineVector3.add(
          weight,
          acceleration((end - t) * inverse),
        );
      },
      at: (t: number): IAutoMovieMotionFrameSample => {
        if (t < start) return hold(from.position, first.transform.rotation);
        if (t === start) return copyFrame(first);
        if (t === end) return copyFrame(last);
        if (t > end) return hold(pad, last.transform.rotation);
        const u: number = (end - t) * inverse;
        const u2: number = u * u;
        const position: IAutoMovieVector3 = AutoMovieEngineVector3.add(
          pad,
          AutoMovieEngineVector3.scale(
            AutoMovieEngineVector3.add(
              b1,
              AutoMovieEngineVector3.scale(
                AutoMovieEngineVector3.add(
                  b3,
                  AutoMovieEngineVector3.scale(b4, u),
                ),
                u2,
              ),
            ),
            u,
          ),
        );
        const velocity: IAutoMovieVector3 = AutoMovieEngineVector3.add(
          terminal,
          AutoMovieEngineVector3.scale(
            AutoMovieEngineVector3.add(v3, AutoMovieEngineVector3.scale(v4, u)),
            u2,
          ),
        );
        return frame(u, position, velocity);
      },
    },
  };
}
