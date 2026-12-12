import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBaseballBat } from "../../sport/AutoMovieArchetypeBaseballBat";
import { splitTwoHandGrip } from "../sport-implements/splitTwoHandGrip";
import { CLUB_BUILD_BARREL } from "./CLUB_BUILD_BARREL";
import { CLUB_BUILD_HANDS } from "./CLUB_BUILD_HANDS";
import { CLUB_BUILD_KNOB } from "./CLUB_BUILD_KNOB";
import { CLUB_BUILD_KNOB_LENGTH } from "./CLUB_BUILD_KNOB_LENGTH";
import { contactsClubBuild } from "./contactsClubBuild";
import { drawClubBuild } from "./drawClubBuild";
import type { AutoMovieArchetypeClub } from "../../weapons/AutoMovieArchetypeClub";

/** A wooden baseball bat with its own grip and barrel contact. */
export function createBaseballBatArchetype(
  params: Omit<AutoMovieArchetypeBaseballBat.IParams, "model"> & Pick<AutoMovieArchetypeClub.IParams, "model"> = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeBaseballBat.Affordance,
  AutoMovieArchetypeBaseballBat.Dimension
> {
  const admitted = drawClubBuild(
    "bat",
    params,
    seed,
    "baseball bat",
    "wood",
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const length: number = d.length!;
  const thick: number = d.diameter! / 2;

  const wood: string = "#c9a36b";
  function rod(id: string, radius: number, from: number, to: number): void {
    builder.rod(
      id,
      radius,
      AutoMovieEngineVector3.create(0, from, 0),
      AutoMovieEngineVector3.create(0, to, 0),
      {
        color: wood,
      },
    );
  }

  const slim: number = d.handleDiameter! / 2;
  const handle: number = 0.3 * length;
  const barrel: number = length - CLUB_BUILD_BARREL;
  const step: number = (barrel - handle) / 3;
  rod("knob", CLUB_BUILD_KNOB / 2, 0, CLUB_BUILD_KNOB_LENGTH);
  rod("handle", slim, CLUB_BUILD_KNOB_LENGTH, handle);
  for (let k: number = 0; k < 3; k++)
    rod(
      `taper-${k + 1}`,
      slim + ((thick - slim) * (k + 1)) / 4,
      handle + k * step,
      handle + (k + 1) * step,
    );
  rod("barrel", thick, barrel, length);

  // The grasp begins at the top of the knob and ends before the first taper step.
  const span: number = Math.min(
    CLUB_BUILD_HANDS,
    handle - CLUB_BUILD_KNOB_LENGTH,
  );
  const middle: number = CLUB_BUILD_KNOB_LENGTH + span / 2;
  contactsClubBuild(builder.affordance.bind(builder), length, thick, slim, middle, span, "two-hand");
  for (const grip of splitTwoHandGrip(middle, span, 2 * slim, true))
    builder.affordance(grip);
  return { success: true, value: builder.build(d.mass!) };
}
