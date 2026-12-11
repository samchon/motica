import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineRomTolerance,
  AutoMovieEngineSwingTwistRange,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanArmGeometry,
  IAutoMovieQuaternion,
  IAutoMovieSwingTwistChartPosition,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareReadHumanArmJointRotation } from "../arm-trajectory/kinematics/prepareReadHumanArmJointRotation";
import type { IHumanArmChart } from "./IHumanArmChart";

/** The chart's rays, one every 5 degrees of azimuth. */
const RAYS: number = 72;

/** Degrees between the boundary's first samples along a ray. */
const MARCH: number = 2;

/** Halvings of the bracket around a ray's boundary. */
const HALVINGS: number = 24;

/**
 * Prepare an arm's shoulder planning chart, once per arm setup.
 *
 * @param setup The arm.
 * @returns The chart.
 */
export function prepareHumanArmChart(
  setup: IAutoMovieMotionHumanArmGeometry.ISetup & { planningChart?: () => IHumanArmChart },
): IHumanArmChart {
  if (setup.planningChart !== undefined) return setup.planningChart();
  const joint = setup.joint;
  const read = AutoMovieEngineSwingTwistRange.prepareRead(joint);
  const engine = AutoMovieEngineSwingTwistRange.prepareChart(
    setup.constraint.upper,
    joint,
  );
  const radius = AutoMovieEngineSwingTwistRange.prepareRadius(joint);
  const placed = AutoMovieEngineSwingTwistRange.preparePlaced(joint);
  const clinical = prepareReadHumanArmJointRotation(setup, setup.bones.upper);
  // The rest direction, the centre (forward) and the hanging arm, in the
  // joint's frame.
  const rest: IAutoMovieVector3 = read(
    AutoMovieEngineQuaternion.identity(),
  ).direction;
  const forward: ReturnType<typeof read> = read(clinical([90, 0, 0]));
  const most: number = 180 - AutoMovieEngineRomTolerance;
  // A restricted shoulder can put the forward pose on its boundary. A polar
  // chart there has outward rays of zero length. Use the joint's native disc
  // in that case, including its original radii for the trajectory rate bound.
  if (forward.swing + AutoMovieEngineRomTolerance >= radius(forward.azimuth))
    return {
      table: joint.region.table,
      greatest: joint.region.greatest,
      encode: engine,
      place(at: IAutoMovieSwingTwistChartPosition): IAutoMovieQuaternion {
        const k: number = Math.hypot(at.x, at.y);
        if (k <= 1) return placed(at);
        const angle: number = Math.atan2(at.y, at.x) * 180 / Math.PI;
        const scale: number = most / (k * radius(angle));
        return placed(scale >= 1 ? at : { x: at.x * scale, y: at.y * scale, twist: at.twist });
      },
    };
  const centre: IAutoMovieVector3 = forward.direction;
  const hanging: IAutoMovieVector3 = read(clinical([0, 0, 0])).direction;
  // The azimuth's zero points from the centre toward the hanging arm.
  const e1: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
    AutoMovieEngineVector3.subtract(
      hanging,
      AutoMovieEngineVector3.scale(
        centre,
        AutoMovieEngineVector3.dot(hanging, centre),
      ),
    ),
  );
  const e2: IAutoMovieVector3 = AutoMovieEngineVector3.cross(centre, e1);
  const radians: number = Math.PI / 180;

  function direction(azimuth: number, swing: number): IAutoMovieVector3 {
    const a: number = azimuth * radians;
    const s: number = swing * radians;
    return AutoMovieEngineVector3.normalize({
      x: Math.cos(s) * centre.x + Math.sin(s) * (Math.cos(a) * e1.x + Math.sin(a) * e2.x),
      y: Math.cos(s) * centre.y + Math.sin(s) * (Math.cos(a) * e1.y + Math.sin(a) * e2.y),
      z: Math.cos(s) * centre.z + Math.sin(s) * (Math.cos(a) * e1.z + Math.sin(a) * e2.z),
    });
  }
  // The engine chart's place of a direction: the least swing from rest that
  // points the bone there, read for its azimuth and swing.
  function engineOf(d: IAutoMovieVector3, twist: number): IAutoMovieSwingTwistChartPosition {
    const cos: number = Math.max(
      -1,
      Math.min(1, AutoMovieEngineVector3.dot(rest, d)),
    );
    const angle: number = Math.acos(cos) / radians;
    const axis: IAutoMovieVector3 = AutoMovieEngineVector3.cross(rest, d);
    const swing: IAutoMovieQuaternion =
      AutoMovieEngineVector3.length(axis) === 0
        ? AutoMovieEngineQuaternion.identity()
        : AutoMovieEngineQuaternion.prepareAxisAngle(axis)(angle);
    const reading = read(swing);
    const k: number = reading.swing / radius(reading.azimuth);
    const turn: number = reading.azimuth * radians;
    return { x: k * Math.cos(turn), y: k * Math.sin(turn), twist };
  }
  // Inside the range: the engine chart's place within its unit disc, and a
  // swing from rest short of its antipode.
  function inside(d: IAutoMovieVector3): boolean {
    const { x, y } = engineOf(d, 0);
    return Math.hypot(x, y) <= 1;
  }
  function placeable(d: IAutoMovieVector3): boolean {
    return (
      Math.acos(Math.max(-1, Math.min(1, AutoMovieEngineVector3.dot(rest, d)))) / radians <
      most
    );
  }
  // The first swing along a ray from the centre where a test fails, bisected.
  function first(azimuth: number, holds: (d: IAutoMovieVector3) => boolean): number {
    let low: number = 0;
    let high: number = most;
    for (let s: number = MARCH; s <= most; s += MARCH)
      if (!holds(direction(azimuth, s))) {
        low = s - MARCH;
        high = s;
        break;
      } else low = s;
    if (low >= most - MARCH && holds(direction(azimuth, most))) return most;
    for (let i: number = 0; i < HALVINGS; ++i) {
      const mid: number = (low + high) / 2;
      if (holds(direction(azimuth, mid))) low = mid;
      else high = mid;
    }
    return low;
  }
  const table: Float64Array = new Float64Array(RAYS);
  const far: Float64Array = new Float64Array(RAYS);
  for (let i: number = 0; i < RAYS; ++i) {
    const azimuth: number = (360 * i) / RAYS;
    table[i] = first(azimuth, inside);
    far[i] = first(azimuth, placeable);
  }
  function along(values: Float64Array, azimuth: number): number {
    const at: number = ((((azimuth % 360) + 360) % 360) * RAYS) / 360;
    const before: number = Math.floor(at) % RAYS;
    const after: number = (before + 1) % RAYS;
    const share: number = at - Math.floor(at);
    return values[before]! + (values[after]! - values[before]!) * share;
  }

  return {
    table,
    greatest: Math.max(...table),
    encode(q: IAutoMovieQuaternion): IAutoMovieSwingTwistChartPosition {
      const d: IAutoMovieVector3 = read(q).direction;
      const swing: number =
        Math.acos(Math.max(-1, Math.min(1, AutoMovieEngineVector3.dot(centre, d)))) /
        radians;
      const azimuth: number =
        swing === 0
          ? 0
          : Math.atan2(AutoMovieEngineVector3.dot(d, e2), AutoMovieEngineVector3.dot(d, e1)) /
            radians;
      const k: number = swing / along(table, azimuth);
      return {
        x: k * Math.cos(azimuth * radians),
        y: k * Math.sin(azimuth * radians),
        twist: engine(q).twist,
      };
    },
    place(at: IAutoMovieSwingTwistChartPosition): IAutoMovieQuaternion {
      const k: number = Math.hypot(at.x, at.y);
      const azimuth: number = k > 0 ? Math.atan2(at.y, at.x) / radians : 0;
      const swing: number = Math.min(k * along(table, azimuth), along(far, azimuth));
      return placed(engineOf(direction(azimuth, swing), at.twist));
    },
  };
}
