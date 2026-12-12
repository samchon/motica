import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDensity } from "../../core/AutoMovieArchetypeDensity";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import type { AutoMovieArchetypeDeck } from "../../vehicles/AutoMovieArchetypeDeck";
import { UP } from "../world-axes/UP";
import { ZERO } from "../world-axes/ZERO";
import { DECK_BANDS } from "./DECK_BANDS";
import { DECK_PAINT } from "./DECK_PAINT";
import { DECK_PLATE } from "./DECK_PLATE";
import { DECK_RAIL_PAINT } from "./DECK_RAIL_PAINT";
import { DECK_UNITS } from "./DECK_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A stretch of a ship's flush weather deck between its two sides, with a
 * guardrail along each side: a steel tube toprail and round-bar lower rails on
 * flat-bar stanchions.
 *
 * @param params The deck's length and beam and any dimension the author fixes.
 * @param seed Draws within each free dimension's band. Omit for midpoints.
 * @returns The deck.
 * @throws {IAutoMovieArchetypeError} For a fixed dimension outside its band, a
 *   length that is not positive, or a beam no wider than the two stanchions.
 */
export function createDeckArchetype(
  params: AutoMovieArchetypeDeck.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeDeck.Affordance,
  AutoMovieArchetypeDeck.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeDeck.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeDeck.Dimension>(
      "deck",
      DECK_UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<
    Exclude<AutoMovieArchetypeDeck.Dimension, "mass">,
    number
  > = draw.dimensions(DECK_BANDS);
  const { length, beam }: AutoMovieArchetypeDeck.IParams = params;
  if (!Number.isFinite(length) || length <= 0)
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype: "deck",
      axis: "length",
      value: length,
      feasible: { kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "m" },
      reason: `a deck of ${length} m has no length`,
      fix: "give the stretch of deck's length in metres",
    }));
  if (!Number.isFinite(beam) || (Number.isFinite(d.breadth) && beam <= 2 * d.breadth))
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype: "deck",
      axis: "beam",
      value: beam,
      feasible: Number.isFinite(d.breadth) ? {
        kind: "range",
        minimum: 2 * d.breadth,
        maximum: null,
        open: "minimum",
        unit: "m",
      } : null,
      reason: `a deck ${beam} m wide leaves no room between its two stanchions of ${d.breadth} m`,
      fix: `give the ship's beam, more than ${2 * d.breadth} m`,
    }));
  if (errors.length > 0) return refusedArchetypeConstruction(errors);

  // The stanchions: the fewest bays that keep each inside the spacing, evenly from end to end.
  const bays: number = Math.ceil(length / d.spacing);
  const bay: number = length / bays;
  // The lower rails: the fewest that keep every opening inside its bound, the lowest at its greatest opening, the others evenly up to the toprail's underside.
  const rise: number = d.height - d.toprail - d.lowest;
  const rails: number = Math.ceil(rise / (d.rail + d.opening));
  const pitch: number = rise / rails;

  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeDeck.Affordance,
    AutoMovieArchetypeDeck.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "steel",
    id: params.id,
    name: "deck",
    draw,
  });
  builder.box(
    "plate",
    AutoMovieEngineVector3.create(beam, DECK_PLATE, length),
    AutoMovieEngineVector3.create(0, -DECK_PLATE / 2, 0),
    { color: DECK_PAINT, surface: "steel" },
  );
  const inside: number = beam / 2 - d.breadth / 2;
  const post: number = d.height - d.toprail / 2;
  for (const [side, sign] of [
    ["left", 1],
    ["right", -1],
  ] as const) {
    const x: number = sign * inside;
    for (let k: number = 0; k <= bays; k++)
      builder.box(
        `stanchion-${side}-${k}`,
        AutoMovieEngineVector3.create(d.breadth, post, d.thickness),
        AutoMovieEngineVector3.create(x, post / 2, -length / 2 + k * bay),
        { color: DECK_RAIL_PAINT, surface: "steel" },
      );
    builder.rod(
      `toprail-${side}`,
      d.toprail / 2,
      AutoMovieEngineVector3.create(x, post, -length / 2),
      AutoMovieEngineVector3.create(x, post, length / 2),
      { color: DECK_RAIL_PAINT, surface: "steel" },
    );
    for (let k: number = 0; k < rails; k++) {
      const y: number = d.lowest + d.rail / 2 + k * pitch;
      builder.rod(
        `rail-${side}-${k + 1}`,
        d.rail / 2,
        AutoMovieEngineVector3.create(x, y, -length / 2),
        AutoMovieEngineVector3.create(x, y, length / 2),
        { color: DECK_RAIL_PAINT, surface: "steel" },
      );
    }
    builder.affordance({
      id: `${side}Rail`,
      kind: "bar",
      symmetry: "round",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(x, post, 0),
        UP,
        AutoMovieEngineVector3.create(0, 0, 1),
      ),
      extent: null,
      grip: "power",
      aperture: d.toprail,
      length,
    });
  }
  builder.affordance({
    id: "deck",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(ZERO),
    extent: null,
    width: beam - 2 * d.breadth,
    depth: length,
  });

  // The mass: steel's density times the plate's, the stanchions', the lower rails' and the toprails' volumes.
  const tube: number =
    Math.PI * ((d.toprail / 2) ** 2 - (d.toprail / 2 - d.wall) ** 2);
  const volume: number =
    beam * DECK_PLATE * length +
    2 *
      ((bays + 1) * d.breadth * d.thickness * post +
        (rails * Math.PI * (d.rail / 2) ** 2 + tube) * length);
  return {
    success: true,
    value: builder.build(
      draw.derive("mass", AutoMovieArchetypeDensity.STEEL * volume),
    ),
  };
}
