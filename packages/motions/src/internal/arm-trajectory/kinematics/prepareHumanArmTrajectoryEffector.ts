import {
  AutoMovieEngineHingedArmSwivel,
  AutoMovieEngineHumanoidRestFrame,
  AutoMovieEngineKinematics,
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAngleRange,
  IAutoMovieAxisFrame,
  IAutoMovieHingedArmSwivel,
  IAutoMovieHingedChainGeometry,
  IAutoMovieMotionHumanArmClearance,
  IAutoMovieMotionHumanArmGeometry,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareDecodeHumanArm } from "../../arm-placement/prepareDecodeHumanArm";
import { prepareEncodeHumanArm } from "../../arm-placement/prepareEncodeHumanArm";
import { preparePlaceHumanArm } from "../../arm-placement/preparePlaceHumanArm";
import { prepareResolveHumanArmChain } from "../../arm-placement/prepareResolveHumanArmChain";
import { prepareSolveHumanArmShoulder } from "../../arm-placement/prepareSolveHumanArmShoulder";
import { DOWN } from "../../reference-frames/DOWN";
import { FORWARD } from "../../reference-frames/FORWARD";
import { prepareHumanArmTrajectoryDistal } from "../prepareHumanArmTrajectoryDistal";
import { prepareHumanArmTrajectoryLiftTurn } from "../solver/prepareHumanArmTrajectoryLiftTurn";
import type { IHumanArmTrajectoryEffectorEnd } from "./IHumanArmTrajectoryEffectorEnd";
import { prepareShoulderRadialPath } from "./prepareShoulderRadialPath";

/**
 * Prepare a shoulder-relative wrist arc or a straight material approach. A hand
 * on an attitude turns from its start to its end attitude over the path's
 * progress, starting once a hand low over a surface has lifted clear of it
 * (`HumanArmTrajectoryLiftTurn`). At each progress the hinge's two analytic
 * roots place the wrist. A free arm's swivel follows the endpoint bend near
 * each end and hangs toward gravity and back over the middle of the sweep.
 * The compiler admits the whole path against the existing geometry and ranges.
 * Parameter setup: The arm's unchanged rig and clinical domains.
 * Returns: The preparation of a path at the starting and the destination
 * shoulder-parent frame and arm coordinates and the hand-local offset of the
 * oriented contact point, when the goal specifies an attitude. It gives the
 * reader of the arm's projected coordinates at the ratio of the path and the
 * reference coordinates there, or no analytic result at that point.
 */
export function prepareHumanArmTrajectoryEffector(
  setup: IAutoMovieMotionHumanArmGeometry.ISetup,
): (
  from: IHumanArmTrajectoryEffectorEnd,
  to: IHumanArmTrajectoryEffectorEnd,
  contact?: IAutoMovieVector3,
) => (ratio: number, reference: readonly number[]) => number[] | undefined {
  const distal: ReturnType<typeof prepareHumanArmTrajectoryDistal> =
    prepareHumanArmTrajectoryDistal(setup);
  const hinge: IAutoMovieVector3 = setup.basis(
    setup.bones.lower,
    "arm transport hinge",
  ).flexion;
  const anatomical: IAutoMovieAngleRange | null | undefined =
    setup.constraint.lower?.flexion;
  const frame: IAutoMovieAxisFrame | undefined =
    AutoMovieEngineHumanoidRestFrame[setup.bones.lower]?.flexion;
  const sign: number = frame?.sign ?? 1;
  const neutral: number = frame?.neutral ?? 0;
  const rad: number = Math.PI / 180;
  const rigAngle: ReturnType<
    typeof AutoMovieEngineKinematics.prepareToRigAngle
  > = AutoMovieEngineKinematics.prepareToRigAngle(frame);
  const fromAngle: number | null = rigAngle(anatomical?.min ?? null);
  const toAngle: number | null = rigAngle(anatomical?.max ?? null);
  const flexion: IAutoMovieHingedChainGeometry["range"] =
    fromAngle === null || toAngle === null
      ? undefined
      : {
          min: Math.min(fromAngle, toAngle) * rad,
          max: Math.max(fromAngle, toAngle) * rad,
        };
  // The tolerance is the arm's length times the square root of machine
  // epsilon, the distance resolution after recovering a bend with acos.
  const precision: number =
    (AutoMovieEngineVector3.length(setup.rest.lower.translation) +
      AutoMovieEngineVector3.length(setup.rest.hand.translation)) *
    Math.sqrt(Number.EPSILON);
  const resolveAt: ReturnType<typeof prepareResolveHumanArmChain> =
    prepareResolveHumanArmChain(setup);
  const place: ReturnType<typeof preparePlaceHumanArm> =
    preparePlaceHumanArm(setup);
  const decode: ReturnType<typeof prepareDecodeHumanArm> =
    prepareDecodeHumanArm(setup);
  const encode: ReturnType<typeof prepareEncodeHumanArm> =
    prepareEncodeHumanArm(setup);
  const shoulderOf: ReturnType<typeof prepareSolveHumanArmShoulder> =
    prepareSolveHumanArmShoulder(setup);
  // The arm's chain, whose root is each path's start shoulder.
  const swivel: ReturnType<typeof AutoMovieEngineHingedArmSwivel.prepare> =
    AutoMovieEngineHingedArmSwivel.prepare({
      midOffset: setup.rest.lower.translation,
      midRest: setup.rest.lower.rotation,
      endOffset: setup.rest.hand.translation,
      hinge,
    });
  return (
    from: IHumanArmTrajectoryEffectorEnd,
    to: IHumanArmTrajectoryEffectorEnd,
    contact?: IAutoMovieVector3,
  ): ((ratio: number, reference: readonly number[]) => number[] | undefined) => {
    const resolve: ReturnType<typeof resolveAt> = resolveAt(from.frame);
    const start: Chain = resolve(from.coordinates);
    const finish: Chain = resolveAt(to.frame)(to.coordinates);
    const carryTurn = AutoMovieEngineQuaternion.multiply(
      from.frame.parent.rotation,
      AutoMovieEngineQuaternion.inverse(to.frame.parent.rotation),
    );
    const away: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      AutoMovieEngineQuaternion.inverse(to.frame.parent.rotation),
      AutoMovieEngineVector3.subtract(finish.wrist, to.frame.parent.position),
    );
    const end: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      from.frame.parent.position,
      AutoMovieEngineQuaternion.rotateVector(from.frame.parent.rotation, away),
    );
    const rotation: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
      carryTurn,
      finish.hand,
    );
    const startPoint: IAutoMovieVector3 =
      contact === undefined
        ? start.wrist
        : AutoMovieEngineVector3.add(
            start.wrist,
            AutoMovieEngineQuaternion.rotateVector(start.hand, contact),
          );
    const endPoint: IAutoMovieVector3 =
      contact === undefined
        ? end
        : AutoMovieEngineVector3.add(
            end,
            AutoMovieEngineQuaternion.rotateVector(rotation, contact),
          );
    const restRotation = AutoMovieEngineQuaternion.multiply(
      from.frame.parent.rotation,
      setup.rest.upper.rotation,
    );
    const source: IAutoMovieHingedArmSwivel.IPrepared = swivel({
      worldPosition: start.shoulder,
      worldRotation: restRotation,
    });
    const ahead = AutoMovieEngineQuaternion.rotateVector(from.frame.parent.rotation, FORWARD);
    const pole = AutoMovieEngineVector3.subtract(DOWN, ahead);
    const radial = contact === undefined ? prepareShoulderRadialPath(
      AutoMovieEngineVector3.subtract(start.wrist, start.shoulder),
      AutoMovieEngineQuaternion.rotateVector(carryTurn, AutoMovieEngineVector3.subtract(finish.wrist, finish.shoulder)),
      ahead,
    ) : undefined;
    const line: (ratio: number) => IAutoMovieVector3 = radial === undefined
      ? AutoMovieEngineVector3.prepareLerp(startPoint, endPoint)
      : (ratio: number): IAutoMovieVector3 => AutoMovieEngineVector3.add(start.shoulder, radial(ratio));
    const swing: ((ratio: number) => IAutoMovieQuaternion) | undefined =
      contact === undefined
        ? undefined
        : AutoMovieEngineQuaternion.prepareSlerp(start.hand, rotation);

    // A hand that starts low over a surface turns only once the path has
    // lifted it clear (`HumanArmTrajectoryLiftTurn`), the turn then made over
    // the rest of the path.
    const lifted: number =
      contact === undefined
        ? 0
        : prepareHumanArmTrajectoryLiftTurn(from.frame)(
            place(from.frame)(from.coordinates),
            startPoint,
            endPoint,
          );
    return (
      ratio: number,
      reference: readonly number[],
    ): number[] | undefined => {
      const hand: IAutoMovieQuaternion | undefined =
        swing === undefined
          ? undefined
          : swing(Math.max(0, (ratio - lifted) / (1 - lifted)));
      const point: IAutoMovieVector3 = line(ratio);
      const wrist: IAutoMovieVector3 =
        contact === undefined || hand === undefined
          ? point
          : AutoMovieEngineVector3.subtract(
              point,
              AutoMovieEngineQuaternion.rotateVector(hand, contact),
            );
      const target: IAutoMovieHingedArmSwivel.IPreparedTarget = source.target(
        wrist,
        flexion,
      );
      const wanted: IAutoMovieQuaternion = shoulderOf(reference);

      // The branch kept is the one nearest the reference among those whose
      // pose passes the checks below, the first on a tie: the branches are
      // tried nearest first, in their order on a tie, and the first that
      // passes is that one, so a farther branch is never posed for nothing.
      const reached: IReached[] = [];
      for (const branch of target.branches() ?? []) {
        if (branch.shortfall > precision) continue;
        const turn: IAutoMovieHingedArmSwivel.IHarmonic | undefined =
          target.harmonic?.(branch.theta);
        if (turn === undefined) continue;
        const cos: number = dot(wanted, turn.cosine);
        const sin: number = dot(wanted, turn.sine);
        reached.push({
          theta: branch.theta,
          turn,
          cos,
          sin,
          match: Math.hypot(cos, sin),
        });
      }
      reached.sort((p: IReached, q: IReached): number => q.match - p.match);
      for (const root of reached) {
        const pose = root.turn.pose();
        const match = (2 * Math.atan2(root.sin, root.cos)) / rad;
        const axis = AutoMovieEngineVector3.normalize(AutoMovieEngineVector3.subtract(wrist, start.shoulder));
        const around = radial === undefined ? match : hangingSwivel(
          axis,
          AutoMovieEngineQuaternion.rotateVector(
            AutoMovieEngineQuaternion.multiply(restRotation, pose(match).upper),
            setup.rest.lower.translation,
          ),
          pole,
          match,
          4 * ratio * (1 - ratio),
          precision,
        );
        const upper: IAutoMovieQuaternion = pose(around).upper;
        const arm: IAutoMovieMotionHumanArmClearance.IArm = decode(
          reference,
          upper,
        );
        const c: number[] = encode({
          ...arm,
          lower: [
            (root.theta / rad) * sign + neutral,
            arm.lower[1],
            arm.lower[2],
          ],
        });
        if (!c.every(Number.isFinite)) continue;
        const placed: Chain = resolve(c);
        if (!(AutoMovieEngineVector3.distance(placed.wrist, wrist) <= precision))
          continue;
        if (hand === undefined) return c;
        const turned: number[] = distal(placed.upper, hand, c);
        if (!turned.every(Number.isFinite)) continue;
        const shown: Chain = resolve(turned);
        if (
          !(1 - Math.abs(dot(hand, shown.hand)) <= Math.sqrt(Number.EPSILON)) ||
          !(AutoMovieEngineVector3.distance(shown.wrist, wrist) <= precision)
        )
          continue;
        return turned;
      }
      return undefined;
    };
  };
}

/** Turn the elbow circle toward the pole, keeping the bend at full extension. */
function hangingSwivel(
  axis: IAutoMovieVector3,
  elbow: IAutoMovieVector3,
  pole: IAutoMovieVector3,
  match: number,
  weight: number,
  precision: number,
): number {
  const across = AutoMovieEngineVector3.cross(axis, elbow);
  const desired = AutoMovieEngineVector3.cross(axis, pole);
  if (AutoMovieEngineVector3.length(across) <= precision ||
      AutoMovieEngineVector3.length(desired) <= Number.EPSILON) return match;
  const delta = Math.atan2(
    AutoMovieEngineVector3.dot(axis, AutoMovieEngineVector3.cross(across, desired)),
    AutoMovieEngineVector3.dot(across, desired),
  ) * 180 / Math.PI;
  return match + weight * AutoMovieEngineMath.shortestDegrees(delta);
}

/**
 * Inner product of unit quaternions or their half-angle coefficients.
 */
function dot(a: IAutoMovieQuaternion, b: IAutoMovieQuaternion): number {
  return a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w;
}

/**
 * A hinge root that reaches the wrist, read against the reference shoulder.
 */
interface IReached {
  /**
   * The root's hinge flexion, radians.
   */
  theta: number;

  /**
   * Its shoulder swivel harmonic.
   */
  turn: IAutoMovieHingedArmSwivel.IHarmonic;

  /**
   * The reference shoulder's dot with the harmonic's cosine coefficient.
   */
  cos: number;

  /**
   * The reference shoulder's dot with the harmonic's sine coefficient.
   */
  sin: number;

  /**
   * How near the reference the root's best swivel comes: the two dots' norm.
   */
  match: number;
}

/**
 * The geometry of an arm before placing any collision probes.
 */
type Chain = ReturnType<ReturnType<ReturnType<typeof prepareResolveHumanArmChain>>>;
