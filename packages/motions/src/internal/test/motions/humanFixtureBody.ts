import { AutoMovieHumanBodyAnatomy } from "@automovie/human";
import type { IAutoMovieMotionHumanBody } from "@automovie/interface";
import { AutoMovieMotionHumanBody } from "../../../index";

import { humanFixture } from "../human/fixtures/humanFixture";
import { MOTION_HUMAN_PEOPLE } from "../people/MOTION_HUMAN_PEOPLE";

/**
 * The motions package's body of a canonical person, built from that person's
 * rig, profile, anthropometry and sex by `AutoMovieMotionHumanBody.create`.
 *
 * Use it only for a function whose input is the whole body record, which holds
 * closures and maps. A function that reads the rig, profile, measure or
 * surfaces takes them from `humanFixture`. Each call prepares a new body and
 * solves its quiet stance from independent copies of the canonical geometry.
 *
 * @param name The canonical person.
 * @returns A new body.
 */
export async function humanFixtureBody(
  name: humanFixture.Name,
): Promise<IAutoMovieMotionHumanBody> {
  const { skeleton, profile, anthropometry } = humanFixture.rig(name);
  return AutoMovieMotionHumanBody.create(
    skeleton,
    profile,
    anthropometry,
    AutoMovieHumanBodyAnatomy.sexOf(MOTION_HUMAN_PEOPLE[name].params),
  );
}
