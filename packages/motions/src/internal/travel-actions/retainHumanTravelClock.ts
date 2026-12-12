import type {
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";

import type { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";

type Travel = ReturnType<typeof AutoMovieMotionHumanBase.travel>;
type TimedPart = IAutoMovieMotionHumanPreparedPart & Pick<IAutoMovieMotionHumanPrepared, "end">;

/**
 * A travel part's contacts refer to the authored phases. When a whole action
 * keeps only that part, express the same contact seconds on its shorter clock.
 */
export function retainHumanTravelClock(travel: Travel, duration: number): Travel {
  if (travel.success || travel.value === null) return travel;
  const part: IAutoMovieMotionHumanPreparedPart = travel.value;
  let end: number = 0;
  for (const track of part.tracks) end = Math.max(end, track.end);
  if (end <= 0 || end >= duration) return travel;
  const share: number = end / duration;
  const value: TimedPart = {
    ...part,
    end,
    contacts: part.contacts.map(
      (contact: IAutoMovieMotionHumanPreparedContact): IAutoMovieMotionHumanPreparedContact => ({
        ...contact,
        start: contact.start / share,
        end: contact.end / share,
      }),
    ),
  };
  return { ...travel, value };
}
