import type { IAutoMovieEntity, IAutoMovieMotionEntityPlan, IAutoMovieMotionPose, IAutoMovieRigidTransform } from "@automovie/interface";

/** Hold the available world entry pose when there is no admitted displacement. */
export function holdEntityPlan<Link extends string>(
  entity: IAutoMovieEntity<Link>,
  placement: IAutoMovieRigidTransform,
  time: number,
): IAutoMovieMotionEntityPlan<Link> {
  const position = { ...placement.position };
  const rotation = { ...placement.rotation };
  return {
    entity, start: time, end: time, instants: [], cycles: [], rate: (): null => null,
    pose: (): IAutoMovieMotionPose<Link> => ({
      root: { position: { ...position }, rotation: { ...rotation } },
      links: {}, travels: {},
    }),
  };
}
