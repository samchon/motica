import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieAffordance } from "@automovie/interface";

import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { CLUB_BUILD_SWEET } from "./CLUB_BUILD_SWEET";
import type { ClubBuildContactsGrip } from "./ClubBuildContactsGrip";

/**
 * Attach the original grip and facing surface in the built model frame.
 *
 * @param add Record a contact in the prop's model.
 * @param length The model's full length along local Y, in metres.
 * @param thick The radius at its scene-contact surface, in metres.
 * @param held The model radius at the grip, in metres.
 * @param middle The grip midpoint along local Y, in metres.
 * @param span The extent of the grip along local Y, in metres.
 * @param grip The grip convention used by the stored prop shape.
 */
export function contactsClubBuild(
  add: (affordance: IAutoMovieAffordance & { id: "grip" | "strike" }) => void,
  length: number,
  thick: number,
  held: number,
  middle: number,
  span: number,
  grip: ClubBuildContactsGrip,
): void {
  add({
    id: "grip",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, middle, 0),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    grip: grip,
    aperture: 2 * held,
    length: span,
  });
  add({
    id: "strike",
    kind: "surface",
    direction: "normal",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, length - CLUB_BUILD_SWEET, thick),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
}
