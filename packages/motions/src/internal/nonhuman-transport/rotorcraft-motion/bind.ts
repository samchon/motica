import { AutoMovieEngineMotionRotorcraft } from "@automovie/engine";
import type {
  IAutoMovieEntity,
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionPose,
  IAutoMovieResult,
} from "@automovie/interface";

/** Place the kernel's body and ordered blade channels together on the film clock. */
export function bind<Link extends string>(
  entity: IAutoMovieEntity<Link>,
  offset: number,
  plan: AutoMovieEngineMotionRotorcraft.IPlan,
  links: readonly Link[],
): IAutoMovieResult.ISuccess<IAutoMovieMotionEntityPlan<Link>, never> {
  const { start, end, at, turns, instants } = plan;
  return {
    success: true,
    value: {
      entity,
      start: start + offset,
      end: end + offset,
      cycles: [],
      instants: instants.map(
        ({ label, time }): IAutoMovieMotionEntityPlan.IInstant => ({
          name: label,
          time: time + offset,
        }),
      ),
      pose: (t: number): IAutoMovieMotionPose<Link> => {
        const local: number = t - offset;
        const angles: number[] = turns(local);
        return {
          root: at(local).transform,
          links: {},
          travels: Object.fromEntries(
            links.map((link, index): [Link, number] => [link, angles[index]!]),
          ) as IAutoMovieMotionPose<Link>["travels"],
        };
      },
      rate: (t: number): IAutoMovieMotionFrameSample => at(t - offset),
    },
  };
}
