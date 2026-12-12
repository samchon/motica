import type {
  IAutoMovieIntegrateMotionTrajectory,
  IAutoMovieMotionFrameSample,
  IAutoMovieResult,
  IAutoMovieMotionTrajectory,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import type { AutoMovieEnginePhysicalProp } from "../../physics/AutoMovieEnginePhysicalProp";
import { FILM_REFINEMENT } from "../film-tolerance/FILM_REFINEMENT";
import { integrateMotionTrajectoryDynamics } from "../motion-trajectory/integration/integrateMotionTrajectoryDynamics";
import { refuseKernel } from "../motion-validation/refuseKernel";
import { GRAVITY_DOWN } from "../physical-gravity/GRAVITY_DOWN";
import { STANDARD_GRAVITY } from "../physical-gravity/STANDARD_GRAVITY";
import { addScaled, dot, length, normalize, scale } from "../vectors/vector3";
import type { IPhysicalPropSlideSegment } from "./IPhysicalPropSlideSegment";
import { holdPhysicalProp } from "./holdPhysicalProp";
import { motionPhysicalPropSlide } from "./motionPhysicalPropSlide";
import { placePhysicalPropSlide } from "./placePhysicalPropSlide";
import { preparePhysicalPropSlideParabola } from "./preparePhysicalPropSlideParabola";
import { prepareSlideRate } from "./prepareSlideRate";
import { slideAtRest } from "./slideAtRest";

/** Admit, plan and hold a prop's translation on its support plane. */
export function preparePhysicalPropSlide(
  props: AutoMovieEnginePhysicalProp.ISlide,
):
  | IAutoMovieResult.ISuccess<AutoMovieEnginePhysicalProp.ISlidePlan, never>
  | IKernelRefusal<AutoMovieEnginePhysicalProp.RefusalKind> {
  const { surface, start, end, from } = props;
  if (end <= start)
    return refuseKernel(
      "interval",
      "end",
      end,
      "give an end second after the start",
    );
  if (surface.friction < 0)
    return refuseKernel(
      "surface",
      "surface.friction",
      surface.friction,
      "raise the friction to 0",
      { minimum: 0, unit: "" },
    );
  const normal: IAutoMovieVector3 = normalize(surface.normal);
  const support: number = -dot(GRAVITY_DOWN, normal);
  if (support <= 0)
    return refuseKernel(
      "surface",
      "surface.normal",
      normal.y,
      "turn the surface's normal upward so gravity presses the prop on it",
      { minimum: 0, unit: "" },
    );
  // A normal speed that carries the prop off the plane by more than the
  // film's position refinement over the window leaves the surface.
  const requestedDuration: number = end - start;
  const across: number = dot(props.velocity, normal);
  const admitted: number =
    FILM_REFINEMENT / requestedDuration;
  if (Math.abs(across) > admitted)
    return refuseKernel(
      "leaving",
      "velocity",
      across,
      "use a velocity along the surface",
      { minimum: -admitted, maximum: admitted, unit: "m/s" },
    );
  const velocity: IAutoMovieVector3 = addScaled(
    props.velocity,
    normal,
    -across,
  );
  const position: IAutoMovieVector3 = { ...from.position };
  const rotation: IAutoMovieQuaternion = { ...from.rotation };
  const initial: () => IAutoMovieMotionFrameSample = (): IAutoMovieMotionFrameSample =>
    holdPhysicalProp(position, rotation);
  // The horizontal projection of the normal points downhill. Constructing
  // its vertical component from sin(theta) avoids subtracting nearly equal
  // gravity components on a shallow grade.
  const sine: number = Math.hypot(normal.x, normal.z);
  const pull: number = STANDARD_GRAVITY * sine;
  const grip: number = surface.friction * support;
  // Compute balance from the authored grade. Separately rounded gravity
  // components can turn an exactly balanced slope into a slow drift.
  const grade: number =
    Math.hypot(surface.normal.x, surface.normal.z) / surface.normal.y;
  const braking: number =
    grade === Infinity ? grip - pull : support * (surface.friction - grade);
  const downhill: IAutoMovieVector3 = {
    x: support * normal.x,
    y: -pull * sine,
    z: support * normal.z,
  };
  const speed: number = length(velocity);
  if ((speed === 0 && braking >= 0) || grip === Infinity)
    return slideAtRest(start, initial);

  let stopAfter: number = Infinity;
  let turnAfter: number | undefined;
  let interval: AutoMovieEnginePhysicalProp.ISlidePlan["interval"];
  let movingDuration: number = requestedDuration;
  let moving: IPhysicalPropSlideSegment;
  // A cross-slope component is horizontal and perpendicular to the normal.
  // The determinant is invariant under the normal projection of velocity.
  // Use the unit normal so an authored scale cannot overflow both products.
  const straight: boolean =
    props.velocity.x * normal.z === props.velocity.z * normal.x;
  if (grip === 0) {
    moving = preparePhysicalPropSlideParabola(0, position, velocity, downhill, rotation);
    if (straight && dot(velocity, downhill) < 0) {
      const turn: number = speed / pull;
      if (turn <= movingDuration && turn < Infinity) turnAfter = turn;
    }
  } else if (straight || speed === 0) {
    const uphill: boolean =
      dot(velocity, downhill) < 0;
    const change: number = uphill ? -pull - grip : -braking;
    const direction: IAutoMovieVector3 =
      speed === 0
        ? normalize(downhill)
        : {
            x: velocity.x / speed,
            y: velocity.y / speed,
            z: velocity.z / speed,
          };
    const acceleration: IAutoMovieVector3 = scale(direction, change);
    moving = preparePhysicalPropSlideParabola(
      0,
      position,
      velocity,
      acceleration,
      rotation,
    );
    if (change < 0) {
      const turn: number = speed / -change;
      if (braking >= 0 && turn < Infinity) {
        stopAfter = turn;
        movingDuration = turn;
      } else if (turn <= movingDuration && turn < Infinity) {
        // The uphill velocity reaches zero. Gravity overcomes static
        // friction, so the second parabola starts downhill at zero speed.
        turnAfter = turn;
        const ascend: IPhysicalPropSlideSegment = moving;
        const descend: IPhysicalPropSlideSegment = preparePhysicalPropSlideParabola(
          turn,
          ascend.position(turn),
          { x: 0, y: 0, z: 0 },
          scale(direction, braking),
          rotation,
        );
        const segment = (t: number): IPhysicalPropSlideSegment =>
          t < turn ? ascend : descend;
        moving = {
          position: (t: number): IAutoMovieVector3 => segment(t).position(t),
          at: (t: number): IAutoMovieMotionFrameSample => segment(t).at(t),
        };
      }
    }
  } else {
    // Equation (20) in arXiv:1106.2247v1 gives an elapsed stop second.
    // Compute it directly so the solve never has to detect zero speed.
    if (braking > 0) {
      stopAfter =
        (speed + dot(downhill, velocity) / grip) /
        (braking * (1 + pull / grip));
      if (stopAfter < Infinity) movingDuration = stopAfter;
    }
    if (movingDuration === 0) return slideAtRest(start, initial);
    const rate: ReturnType<typeof prepareSlideRate> = prepareSlideRate(
      downhill,
      grip,
    );
    const trajectory: IAutoMovieIntegrateMotionTrajectory.ITrajectory =
      integrateMotionTrajectoryDynamics({
        f: rate,
        x0: [
          position.x,
          position.y,
          position.z,
          velocity.x,
          velocity.y,
          velocity.z,
        ],
        start: 0,
        end: movingDuration,
      }).value;
    interval = trajectory.interval;
    moving = {
      position: (t: number): IAutoMovieVector3 => placePhysicalPropSlide(trajectory.at(t).x),
      at: (t: number): IAutoMovieMotionFrameSample => {
        const x: number[] = trajectory.at(t).x;
        return {
          transform: { position: placePhysicalPropSlide(x), rotation: { ...rotation } },
          velocity: motionPhysicalPropSlide(x),
          angularVelocity: { x: 0, y: 0, z: 0 },
          acceleration: motionPhysicalPropSlide(rate(t, x).dx),
        };
      },
    };
  }

  const settled: boolean = stopAfter < Infinity;
  const last: number = settled ? start + stopAfter : end;
  const resting: IAutoMovieVector3 = moving.position(movingDuration);
  const final: () => IAutoMovieMotionFrameSample = (): IAutoMovieMotionFrameSample =>
    holdPhysicalProp(resting, rotation);
  const instants: IAutoMovieMotionTrajectory.IPlanInstant[] =
    settled ? [{ time: last, label: "rest" }] : [];
  return {
    success: true,
    value: {
      start,
      end: last,
      rest: settled ? last : Infinity,
      ...(turnAfter === undefined ? {} : { turn: start + turnAfter }),
      ...(interval === undefined ? {} : { interval }),
      instants,
      at: (t: number): IAutoMovieMotionFrameSample => {
        if (t <= start) return initial();
        if (t >= last) return final();
        return moving.at(t - start);
      },
    },
  };
}
