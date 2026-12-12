import {
  AutoMovieEngineMotionChain,
  AutoMovieEngineMotionProfile,
  type IAutoMovieEngineMotionChainAlong,
  type IAutoMovieEngineKernelError,
} from "@automovie/engine";
import type {
  IAutoMovieEntity,
  IAutoMovieMotionPose,
  IAutoMovieMotionProfile,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { AutoMovieMotionRail } from "../../../entity/AutoMovieMotionRail";
import { preparePose } from "./preparePose";
import { tripInstants } from "./tripInstants";
import { tripRange } from "./tripRange";

/**
 * Run a train or an articulated tram along a prepared track.
 *
 * The path and chain follow Godot `7c97c29`, `scene/3d/path_3d.cpp` and
 * `scene/3d/spline_ik_3d.cpp`.
 *
 */
export function train<Link extends string>(
  props: AutoMovieMotionRail.ITrain<Link>,
): AutoMovieMotionRail.IRailResult<AutoMovieMotionRail.IConsist<Link>> {
  const { path, run, cars } = props;
  const prepared: ReturnType<typeof AutoMovieEngineMotionProfile.prepare> =
    AutoMovieEngineMotionProfile.prepare({ ...run, type: "jerk-limited" });
  if (!prepared.success) return prepared;
  const motion: IAutoMovieMotionProfile.IPlan = prepared.value;
  const laid: ReturnType<typeof AutoMovieEngineMotionChain.alongCurve> =
    AutoMovieEngineMotionChain.alongCurve({
      path,
      links: cars.map(
        ({ entity, length, gap }): IAutoMovieEngineMotionChainAlong.ILink => ({
          link: entity.id,
          length,
          gap,
        }),
      ),
      head: (t: number): number => motion.at(t).value,
    });
  if (!laid.success) return laid;
  const refused: IAutoMovieEngineKernelError<"head"> | null =
    tripRange(props, laid.value.length);
  if (refused !== null) return { success: false, value: null, errors: [refused] };
  const entities: IAutoMovieEntity<Link>[] = cars.map(
    ({ entity }): IAutoMovieEntity<Link> => entity,
  );
  const places: ((frame: IAutoMovieRigidTransform) => IAutoMovieMotionPose<Link>)[] =
    cars.map(({ mount }) => preparePose<Link>(mount));
  const { start, end } = motion;
  const { at } = laid.value;
  return {
    success: true,
    value: {
      entities,
      start,
      end,
      instants: tripInstants(start, end),
      at: (t: number): IAutoMovieMotionPose<Link>[] =>
        at(t).map((frame, index) => places[index]!(frame)),
    },
  };
}
