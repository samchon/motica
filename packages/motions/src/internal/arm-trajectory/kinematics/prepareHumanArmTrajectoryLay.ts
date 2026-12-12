import {
  AutoMovieEngineMotionSampling,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanArmGeometry,
  IAutoMovieVector3,
} from "@automovie/interface";

import { preparePlaceHumanArm } from "../../arm-placement/preparePlaceHumanArm";
import type { IHumanArmTrajectoryDetour } from "../clearance/IHumanArmTrajectoryDetour";
import { prepareHumanArmDetourWeight } from "../clearance/prepareHumanArmDetourWeight";
import type { ISite as IHumanArmTrajectoryModelSite } from "../human-arm-trajectory-model/ISite";
import { UNIT as HUMAN_ARM_TRAJECTORY_MODEL_UNIT } from "../human-arm-trajectory-model/UNIT";
import { prepareRanged as humanArmTrajectoryModelPrepareRanged } from "../human-arm-trajectory-model/prepareRanged";
import {
  prepareHumanArmTrajectoryBridge,
} from "../solver/prepareHumanArmTrajectoryBridge";
import { HUMAN_ARM_TRAJECTORY_SPEED } from "../timing/HUMAN_ARM_TRAJECTORY_SPEED";
import type {
  IHumanArmTrajectoryLayScope,
} from "./IHumanArmTrajectoryLayScope";
import type {
  IHumanArmTrajectoryLayTransport,
} from "./IHumanArmTrajectoryLayTransport";
import {
  prepareHumanArmTrajectoryEffector,
} from "./prepareHumanArmTrajectoryEffector";

/**
 * One transport of a laid trajectory between two waypoints already laid
 * (`prepareAdmittedHumanArmTrajectory`), on the blend of its ends and the detours
 * laid on it (`prepareHumanArmTrajectoryDetour`): the arcs are read on the base of its
 * first waypoint, the arms' own travel. The pace is the law's own on the
 * transport: `UNIT` times its straight arc (no detour) over its seconds, read
 * where it is first laid.
 * Parameter scope: What the trajectory is read on.
 * Parameter from: The transport's first waypoint.
 * Parameter to: Its last waypoint.
 * Returns: The reader, at the trajectory's coordinates, each arm's at each
 * waypoint, the detours laid on the transport and the pace read where it was
 * first laid, read there when absent, of the ratio of the path each of its
 * waypoints stands at, its pace, whether it follows a straight wrist path and
 * each arm's coordinates at its waypoints.
 */
export function prepareHumanArmTrajectoryLay(
  scope: Omit<IHumanArmTrajectoryLayScope, "x">,
  from: number,
  to: number,
): (
  x: readonly (readonly (readonly number[])[])[],
  detours: readonly IHumanArmTrajectoryDetour[],
  known?: number,
) => IHumanArmTrajectoryLayTransport {
  const { context, read, times }: Omit<IHumanArmTrajectoryLayScope, "x"> =
    scope;
  const start: number = times[from]!;
  const length: number = times[to]! - start;
  const arms: readonly IArm[] = context.setups.map(
    (setup: IAutoMovieMotionHumanArmGeometry.ISetup, a: number): IArm => {
      const { sites }: IHumanArmTrajectoryLayScope["read"]["arms"][number] =
        read.arms[a]!;
      const leaves: IHumanArmTrajectoryModelSite | undefined = sites[from];
      const meets: IHumanArmTrajectoryModelSite | undefined = sites[to];
      return {
        setup,
        start: context.frames[a]![from]!,
        end: context.frames[a]![to]!,
        ranged: humanArmTrajectoryModelPrepareRanged(context, a),
        placing: preparePlaceHumanArm(setup, false)(context.frames[a]![from]!),
        effector: prepareHumanArmTrajectoryEffector(setup),
        contact:
          leaves?.rotation !== undefined && (leaves.touch === true || leaves.skinDistance !== undefined)
            ? leaves.contact
            : meets?.rotation !== undefined && (meets.touch === true || meets.skinDistance !== undefined)
              ? meets.contact
              : undefined,
      };
    },
  );
  const bridge: ReturnType<typeof prepareHumanArmTrajectoryBridge> =
    prepareHumanArmTrajectoryBridge(times.slice(from, to + 1));
  // The waypoints on the minimum-jerk time law (Flash and Hogan 1985): the
  // ratio of the arc reached at a ratio `w` of the span is `10 w^3 - 15 w^4 +
  // 6 w^5`, whose peak speed is `HumanArmTrajectoryModel.UNIT` times the arc
  // over the span, the law's own pace on a straight lay.
  const { share }: ReturnType<
    typeof AutoMovieEngineMotionSampling.prepareMinimumJerk
  > = AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const reached: readonly number[] = times
    .slice(from + 1, to)
    .map((t: number): number => share((t - start) / length));
  // Each waypoint's place along the transport, at its waypoint.
  function along(inner: readonly number[]): number[] {
    const places: number[] = [];
    places[from] = 0;
    places[to] = 1;
    inner.forEach((ratio: number, i: number): void => {
      places[from + 1 + i] = ratio;
    });
    return places;
  }
  return (
    x: readonly (readonly (readonly number[])[])[],
    detours: readonly IHumanArmTrajectoryDetour[],
    known?: number,
  ): IHumanArmTrajectoryLayTransport => {
    if (length <= 0)
      return {
        ratios: along([]),
        pace: known ?? 0,
        effector: false,
        poses: undefined,
      };
    const ends: [readonly number[], readonly number[]][] = x.map(
      (
        arm: readonly (readonly number[])[],
      ): [readonly number[], readonly number[]] => [arm[from]!, arm[to]!],
    );
    const bumps: readonly IBump[] = detours.map(
      ({ ratio, delta }: IHumanArmTrajectoryDetour): IBump => ({
        weight: prepareHumanArmDetourWeight(ratio),
        delta,
      }),
    );
    function path(a: number, ratio: number): number[] {
      const out: number[] = mix(ends[a]![0], ends[a]![1], ratio);
      for (const { weight, delta } of bumps) {
        const w: number = weight(ratio);
        if (w > 0)
          delta[a]!.forEach((v: number, d: number): void => {
            out[d]! += w * v;
          });
      }
      return out;
    }
    function placed(
      ratio: number,
    ): IAutoMovieMotionHumanArmGeometry.IPlaced[] {
      return arms.map(
        (
          arm: IArm,
          a: number,
        ): IAutoMovieMotionHumanArmGeometry.IPlaced =>
          arm.placing(arm.ranged(path(a, ratio))),
      );
    }
    const arcs: number[] = [0];
    let before: IAutoMovieMotionHumanArmGeometry.IPlaced[] = placed(0);
    for (let s: number = 1; s <= ARC; ++s) {
      const now: IAutoMovieMotionHumanArmGeometry.IPlaced[] = placed(s / ARC);
      let step: number = 0;
      for (let a: number = 0; a < now.length; ++a)
        for (const p of HUMAN_ARM_TRAJECTORY_SPEED)
          step = Math.max(
            step,
            AutoMovieEngineVector3.length(
              AutoMovieEngineVector3.subtract(
                now[a]!.probes[p]![0],
                before[a]!.probes[p]![0],
              ),
            ),
          );
      arcs.push(arcs[s - 1]! + step);
      before = now;
    }
    const arc: number = arcs[ARC]!;
    const pace: number = known ?? (HUMAN_ARM_TRAJECTORY_MODEL_UNIT * arc) / length;

    // A single interval has a pace but no interior waypoint to lay.
    if (to - from === 1)
      return { ratios: along([]), pace, effector: false, poses: undefined };

    // Lay a shoulder-relative sweep unless an end requires a material
    // approach. Each endpoint is expressed in its own carrier frame. The
    // joint arc is the alternative where the analytic wrist path falls
    // outside the arm's admitted space.
    if (known === undefined) {
      const tried: number[][][] | undefined = bridge(
        ends,
        arms.map(
          (
            arm: IArm,
            a: number,
          ): ReturnType<ReturnType<typeof prepareHumanArmTrajectoryEffector>> =>
            arm.effector(
              { frame: arm.start, coordinates: ends[a]![0] },
              { frame: arm.end, coordinates: ends[a]![1] },
              arm.contact,
            ),
        ),
        path,
      );
      if (tried !== undefined)
        return {
          ratios: along(reached),
          pace,
          effector: true,
          poses: tried.map((rows: number[][], a: number): number[][] =>
            rows
              .slice(1, -1)
              .map((row: number[]): number[] => arms[a]!.ranged(row)),
          ),
        };
    }

    // The waypoints on the minimum-jerk time law of the arc. A detour's
    // longer arc, or a base whose own change adds to a probe's step, can
    // pass the pace; the reading below refuses that stretch to the
    // optimiser, which alone may leave the closed form.
    const ratios: number[] = [];
    let s: number = 1;
    for (const w of reached) {
      const distance: number = arc * w;
      while (s < ARC && arcs[s]! < distance) ++s;
      const span: number = arcs[s]! - arcs[s - 1]!;
      ratios.push(
        (s - 1 + (span > 1e-12 ? (distance - arcs[s - 1]!) / span : 0)) / ARC,
      );
    }
    return {
      ratios: along(ratios),
      pace,
      effector: false,
      poses: arms.map((arm: IArm, a: number): number[][] =>
        ratios.map((ratio: number): number[] => arm.ranged(path(a, ratio))),
      ),
    };
  };
}

/**
 * What every lay of a transport reads of one arm.
 */
interface IArm {
  /**
   * Its setup.
   */
  setup: IAutoMovieMotionHumanArmGeometry.ISetup;

  /**
   * Its frame at the transport's first waypoint.
   */
  start: IAutoMovieMotionHumanArmGeometry.IFrame;

  /**
   * Its frame at the last.
   */
  end: IAutoMovieMotionHumanArmGeometry.IFrame;

  /**
   * Its coordinates projected onto their ranges.
   */
  ranged: ReturnType<typeof humanArmTrajectoryModelPrepareRanged>;

  /**
   * Its coordinates placed in its frame at the first waypoint.
   */
  placing: ReturnType<ReturnType<typeof preparePlaceHumanArm>>;

  /**
   * Its shoulder-relative and material wrist paths.
   */
  effector: ReturnType<typeof prepareHumanArmTrajectoryEffector>;

  /**
   * The contact of the site an end holds with an attitude; none without one.
   */
  contact: IAutoMovieVector3 | undefined;
}

/**
 * A detour as the path takes it.
 */
interface IBump {
  /**
   * Its weight at a ratio of the path.
   */
  weight: ReturnType<typeof prepareHumanArmDetourWeight>;

  /**
   * Each arm's change.
   */
  delta: readonly (readonly number[])[];
}

/**
 * A blend of two coordinate lists by a weight.
 */
function mix(p: readonly number[], q: readonly number[], w: number): number[] {
  return p.map((v: number, d: number): number => v + (q[d]! - v) * w);
}

/**
 * The samples a laid transport's arc is read on (provisional: under a degree of
 * any joint's travel apiece on a daily reach).
 */
const ARC: number = 48;
