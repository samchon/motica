import type {
  IAutoMovieIntegrateMotionTrajectory,
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionTrajectoryInterval,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineQuaternion as Quaternion } from "../../math/AutoMovieEngineQuaternion";
import { AutoMovieEngineVector3 as Vector } from "../../math/AutoMovieEngineVector3";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import type { IAutoMovieEngineKernelError } from "../../motion/IAutoMovieEngineKernelError";
import type { AutoMovieEnginePhysicalProp } from "../../physics/AutoMovieEnginePhysicalProp";
import { FILM_REFINEMENT_ANGLE } from "../film-tolerance/FILM_REFINEMENT_ANGLE";
import { integrateMotionTrajectoryStepImplementation } from "../motion-trajectory/integrateMotionTrajectoryStepImplementation";
import { integrateMotionTrajectoryDynamics } from "../motion-trajectory/integration/integrateMotionTrajectoryDynamics";
import { refuseKernel } from "../motion-validation/refuseKernel";
import { AIR_DENSITY } from "../physical-air/AIR_DENSITY";
import { STANDARD_GRAVITY } from "../physical-gravity/STANDARD_GRAVITY";
import { describeKernelRefusal } from "../validation-shared/describeKernelRefusal";
import { UP } from "../vectors/vector3/UP";
import { ZERO } from "../vectors/vector3/ZERO";
import type { IPhysicalPropFlutterAcceleration } from "./IPhysicalPropFlutterAcceleration";
import { PHYSICAL_PROP_FLUTTER_X } from "./PHYSICAL_PROP_FLUTTER_X";
import { PHYSICAL_PROP_FLUTTER_Z } from "./PHYSICAL_PROP_FLUTTER_Z";
import { derivativePhysicalPropFlutter } from "./derivativePhysicalPropFlutter";
import { holdPhysicalProp } from "./holdPhysicalProp";
import { preparePhysicalPropFlutterRate } from "./preparePhysicalPropFlutterRate";
import { readPhysicalPropFlutterRegime } from "./readPhysicalPropFlutterRegime";

/** Integrate free fall until the first rectangular cross-section touches ground. */
export function preparePhysicalPropFlutter(
  props: AutoMovieEnginePhysicalProp.IFlutter,
): AutoMovieEnginePhysicalProp.IFlutterResult {
  const { chord, thickness, density, start, ground, wind } = props;
  function refuse(
    refusal: IKernelRefusal<AutoMovieEnginePhysicalProp.RefusalKind>,
  ): IAutoMovieResult.IFailure<AutoMovieEnginePhysicalProp.IFlutterPreview, IAutoMovieEngineKernelError<AutoMovieEnginePhysicalProp.RefusalKind>> {
    const position: IAutoMovieVector3 = { ...props.from.position };
    const rotation: IAutoMovieQuaternion = { ...props.from.rotation };
    return {
      success: false,
      value: { type: "partial", start, end: start, instants: [], at: () => holdPhysicalProp(position, rotation) },
      errors: [{
        ...describeKernelRefusal(refusal),
        location: { filmTime: start, point: { ...position } },
      }],
    };
  }
  if (chord <= 0) return refuse(refuseKernel("size", "chord", chord, "give a positive chord"));
  if (thickness <= 0 || thickness >= chord)
    return refuse(refuseKernel(
      "size",
      "thickness",
      thickness,
      "give a positive thickness smaller than the chord",
    ));
  if (density <= AIR_DENSITY)
    return refuse(refuseKernel("size", "density", density, "give a plate denser than the air"));
  const rawSpan: IAutoMovieVector3 = Quaternion.rotateVector(
    props.from.rotation,
    PHYSICAL_PROP_FLUTTER_Z,
  );
  const spanTilt: number = Math.asin(Math.min(1, Math.abs(rawSpan.y))) / Quaternion.DEG2RAD;
  if (spanTilt > FILM_REFINEMENT_ANGLE)
    return refuse(refuseKernel(
      "tilt",
      "from.rotation",
      spanTilt,
      "start with the plate's local +Z span horizontal",
      {
        minimum: 0,
        maximum: FILM_REFINEMENT_ANGLE,
        unit: "deg",
      },
    ));
  const span: IAutoMovieVector3 = Vector.normalize(Vector.horizontal(rawSpan));
  const forward: IAutoMovieVector3 = Vector.cross(UP, span);
  const rawChord: IAutoMovieVector3 = Quaternion.rotateVector(
    props.from.rotation,
    PHYSICAL_PROP_FLUTTER_X,
  );
  const angle: number = Math.atan2(rawChord.y, Vector.dot(rawChord, forward));
  const origin: IAutoMovieVector3 = { ...props.from.position };
  const height: number = origin.y - ground;
  function clearance(y: number, pitch: number): number {
    return y - (chord * Math.abs(Math.sin(pitch)) + thickness * Math.abs(Math.cos(pitch))) / 2;
  }
  const gap: number = clearance(height, angle);
  if (gap <= 0)
    return refuse(refuseKernel("ground", "ground", ground, "start with the plate clear of the ground", {
      maximum: ground + gap,
      unit: "m",
    }));
  const alongSpan: number = Vector.dot(props.velocity, span);
  const alongChord: number = Vector.dot(props.velocity, forward);
  const vertical: number = props.velocity.y;
  const spin: number = props.spin * Quaternion.DEG2RAD;
  const yaw: IAutoMovieQuaternion = Quaternion.prepareAxisAngle(UP)(
    Math.atan2(span.x, span.z) / Quaternion.DEG2RAD,
  );
  const pitchFrame: (degrees: number) => IAutoMovieQuaternion = Quaternion.prepareAxisAngle(
    PHYSICAL_PROP_FLUTTER_Z,
  );
  function rotation(pitch: number): IAutoMovieQuaternion {
    return Quaternion.multiply(yaw, pitchFrame(pitch / Quaternion.DEG2RAD));
  }
  function position(t: number, x: number, y: number): IAutoMovieVector3 {
    const world: IAutoMovieVector3 = Vector.addScaled(
      Vector.addScaled(origin, forward, x),
      span,
      t * alongSpan,
    );
    world.y = ground + y;
    return world;
  }

  const gravity: number = STANDARD_GRAVITY;
  const weight: number = (density - AIR_DENSITY) * thickness * gravity;
  const terminal: number = Math.sqrt(weight / AIR_DENSITY);
  const rise: number = Math.max(0, vertical);
  const raised: number = height + rise ** 2 / (2 * gravity);
  // A wind callback can support the plate indefinitely. Bound the solve by
  // eight still-air descent estimates, including the initial ballistic rise.
  const horizon: number =
    8 * (rise / gravity + Math.sqrt(2 * raised / gravity) + raised / terminal);
  const referenceSpeed: number = Math.max(
    terminal,
    Math.hypot(alongChord, vertical),
  );
  const step: number = Math.min(
    integrateMotionTrajectoryStepImplementation(),
    chord / (20 * referenceSpeed),
    1 / (20 * Math.abs(spin)),
  );
  const acceleration: ReturnType<typeof preparePhysicalPropFlutterRate> =
    preparePhysicalPropFlutterRate(chord, thickness, density);
  const trajectory: IAutoMovieIntegrateMotionTrajectory.ITrajectory =
    integrateMotionTrajectoryDynamics({
      start: 0,
      end: horizon,
      h: step,
      x0: [0, height, alongChord, vertical, angle, spin],
      events: [
        {
          direction: "falling",
          g: (_t: number, x: readonly number[]): number =>
            clearance(x[1]!, x[4]!),
        },
      ],
      f: (t: number, x: readonly number[]): IAutoMovieIntegrateMotionTrajectory.IRate => {
        const weather: IAutoMovieVector3 =
          wind?.(position(t, x[0]!, x[1]!), start + t) ?? ZERO;
        const rate: IPhysicalPropFlutterAcceleration = acceleration(
          x[2]! - Vector.dot(weather, forward),
          x[3]! - weather.y,
          x[4]!,
          x[5]!,
        );
        return { dx: [x[2]!, x[3]!, rate.x, rate.y, x[5]!, rate.pitch] };
      },
    }).value;
  const duration: number = trajectory.end;
  const end: number = start + duration;
  const touch: readonly number[] = trajectory.at(duration).x;
  const initial: IAutoMovieQuaternion = rotation(angle);
  const interval: (t: number) => IAutoMovieMotionTrajectoryInterval = trajectory.interval!;
  const spanVelocity: IAutoMovieVector3 = Vector.scale(span, alongSpan);
  function velocity(x: number, y: number): IAutoMovieVector3 {
    const world: IAutoMovieVector3 = Vector.addScaled(spanVelocity, forward, x);
    world.y = y;
    return world;
  }
  function sampleAt(t: number): IAutoMovieMotionFrameSample {
    const elapsed: number = t - start;
    const x: number[] = trajectory.at(elapsed).x;
    const knot: IAutoMovieMotionTrajectoryInterval = interval(elapsed);
    // Differentiate the retained Hermite velocity. This keeps sampling
    // independent of the wind callback and consistent with the bake.
    const width: number = knot.end - knot.start;
    const u: number = (elapsed - knot.start) / width;
    return {
      transform: {
        position: position(elapsed, x[0]!, x[1]!),
        rotation: rotation(x[4]!),
      },
      velocity: velocity(x[2]!, x[3]!),
      acceleration: Vector.addScaled(
        { x: 0, y: derivativePhysicalPropFlutter(knot, 3, u, width), z: 0 },
        forward,
        derivativePhysicalPropFlutter(knot, 2, u, width),
      ),
      angularVelocity: Vector.scale(span, x[5]!),
    };
  }
  if (trajectory.stopped === undefined) {
    const final: IAutoMovieVector3 = position(duration, touch[0]!, touch[1]!);
    const rest: IAutoMovieQuaternion = rotation(touch[4]!);
    return {
      success: false,
      value: {
        type: "partial",
        start, end, instants: [],
        at: (t: number): IAutoMovieMotionFrameSample => t < start
          ? holdPhysicalProp(origin, initial)
          : t >= end ? holdPhysicalProp(final, rest) : sampleAt(t),
      },
      errors: [{
        ...describeKernelRefusal(refuseKernel(
          "interval", "wind", horizon,
          "use a drop and wind that bring the plate to ground within the solve window",
        )),
        location: { filmTime: end, point: { ...final } },
      }],
    };
  }
  const rest: IAutoMovieQuaternion = rotation(Math.round(touch[4]! / Math.PI) * Math.PI);
  const final: IAutoMovieVector3 = position(duration, touch[0]!, thickness / 2);
  return {
    success: true,
    value: {
      type: "landed",
      start, end, landing: end, rest: { ...rest },
      regime: readPhysicalPropFlutterRegime(trajectory, angle),
      instants: [{ time: end, label: "landing" }],
      at: (t: number): IAutoMovieMotionFrameSample => t < start
        ? holdPhysicalProp(origin, initial)
        : t >= end ? holdPhysicalProp(final, rest) : sampleAt(t),
    },
  };
}
