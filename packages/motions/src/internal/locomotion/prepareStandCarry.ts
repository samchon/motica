import type {
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { prepareOf as humanSupportCarryPrepareOf } from "../carrier-support/human-support-carry/prepareOf";

/**
 * Carry the stance from its entry world frame along its bearing prop.
 */
export function prepareStandCarry(
  prop: IAutoMovieMotionHumanPropReader | undefined,
  offset: number,
): ReturnType<typeof humanSupportCarryPrepareOf> | undefined {
  if (prop === undefined) return undefined;
  const origin: IAutoMovieRigidTransform = prop.frame(offset);
  const carry: ReturnType<typeof humanSupportCarryPrepareOf> = humanSupportCarryPrepareOf(
    origin,
    (t: number): IAutoMovieRigidTransform => prop.frame(t),
  );
  return (t, read) => carry(t, read ?? (t === offset ? origin : undefined));
}
