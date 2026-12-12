import type {
  IAutoMovieMotionFrameSample,
  IAutoMovieResult,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineMath } from "../../math/AutoMovieEngineMath";
import { AutoMovieEngineQuaternion } from "../../math/AutoMovieEngineQuaternion";
import { AutoMovieEngineVector3 } from "../../math/AutoMovieEngineVector3";
import type { AutoMovieEngineMotionOrbit } from "../../motion/AutoMovieEngineMotionOrbit";
import type { IAutoMovieEngineMotionPlan } from "../../motion/IAutoMovieEngineMotionPlan";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import { refuseKernel } from "../motion-validation/refuseKernel";
import { copyOrbitalFrame as copyFrame } from "../orbit/copyOrbitalFrame";
import { holdOrbitalFrame as hold } from "../orbit/holdOrbitalFrame";
import type { IClohessyWiltshire } from "./IClohessyWiltshire";
import type { IDockingAttitude } from "./IDockingAttitude";
import { coastAcceleration } from "./coastAcceleration";
import { prepareClohessyWiltshire } from "./prepareClohessyWiltshire";
import { prepareCoastPosition } from "./prepareCoastPosition";
import { prepareDockingAttitude } from "./prepareDockingAttitude";
import { zero } from "./zero";

/**
 * Plans an approach to a docking port and a straight run along its axis.
 */
export function orbitDock(
  props: AutoMovieEngineMotionOrbit.IDocking,
):
  | IAutoMovieResult.ISuccess<IAutoMovieEngineMotionPlan, never>
  | IKernelRefusal<AutoMovieEngineMotionOrbit.RefusalKind> {
  const { start, corridorTime, end, rate, corridor, contact }: AutoMovieEngineMotionOrbit.IDocking =
    props;
  if (corridorTime <= start)
    return refuseKernel(
      "time",
      "corridorTime",
      corridorTime,
      "put corridor entry after departure",
      { minimum: start, unit: "s" },
    );
  if (end <= corridorTime)
    return refuseKernel(
      "time",
      "end",
      end,
      "put contact after corridor entry",
      { minimum: corridorTime, unit: "s" },
    );
  if (corridor <= 0)
    return refuseKernel(
      "corridor",
      "corridor",
      corridor,
      "give a positive corridor length",
      { minimum: 0, unit: "m" },
    );
  const inverseClose: number = 1 / (end - corridorTime);
  const maximumContact: number = 3 * corridor * inverseClose;
  if (contact <= 0 || contact > maximumContact)
    return refuseKernel(
      "corridor",
      "contact",
      contact,
      "choose a closing speed the cubic can reach without reversing",
      { minimum: 0, maximum: maximumContact, unit: "m/s" },
    );
  const length: number = AutoMovieEngineVector3.length(props.axis);
  if (length === 0)
    return refuseKernel(
      "corridor",
      "axis",
      length,
      "give the port a nonzero outward axis",
    );
  const axis: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    props.axis,
    1 / length,
  );
  const point: IAutoMovieVector3 = AutoMovieEngineVector3.copy(props.port);
  const entry: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    point,
    AutoMovieEngineVector3.scale(axis, corridor),
  );
  const origin: IAutoMovieVector3 = AutoMovieEngineVector3.copy(
    props.from.position,
  );
  const duration: number = corridorTime - start;
  const coefficients: (t: number) => IClohessyWiltshire =
    prepareClohessyWiltshire(rate);
  const transfer: IClohessyWiltshire = coefficients(duration);
  const baseline: IAutoMovieVector3 = prepareCoastPosition(
    origin,
    props.from.velocity,
  )(transfer);
  const miss: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    entry,
    baseline,
  );
  const impulse: number[] | null = AutoMovieEngineMath.solveLinearSystem(
    [
      [transfer.sine, 0, 0],
      [0, transfer.sine, transfer.coupling],
      [0, -transfer.coupling, transfer.ahead],
    ],
    [miss.x, miss.y, miss.z],
  );
  if (impulse === null)
    return refuseKernel(
      "time",
      "corridorTime",
      corridorTime,
      "choose a corridor second away from a singular orbital transfer",
    );
  const velocity: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    props.from.velocity,
    { x: impulse[0]!, y: impulse[1]!, z: impulse[2]! },
  );
  const coastPosition: (step: IClohessyWiltshire) => IAutoMovieVector3 =
    prepareCoastPosition(origin, velocity);
  const along: IAutoMovieVector3 = AutoMovieEngineVector3.scale(axis, -1);
  const reference: IAutoMovieVector3 =
    Math.abs(along.y) < 1 ? { x: 0, y: 1, z: 0 } : { x: 0, y: 0, z: 1 };
  const right: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
    AutoMovieEngineVector3.cross(reference, along),
  );
  const rotation: IAutoMovieQuaternion =
    AutoMovieEngineMath.quaternionFromBasis(
      right,
      AutoMovieEngineVector3.cross(along, right),
      along,
    );
  const attitude: (t: number) => IDockingAttitude = prepareDockingAttitude(
    props.attitude ?? rotation,
    rotation,
    1 / duration,
  );
  const rateSquared: number = rate * rate;
  const twiceRate: number = 2 * rate;
  const normalVelocity: number = -rateSquared * origin.x;
  const radialVelocity: number =
    3 * rateSquared * origin.y + twiceRate * velocity.z;
  const alongVelocity: number = -6 * rate * origin.y;
  const coriolis: number = -twiceRate * velocity.y;
  const closeSlope: number = contact / inverseClose;
  const b2: number = 3 * corridor - 2 * closeSlope;
  const b3: number = closeSlope - 2 * corridor;
  const v2: number = -2 * b2 * inverseClose;
  const v3: number = -3 * b3 * inverseClose;
  const a2: number = -v2 * inverseClose;
  const a3: number = -2 * v3 * inverseClose;
  const firstRotation: IAutoMovieQuaternion = AutoMovieEngineQuaternion.copy(
    props.attitude ?? rotation,
  );
  const initial: IAutoMovieMotionFrameSample = {
    transform: { position: origin, rotation: firstRotation },
    velocity,
    acceleration: coastAcceleration(origin, velocity, rateSquared, twiceRate),
    angularVelocity: zero(),
  };
  const firstClose: IAutoMovieMotionFrameSample = {
    transform: { position: entry, rotation },
    velocity: zero(),
    acceleration: AutoMovieEngineVector3.scale(axis, a2 + a3),
    angularVelocity: zero(),
  };
  const last: IAutoMovieMotionFrameSample = {
    transform: { position: point, rotation },
    velocity: AutoMovieEngineVector3.scale(axis, -contact),
    acceleration: AutoMovieEngineVector3.scale(axis, a2),
    angularVelocity: zero(),
  };
  return {
    success: true,
    value: {
      start,
      end,
      instants: [
        { time: corridorTime, label: "corridor" },
        { time: end, label: "contact" },
      ],
      at: (t: number): IAutoMovieMotionFrameSample => {
        if (t < start) return hold(origin, firstRotation);
        if (t === start) return copyFrame(initial);
        if (t < corridorTime) {
          const local: number = t - start;
          const step: IClohessyWiltshire = coefficients(local);
          const position: IAutoMovieVector3 = coastPosition(step);
          const currentVelocity: IAutoMovieVector3 = {
            x: normalVelocity * step.sine + velocity.x * step.cosine,
            y: radialVelocity * step.sine + velocity.y * step.cosine,
            z:
              alongVelocity * step.deficit +
              coriolis * step.sine +
              (4 * step.cosine - 3) * velocity.z,
          };
          const current: IDockingAttitude = attitude(local);
          return {
            transform: { position, rotation: current.rotation },
            velocity: currentVelocity,
            acceleration: coastAcceleration(
              position,
              currentVelocity,
              rateSquared,
              twiceRate,
            ),
            angularVelocity: current.angularVelocity,
          };
        }
        if (t === corridorTime) return copyFrame(firstClose);
        if (t === end) return copyFrame(last);
        if (t > end) return hold(point, rotation);
        const u: number = (end - t) * inverseClose;
        return {
          transform: {
            position: AutoMovieEngineVector3.add(
              point,
              AutoMovieEngineVector3.scale(
                axis,
                u * (closeSlope + u * (b2 + u * b3)),
              ),
            ),
            rotation: AutoMovieEngineQuaternion.copy(rotation),
          },
          velocity: AutoMovieEngineVector3.scale(
            axis,
            -contact + u * (v2 + u * v3),
          ),
          acceleration: AutoMovieEngineVector3.scale(axis, a2 + u * a3),
          angularVelocity: zero(),
        };
      },
    },
  };
}
