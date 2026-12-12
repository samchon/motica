import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeGolfClub } from "../../sport/AutoMovieArchetypeGolfClub";
import { GOLF_CLUB_BANDS } from "./GOLF_CLUB_BANDS";
import { GOLF_CLUB_GRIP_LENGTH } from "./GOLF_CLUB_GRIP_LENGTH";
import { GOLF_CLUB_HEAD_HEIGHT } from "./GOLF_CLUB_HEAD_HEIGHT";
import { GOLF_CLUB_SHAFT } from "./GOLF_CLUB_SHAFT";
import { GOLF_CLUB_UNITS } from "./GOLF_CLUB_UNITS";
import { splitTwoHandGrip } from "./splitTwoHandGrip";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/** A golf club: a driver, an iron or a putter. */
export function createGolfClubArchetype(
  params: AutoMovieArchetypeGolfClub.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeGolfClub.Affordance,
  AutoMovieArchetypeGolfClub.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeGolfClub.Dimension> =
  new AutoMovieArchetypeDrawSession<AutoMovieArchetypeGolfClub.Dimension>(
    "golfClub",
    GOLF_CLUB_UNITS,
    seed,
    params,
    errors,
  );
  const kind: AutoMovieArchetypeGolfClub.Kind = params.kind;
  if (!Object.hasOwn(GOLF_CLUB_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, GOLF_CLUB_BANDS);
  const d: Record<AutoMovieArchetypeGolfClub.Dimension, number> =
  draw.dimensions(GOLF_CLUB_BANDS[kind]);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
  AutoMovieArchetypeGolfClub.Affordance,
  AutoMovieArchetypeGolfClub.Dimension
> = new AutoMovieArchetypeBuilder({
  material: "composite",
  acoustic: "metal",
  id: params.id,
  name: kind,
  draw,
});
  const high: number = GOLF_CLUB_HEAD_HEIGHT[kind];
  builder.box(
    "head",
    AutoMovieEngineVector3.create(d.headWidth, high, d.headDepth),
    AutoMovieEngineVector3.create(d.headWidth / 2, high / 2, 0),
    { color: kind === "driver" ? "#2c2f33" : "#b8bcc2", density: 2 },
  );
  builder.rod(
    "shaft",
    GOLF_CLUB_SHAFT / 2,
    AutoMovieEngineVector3.create(0, high, 0),
    AutoMovieEngineVector3.create(0, d.length - GOLF_CLUB_GRIP_LENGTH, 0),
    { color: "#8a8d91" },
  );
  builder.rod(
    "grip",
    d.gripDiameter / 2,
    AutoMovieEngineVector3.create(0, d.length - GOLF_CLUB_GRIP_LENGTH, 0),
    AutoMovieEngineVector3.create(0, d.length, 0),
    { color: "#1d1f22" },
  );
  const gripMiddle: number = d.length - GOLF_CLUB_GRIP_LENGTH / 2;
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, gripMiddle, 0),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    grip: "two-hand",
    aperture: d.gripDiameter,
    length: GOLF_CLUB_GRIP_LENGTH,
  });
  for (const grip of splitTwoHandGrip(gripMiddle, GOLF_CLUB_GRIP_LENGTH, d.gripDiameter, false))
    builder.affordance(grip);
  builder.affordance({
    id: "face",
    kind: "surface",
    direction: "normal",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(d.headWidth / 2, high / 2, d.headDepth / 2),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    width: d.headWidth,
  });
  builder.affordance({
    id: "head",
    kind: "surface",
    direction: "along",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(d.headWidth / 2, high / 2, 0),
      AutoMovieEngineVector3.create(0, -1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass) };
}
