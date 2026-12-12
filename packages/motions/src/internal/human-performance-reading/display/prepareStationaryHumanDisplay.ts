import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanSegment,
  IAutoMovieResolvedBones,
} from "@automovie/interface";

import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { prepareReadHumanFrame } from "../../frame-composition/prepareReadHumanFrame";
import type { ReadStationaryHumanDisplay as ReadDisplay } from "../ReadStationaryHumanDisplay";

/**
 * Certify a closed film window of settled authored display and bind its bone
 * read. A provisional placement or a window that can move has no reader.
 * The reader resolves one composed pose before any separately baked simulation.
 */
export function prepareStationaryHumanDisplay(
  person: IAutoMovieMotionHumanSegment.IPerson,
  requested?: readonly AutoMovieHumanoidBone[],
): (
  window: IAutoMovieMotionHumanActionPlan.IDisplayedInterval,
) => ReadDisplay | undefined {
  const frame: ReturnType<typeof prepareReadHumanFrame> =
    prepareReadHumanFrame(person);
  const bones: ReturnType<typeof preparePoseBones> = preparePoseBones(
    person.performer.body,
    requested,
  );
  return ({ start, end }): ReadDisplay | undefined => {
    const { entered, ready }: IAutoMovieMotionHumanSegment.IPerson = person;
    if (entered === undefined || ready !== undefined || start > end || person.idle?.moves(start, end) === true)
      return undefined;
    const last: number = person.segments.at(-1)?.end ?? Infinity;
    const from: number = Math.min(start, last);
    const to: number = Math.min(end, last);
    const segment: IAutoMovieMotionHumanSegment | undefined = entered(from);
    // Placement changes only forward on this clock. The closing second's
    // representative is the beginning of its continuous hold, so it must
    // already be showing when the requested window starts.
    if (
      segment !== entered(to) ||
      (segment !== undefined && segment.composed.representative(to) > from)
    )
      return undefined;
    return (): IAutoMovieResolvedBones => bones(frame(to).pose);
  };
}
