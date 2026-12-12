import type {
  IAutoMovieIntegrateMotionTrajectory,
  IAutoMovieMotionFrameSample,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieTrajectoryIntegrationError,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineQuaternion as Quaternion } from "../../math/AutoMovieEngineQuaternion";
import { AutoMovieEngineVector3 as Vector } from "../../math/AutoMovieEngineVector3";
import { FILM_REFINEMENT } from "../film-tolerance/FILM_REFINEMENT";
import { integrateMotionTrajectoryDynamics } from "../motion-trajectory/integration/integrateMotionTrajectoryDynamics";
import type { IPhysicalPropRollPhase } from "./IPhysicalPropRollPhase";
import type { IPhysicalPropRollRead } from "./IPhysicalPropRollRead";

/** Prepare a closed form for straight travel or dense output for a curved phase. */
export function preparePhysicalPropRollPhase(
  phase: IPhysicalPropRollPhase,
  duration: number,
): IAutoMovieResult<IPhysicalPropRollRead, IAutoMovieTrajectoryIntegrationError> {
  const { from, driver, pull, brake, coast, carry, spin } = phase;
  function admitted(
    at: IPhysicalPropRollRead["at"],
  ): IAutoMovieResult.ISuccess<IPhysicalPropRollRead, IAutoMovieTrajectoryIntegrationError> {
    return { success: true, value: { duration, at } };
  }
  if (duration === 0)
    return admitted((): IAutoMovieMotionFrameSample => ({
      transform: {
        position: { ...from.transform.position },
        rotation: { ...from.transform.rotation },
      },
      velocity: { ...from.velocity },
      acceleration: { ...from.acceleration },
      angularVelocity: { ...from.angularVelocity },
    }));
  function velocity(current: IAutoMovieVector3, t: number): IAutoMovieVector3 {
    return Vector.addScaled(
      Vector.addScaled(from.velocity, coast, t),
      Vector.subtract(current, driver),
      carry,
    );
  }
  const speed: number = Vector.length(driver);
  const straight: boolean =
    brake === 0 || Vector.length(Vector.cross(driver, pull)) === 0;
  const direction: IAutoMovieVector3 = Vector.normalize(
    speed === 0 ? pull : driver,
  );
  const along: number = Vector.dot(pull, direction);
  const change: number = speed === 0
    ? Math.max(0, along - brake)
    : along - brake;
  const straightRate: IAutoMovieVector3 =
    brake === 0 ? pull : Vector.scale(direction, change);
  const turn: number = along < -brake && change < 0
    ? -speed / change
    : Infinity;
  if (straight && turn > 0 && turn < duration && brake !== 0) {
    const first = preparePhysicalPropRollPhase(phase, turn);
    if (!first.success) return first;
    const second = preparePhysicalPropRollPhase(
        {
          ...phase,
          from: first.value.at(turn),
          driver: { x: 0, y: 0, z: 0 },
          spin: (v: IAutoMovieVector3, t: number): IAutoMovieVector3 =>
            spin(v, t + turn),
        },
        duration - turn,
      );
    return {
      ...second,
      value: {
        duration: turn + second.value.duration,
        at: (t: number): IAutoMovieMotionFrameSample =>
          t < turn ? first.value.at(t) : second.value.at(t - turn),
      },
    };
  }
  if (straight) {
    const acceleration: IAutoMovieVector3 = Vector.addScaled(
      coast,
      straightRate,
      carry,
    );
    const spinRate: IAutoMovieVector3 = Vector.subtract(
      spin(Vector.add(from.velocity, acceleration), 1),
      from.angularVelocity,
    );
    if (Vector.length(Vector.cross(from.angularVelocity, spinRate)) === 0) {
      const axis: IAutoMovieVector3 = Vector.normalize(
        Vector.length(from.angularVelocity) === 0
          ? spinRate
          : from.angularVelocity,
      );
      const angularSpeed: number = Vector.dot(from.angularVelocity, axis);
      const angularChange: number = Vector.dot(spinRate, axis);
      const rotate: (degrees: number) => IAutoMovieQuaternion =
        Quaternion.prepareAxisAngle(axis);
      const halfway: IAutoMovieVector3 = Vector.scale(acceleration, 0.5);
      return admitted((t: number): IAutoMovieMotionFrameSample => {
        const v: IAutoMovieVector3 = Vector.addScaled(
          from.velocity,
          acceleration,
          t,
        );
        const angle: number = (angularSpeed + angularChange * t / 2) * t;
        return {
          transform: {
            position: Vector.addScaled(
              from.transform.position,
              Vector.addScaled(from.velocity, halfway, t),
              t,
            ),
            rotation: Quaternion.multiply(
              rotate(angle / Quaternion.DEG2RAD),
              from.transform.rotation,
            ),
          },
          velocity: v,
          angularVelocity: spin(v, t),
          acceleration: { ...acceleration },
        };
      });
    }
  }

  function changeAt(current: IAutoMovieVector3): IAutoMovieVector3 {
    if (straight) return straightRate;
    return Vector.addScaled(pull, Vector.normalize(current), -brake);
  }
  const p: IAutoMovieVector3 = from.transform.position;
  const tolerance: number = FILM_REFINEMENT;
  const integrated =
    integrateMotionTrajectoryDynamics({
      start: 0,
      end: duration,
      x0: [p.x, p.y, p.z, driver.x, driver.y, driver.z],
      q0: from.transform.rotation,
      tolerance: { absolute: tolerance, relative: 0, blocks: [3, 3] },
      f: (
        t: number,
        x: readonly number[],
        q: IAutoMovieQuaternion | null,
      ): IAutoMovieIntegrateMotionTrajectory.IRate => {
        const current: IAutoMovieVector3 = { x: x[3]!, y: x[4]!, z: x[5]! };
        const v: IAutoMovieVector3 = velocity(current, t);
        const rate: IAutoMovieVector3 = changeAt(current);
        return {
          dx: [v.x, v.y, v.z, rate.x, rate.y, rate.z],
          w: Quaternion.rotateVector(Quaternion.inverse(q!), spin(v, t)),
        };
      },
    });
  const trajectory = integrated.value;
  function at(t: number): IAutoMovieMotionFrameSample {
    const time = Math.min(t, trajectory.end);
    const { x, q }: IAutoMovieIntegrateMotionTrajectory.IState = trajectory.at(
      time,
    );
    const current: IAutoMovieVector3 = { x: x[3]!, y: x[4]!, z: x[5]! };
    const v: IAutoMovieVector3 = velocity(current, time);
    return {
      transform: { position: { x: x[0]!, y: x[1]!, z: x[2]! }, rotation: q! },
      velocity: v,
      angularVelocity: spin(v, time),
      acceleration: Vector.addScaled(coast, changeAt(current), carry),
    };
  }
  return { ...integrated, value: { duration: trajectory.end, at } };
}
