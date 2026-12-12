import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import type { AutoMovieArchetypeFlower } from "../../nature/AutoMovieArchetypeFlower";
import { FLOWER_BANDS } from "./FLOWER_BANDS";
import { FLOWER_UNITS } from "./FLOWER_UNITS";
import { addStemHinge } from "./addStemHinge";

/** Build the daisy standing on its stem over its basal leaves. */
export function createFlower(
  params: AutoMovieArchetypeFlower.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeFlower.Affordance,
  AutoMovieArchetypeFlower.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeFlower.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeFlower.Dimension>(
      "flower",
      FLOWER_UNITS,
      seed,
      params,
      errors,
    );
  const d: Readonly<Record<AutoMovieArchetypeFlower.Dimension, number>> =
    draw.dimensions(FLOWER_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const { height, bloom, leaf } = d;

  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeFlower.Affordance,
    AutoMovieArchetypeFlower.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "soft",
    id: params.id,
    name: "flower",
    draw,
  });

  // The bloom faces up and toward +Z, its top edge at the drawn height; the
  // stem rises straight to its centre.
  const face: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    Math.cos(TILT),
    Math.sin(TILT),
  );
  const centre: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    height - (bloom / 2) * Math.sin(TILT),
    0,
  );
  const along = (distance: number): IAutoMovieVector3 =>
    AutoMovieEngineVector3.create(
      centre.x + face.x * distance,
      centre.y + face.y * distance,
      centre.z + face.z * distance,
    );
  builder.rod("stem", STEM_RADIUS, AutoMovieEngineVector3.create(0, 0, 0), centre, {
    color: GREEN,
  });
  builder.rod("rays", bloom / 2, centre, along(RAY_THICKNESS), { color: RAYS });
  builder.rod(
    "disc",
    (DISC * bloom) / 2,
    along(RAY_THICKNESS),
    along(RAY_THICKNESS + DISC_THICKNESS),
    { color: DISC_COLOR },
  );

  // The basal leaves, spread round the stem's foot, rising a little.
  for (let k: number = 0; k < LEAVES; k++) {
    const turn: number = (2 * Math.PI * k) / LEAVES;
    const out: IAutoMovieVector3 = AutoMovieEngineVector3.create(
      Math.sin(turn),
      0,
      Math.cos(turn),
    );
    const side: IAutoMovieVector3 = AutoMovieEngineVector3.create(
      Math.cos(turn),
      0,
      -Math.sin(turn),
    );
    const width: number = LEAF_WIDTH * leaf;
    const rise: number = Math.sin(LEAF_RISE) * leaf;
    const reach: number = Math.cos(LEAF_RISE) * leaf;
    const point = (distance: number, across: number, lift: number): IAutoMovieVector3 =>
      AutoMovieEngineVector3.create(
        out.x * distance + side.x * across,
        lift,
        out.z * distance + side.z * across,
      );
    builder.convex(
      `leaf-${k}`,
      [0, LEAF_THICKNESS].flatMap((lift: number): IAutoMovieVector3[] => [
        point(STEM_RADIUS, 0, lift),
        point(LEAF_WIDEST * reach, -width / 2, LEAF_WIDEST * rise + lift),
        point(reach, 0, rise + lift),
        point(LEAF_WIDEST * reach, width / 2, LEAF_WIDEST * rise + lift),
      ]),
      undefined,
      { color: GREEN },
    );
  }

  addStemHinge(builder, "stem", AutoMovieEngineVector3.create(0, 0, 0), centre, [
    "stem",
    "rays",
    "disc",
  ]);
  return { success: true, value: builder.build(d.mass) };
}

/** The basal leaves round the stem. */
const LEAVES: number = 3;

/**
 * The bloom's tilt from level toward `+Z`, radians, a staging choice so a
 * camera at the flower's height reads its face.
 */
const TILT: number = Math.PI / 4;

/**
 * The disc's diameter as a share of the bloom's: NC State gives a disc up to
 * 0.75 in on a bloom of 1 to 2 in; provisional.
 */
const DISC: number = 0.375;

/**
 * Metres, provisional: the stem's radius and the rays', disc's and a leaf's
 * thicknesses.
 */
const STEM_RADIUS: number = 0.0015;

/** See `STEM_RADIUS`. */
const RAY_THICKNESS: number = 0.001;

/** See `STEM_RADIUS`. */
const DISC_THICKNESS: number = 0.003;

/** See `STEM_RADIUS`. */
const LEAF_THICKNESS: number = 0.0008;

/**
 * A basal leaf, provisional: its width as a share of its length, where it is
 * widest as a share of its reach, and its rise from level, radians.
 */
const LEAF_WIDTH: number = 0.2;

/** See `LEAF_WIDTH`. */
const LEAF_WIDEST: number = 0.7;

/** See `LEAF_WIDTH`. */
const LEAF_RISE: number = Math.PI / 9;

/** Colours: the stem and leaves' green, white rays and a yellow disc. */
const GREEN: string = "#4f7a35";

/** See `GREEN`. */
const RAYS: string = "#f4f2ea";

/** See `GREEN`. */
const DISC_COLOR: string = "#e3b318";
