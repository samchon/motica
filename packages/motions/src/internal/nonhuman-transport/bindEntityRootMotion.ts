import type { IAutoMovieEngineMotionPlan } from "@automovie/engine";
import type {
  IAutoMovieEntity,
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionPose,
  IAutoMovieResult,
} from "@automovie/interface";

/**
 * Bind a prepared root, rates and film-clock cues to an entity.
 *
 * @param entity The entity whose root follows the plan.
 * @param motion The prepared root motion.
 * @param travels The joint travels at a film second; every joint rests when
 *   absent.
 * @returns The entity's plan.
 */
export function bindEntityRootMotion<Link extends string>(
  entity: IAutoMovieEntity<Link>,
  motion: IAutoMovieEngineMotionPlan,
  travels: (t: number) => IAutoMovieMotionPose<Link>["travels"] = (): IAutoMovieMotionPose<Link>["travels"] => ({}),
): IAutoMovieResult.ISuccess<IAutoMovieMotionEntityPlan<Link>, never> {
  const { start, end, at, instants }: IAutoMovieEngineMotionPlan = motion;
  return {
    success: true,
    value: {
      entity,
      start,
      end,
      cycles: [],
      instants: instants.map(
        ({ label, time }): IAutoMovieMotionEntityPlan.IInstant => ({
          name: label,
          time,
        }),
      ),
      pose: (t: number): IAutoMovieMotionPose<Link> => ({
        root: at(t).transform,
        links: {},
        travels: travels(t),
      }),
      rate: at,
    },
  };
}
