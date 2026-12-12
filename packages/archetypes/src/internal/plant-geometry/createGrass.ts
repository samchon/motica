import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import type { AutoMovieArchetypeGrass } from "../../nature/AutoMovieArchetypeGrass";
import { GRASS_BANDS } from "./GRASS_BANDS";
import { GRASS_UNITS } from "./GRASS_UNITS";
import { addStemHinge } from "./addStemHinge";

/** Build the bunchgrass clump: its leaf blades and its flowering culms. */
export function createGrass(
  params: AutoMovieArchetypeGrass.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeGrass.Affordance,
  AutoMovieArchetypeGrass.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeGrass.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeGrass.Dimension>(
      "grass",
      GRASS_UNITS,
      seed,
      params,
      errors,
    );
  const d: Readonly<Record<AutoMovieArchetypeGrass.Dimension, number>> =
    draw.dimensions(GRASS_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const { height, width, blade, bladeWidth } = d;

  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeGrass.Affordance,
    AutoMovieArchetypeGrass.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "soft",
    id: params.id,
    name: "grass",
    draw,
  });

  // The leaf blades rise from the crown, each leaning out on its own bearing
  // and narrowing to its tip.
  const crown: number = (CROWN * width) / 2;
  for (let k: number = 0; k < BLADES; k++) {
    const turn: number = (2 * Math.PI * (k + 0.5)) / BLADES;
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
    const reach: number = crown + Math.sin(BLADE_LEAN) * blade;
    const rise: number = Math.cos(BLADE_LEAN) * blade;
    const point = (distance: number, lift: number, across: number): IAutoMovieVector3 =>
      AutoMovieEngineVector3.create(
        out.x * distance + side.x * across,
        lift,
        out.z * distance + side.z * across,
      );
    builder.convex(
      `blade-${k}`,
      [-BLADE_THICKNESS / 2, BLADE_THICKNESS / 2].flatMap(
        (offset: number): IAutoMovieVector3[] => [
          point(crown + offset, 0, -bladeWidth / 2),
          point(crown + offset, 0, bladeWidth / 2),
          point(reach + offset, rise, 0),
        ],
      ),
      undefined,
      { color: BLADE },
    );
  }

  // The flowering culms fan from the crown to the clump's full height and
  // width, each on its own hinge at the ground with its raceme at the top.
  for (let k: number = 0; k < CULMS; k++) {
    const turn: number = (2 * Math.PI * k) / CULMS + CULM_OFFSET;
    const base: IAutoMovieVector3 = AutoMovieEngineVector3.create(
      (crown / 2) * Math.sin(turn),
      0,
      (crown / 2) * Math.cos(turn),
    );
    const tip: IAutoMovieVector3 = AutoMovieEngineVector3.create(
      (width / 2) * Math.sin(turn),
      height,
      (width / 2) * Math.cos(turn),
    );
    const raceme: IAutoMovieVector3 = AutoMovieEngineVector3.create(
      base.x + (tip.x - base.x) * (1 - RACEME),
      base.y + (tip.y - base.y) * (1 - RACEME),
      base.z + (tip.z - base.z) * (1 - RACEME),
    );
    builder.rod(`culm-${k}`, CULM_RADIUS, base, raceme, { color: CULM });
    builder.rod(`raceme-${k}`, CULM_RADIUS, raceme, tip, { color: SEED });
    addStemHinge(builder, `culm${k}`, base, tip, [`culm-${k}`, `raceme-${k}`]);
  }

  return { success: true, value: builder.build(d.mass) };
}

/** The clump's leaf blades and flowering culms. */
const BLADES: number = 14;

/** See `BLADES`. */
const CULMS: number = 5;

/**
 * The clump, provisional: the crown's width as a share of the clump's, a
 * blade's lean from upright, radians, the culms' first bearing, radians, and
 * the raceme's share of a culm.
 */
const CROWN: number = 0.25;

/** See `CROWN`. */
const BLADE_LEAN: number = Math.PI / 7;

/** See `CROWN`. */
const CULM_OFFSET: number = Math.PI / 5;

/** See `CROWN`. */
const RACEME: number = 0.15;

/** Metres, provisional: a culm's radius and a blade's thickness. */
const CULM_RADIUS: number = 0.0012;

/** See `CULM_RADIUS`. */
const BLADE_THICKNESS: number = 0.0005;

/** Colours: little bluestem's blue-green blades, tan culms and racemes. */
const BLADE: string = "#7d9a86";

/** See `BLADE`. */
const CULM: string = "#9a8a5c";

/** See `BLADE`. */
const SEED: string = "#c9b98f";
