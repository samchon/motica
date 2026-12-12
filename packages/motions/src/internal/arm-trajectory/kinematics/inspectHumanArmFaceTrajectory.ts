import {
  AutoMovieEngineMotionBound,
  AutoMovieEngineRomTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { prepareEncodeHumanArm } from "../../arm-placement/prepareEncodeHumanArm";
import { prepareHumanArmChart } from "../../arm-placement/prepareHumanArmChart";
import { prepareResolveHumanArmChain } from "../../arm-placement/prepareResolveHumanArmChain";
import { HUMAN_ARM_TRAJECTORY_TOLERANCE } from "../../body-kinematics/HUMAN_ARM_TRAJECTORY_TOLERANCE";
import { preparePad as humanArmTrajectoryPairsPreparePad } from "../human-arm-trajectory-pairs/preparePad";
import type {
  IAdmittedHumanArmTrajectory,
} from "../solver/IAdmittedHumanArmTrajectory";
import type {
  IHumanArmTrajectoryKnotRates,
} from "../timing/IHumanArmTrajectoryKnotRates";
import { HUMAN_ARM_CHART_SCALE } from "./HUMAN_ARM_CHART_SCALE";
import type { IUncertain as IIInspectionUncertain } from "./i-inspection/IUncertain";

/**
 * Inspect a fixed-parent arm's placed tool face against its active contact.
 * The Bernstein rate bounds of the played quintics bound the face's speed by
 * the links' lever arms (Zhang et al. 2007, SIGGRAPH, section 6). Adding the
 * target's analytic speed bounds the residual. Subdivide only when the end
 * errors and that bound leave an interval undecided.
 */
export function inspectHumanArmFaceTrajectory(props: IFaceTrajectory): IInspection {
  const { trajectory, rates, ready, recover, contact, target, targetSpeed } = props;
  const { context, x } = trajectory.read;
  const { times } = context;
  const setup = context.setups[0]!;
  const frames = context.frames[0]!;
  const first = times.indexOf(ready);
  const last = times.indexOf(recover);
  if (first < 0 || last <= first)
    return { misses: [], uncertain: { time: ready } };
  const frame = frames[first]!;
  const lower = setup.constraint.lower;
  const hand = setup.constraint.hand;
  if (
    [lower, hand].some((joint) =>
      [
        joint?.swingDeg,
        joint?.swingTwist,
        joint?.abductionFlexed,
        joint?.twistFlexed,
      ].some((limit) => (limit ?? null) !== null),
    )
  )
    return { misses: [], unsupported: true };

  const q = x[0]!;
  const velocities = rates.velocities[0]!;
  const accelerations = rates.accelerations[0]!;
  const played = trajectory.trajectories[0]!;
  const upperLength = AutoMovieEngineVector3.length(
    setup.rest.lower.translation,
  );
  const lowerLength = AutoMovieEngineVector3.length(
    setup.rest.hand.translation,
  );
  const faceLength = AutoMovieEngineVector3.length(contact);
  const levers = [
    upperLength + lowerLength + faceLength,
    lowerLength + faceLength,
    faceLength,
  ];
  const radians = Math.PI / 180;
  // The planning chart's own boundary bounds its swing rate.
  const chart = prepareHumanArmChart(setup);
  const table = chart.table;
  const radius = chart.greatest * radians;
  const ray = (2 * Math.PI) / table.length;
  let steepest = 0;
  for (let i = 0; i < table.length; ++i)
    steepest = Math.max(
      steepest,
      (Math.abs(table[i]! - table[(i + 1) % table.length]!) * radians) / ray,
    );
  // For the swing vector r(azimuth) q, |q d(azimuth)| <= |dq|.
  const swingRate = (radius + steepest) / HUMAN_ARM_CHART_SCALE;
  const resolution = AutoMovieEngineRomTolerance * radians * levers[0]!;
  const tolerance = HUMAN_ARM_TRAJECTORY_TOLERANCE / 1000;
  const misses: number[] = [];
  let uncertain: IInspection["uncertain"];

  const resolve = prepareResolveHumanArmChain(setup)(frame);
  const encode = prepareEncodeHumanArm(setup);
  const pad = humanArmTrajectoryPairsPreparePad(contact);
  function error(t: number): number {
    const arm = resolve(encode(played(t)));
    return AutoMovieEngineVector3.distance(pad(arm), target(t));
  }
  let left = error(ready);
  for (let i = first; i < last; ++i) {
    const start = times[i]!;
    const end = times[i + 1]!;
    const at = frames[i + 1]!;
    if (
      !same(at.parent.position, frame.parent.position) ||
      !same(at.parent.rotation, frame.parent.rotation) ||
      at.parent.rotation.w !== frame.parent.rotation.w ||
      (at.shoulder === undefined
        ? frame.shoulder !== undefined
        : frame.shoulder === undefined || !same(at.shoulder, frame.shoulder))
    )
      return { misses: [], unsupported: true };

    const width = end - start;
    function rate(low: number, high: number): number {
      return AutoMovieEngineMotionBound.quinticHermiteSpeed(
        q[i]!.slice(low, high),
        velocities[i]!.slice(low, high),
        accelerations[i]!.slice(low, high),
        q[i + 1]!.slice(low, high),
        velocities[i + 1]!.slice(low, high),
        accelerations[i + 1]!.slice(low, high),
        width,
      );
    }
    const swing = rate(0, 2);
    // The radius chart's numerical azimuth convention at its centre cannot
    // enter a moving span certified with this bound.
    const closest = Math.hypot(q[i]![0]!, q[i]![1]!) - swing * width;
    if (
      swing !== 0 &&
      (closest * radius) / HUMAN_ARM_CHART_SCALE <=
        AutoMovieEngineRomTolerance * radians
    )
      return { misses: [], unsupported: true };
    const speed = AutoMovieEngineMotionBound.chainSpeed(
      targetSpeed,
      [
        swingRate * swing + radians * rate(2, 3),
        Math.sqrt(3) * radians * rate(3, 6),
        Math.sqrt(3) * radians * rate(6, 9),
      ],
      levers,
    );
    if (speed === undefined) return { misses: [], unsupported: true };
    const right = error(end);
    if (left > tolerance || right > tolerance)
      return {
        misses: [],
        uncertain:
          left > tolerance
            ? { time: start, metres: left }
            : { time: end, metres: right },
      };
    const pending: IInterval[] = [{ start, end, left, right }];
    left = right;
    while (pending.length !== 0) {
      const interval = pending.pop()!;
      const a = interval.start;
      const b = interval.end;
      const travel = speed * (b - a);
      // The smaller of the two endpoint Lipschitz cones bounds the error.
      if (
        Math.max(
          interval.left,
          interval.right,
          (interval.left + interval.right + travel) / 2,
        ) <= tolerance
      )
        continue;
      const time = a + (b - a) / 2;
      if (a >= time || time >= b) {
        uncertain = uncertain ?? { time: a };
        continue;
      }
      const metres = error(time);
      if (metres > tolerance) {
        if (targetSpeed * Math.min(time - start, end - time) > resolution)
          misses.push(time);
        else uncertain = uncertain ?? { time, metres };
        break;
      }
      // An undecided span as short as the rig can resolve cannot certify.
      if (travel <= resolution) {
        uncertain = uncertain ?? { time };
        continue;
      }
      pending.push(
        { start: time, end: b, left: metres, right: interval.right },
        { start: a, end: time, left: interval.left, right: metres },
      );
    }
  }
  return { misses, ...(uncertain === undefined ? {} : { uncertain }) };
}

interface IFaceTrajectory {
  trajectory: IAdmittedHumanArmTrajectory;
  rates: IHumanArmTrajectoryKnotRates;
  ready: number;
  recover: number;
  contact: IAutoMovieVector3;
  target(t: number): IAutoMovieVector3;
  targetSpeed: number;
}

/**
 * An unchanged trajectory is certified when both records are empty.
 */
interface IInspection {
  misses: number[];
  uncertain?: IIInspectionUncertain;
  unsupported?: true;
}

interface IInterval {
  start: number;
  end: number;
  left: number;
  right: number;
}

function same(a: IAutoMovieVector3, b: IAutoMovieVector3): boolean {
  return a.x === b.x && a.y === b.y && a.z === b.z;
}
