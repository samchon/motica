import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import type { AutoMovieArchetypeBoat } from "../../vehicles/AutoMovieArchetypeBoat";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { UP } from "../world-axes/UP";
import { BOAT_HULL_PAINT } from "./BOAT_HULL_PAINT";
import { BOAT_HULL_WOOD } from "./BOAT_HULL_WOOD";
import { BOAT_MODELS } from "./BOAT_MODELS";
import { BOAT_RECIPE_BANDS } from "./BOAT_RECIPE_BANDS";
import { BOAT_RECIPE_DRAFT } from "./BOAT_RECIPE_DRAFT";
import { BOAT_RECIPE_ESTIMATES } from "./BOAT_RECIPE_ESTIMATES";
import { BOAT_RECIPE_RAIL } from "./BOAT_RECIPE_RAIL";
import { BOAT_RECIPE_TRANSOM } from "./BOAT_RECIPE_TRANSOM";
import { BOAT_RECIPE_UNITS } from "./BOAT_RECIPE_UNITS";
import type { BoatConstructionOutfit } from "./BoatConstructionOutfit";
import type { IBoatHullModel } from "./IBoatHullModel";
import type { IBoatLayup } from "./IBoatLayup";
import type { IBoatOarsBladeResult } from "./IBoatOarsBladeResult";
import { bladeBoatOars } from "./bladeBoatOars";
import { panelBoatHull } from "./panelBoatHull";

/**
 * Assemble a boat with its fixed, positive-Z bow.
 *
 * The hull model and material determine the bottom and the gunwale around the
 * waterline. The outfitting callback owns the contacts beyond the hull.
 *
 * @param kind The fixed hull form.
 * @param params The hull's authored options.
 * @param seed Uses the original named draw session to resolve omitted
 *   settings.
 * @param outfit Adds the form's seats and other interior equipment.
 * @returns The digital model and contact frames, or all independent findings.
 */
export function buildBoatConstruction(
  kind: AutoMovieArchetypeBoat.Kind,
  params: Omit<AutoMovieArchetypeBoat.IParams, "kind">,
  seed: number | undefined,
  outfit: BoatConstructionOutfit,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeBoat.Affordance,
  AutoMovieArchetypeBoat.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeBoat.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeBoat.Dimension>(
      "boat",
      BOAT_RECIPE_UNITS,
      seed,
      params,
      errors,
    );
  // One read hull whole and, for a canoe, one of its layups; a rowboat's blades are the oar its span calls for.
  const hull: IBoatHullModel = draw.model<AutoMovieArchetypeBoat.Model>(
    "model",
    params.model,
    BOAT_MODELS.hulls[kind],
  );
  const layup: IBoatLayup | undefined = hull.name !== undefined || params.model === undefined
    ? draw.model<AutoMovieArchetypeBoat.Layup>(
        "layup",
        params.layup,
        hull.name === undefined ? undefined : BOAT_MODELS.layups[hull.name],
      )
    : undefined;
  const drawn: Partial<Record<AutoMovieArchetypeBoat.Dimension, number>> = {
    ...draw.dimensions(BOAT_RECIPE_BANDS[kind], BOAT_RECIPE_BANDS),
    ...hull.figures,
    ...layup?.figures,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  // A rowboat's blades follow its beam, by the oar its span calls for: derived, not drawn.
  const blade: IBoatOarsBladeResult | undefined =
    kind === "rowboat" ? bladeBoatOars(drawn.beam!) : undefined;
  const d: Partial<Record<AutoMovieArchetypeBoat.Dimension, number>> =
    blade === undefined
      ? drawn
      : {
          ...drawn,
          bladeLength: draw.derive("bladeLength", blade.bladeLength),
          bladeWidth: draw.derive("bladeWidth", blade.bladeWidth),
        };
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeBoat.Affordance,
    AutoMovieArchetypeBoat.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "wood",
    id: params.id,
    name: kind === "launch" ? "pulling boat" : kind,
    draw,
  });
  const length: number = d.length!;
  const beam: number = d.beam!;
  const draft: number = d.draft ?? BOAT_RECIPE_DRAFT[kind];
  const bottom: number = -draft;
  const gunwale: number = d.depth! - draft;
  const stern: number = kind === "canoe" ? 0 : (BOAT_RECIPE_TRANSOM * beam) / 2;
  const ends: number = kind === "canoe" ? bottom + d.endHeight! : gunwale;

  // The hull: a bottom, and each side in two flat panels, aft from the transom's corner (a canoe's stern post) to the widest beam amidships, and forward to the stem.
  builder.box(
    "bottom",
    AutoMovieEngineVector3.create(
      beam * BOAT_RECIPE_ESTIMATES.bottom.beam,
      BOAT_RECIPE_ESTIMATES.bottom.thickness,
      length * BOAT_RECIPE_ESTIMATES.bottom.length,
    ),
    AutoMovieEngineVector3.create(
      0,
      bottom + BOAT_RECIPE_ESTIMATES.bottom.thickness / 2,
      0,
    ),
    { color: BOAT_HULL_PAINT, surface: "wood" },
  );
  for (const [side, sign] of [
    ["left", 1],
    ["right", -1],
  ] as const) {
    panelBoatHull(
      builder,
      `side-${side}-aft`,
      AutoMovieEngineVector3.create(sign * stern, 0, -length / 2),
      AutoMovieEngineVector3.create((sign * beam) / 2, 0, 0),
      bottom,
      gunwale,
    );
    panelBoatHull(
      builder,
      `side-${side}-fore`,
      AutoMovieEngineVector3.create((sign * beam) / 2, 0, 0),
      AutoMovieEngineVector3.create(0, 0, length / 2),
      bottom,
      gunwale,
    );
  }
  builder.box(
    "stem",
    AutoMovieEngineVector3.create(
      BOAT_RECIPE_ESTIMATES.post,
      ends - bottom,
      BOAT_RECIPE_ESTIMATES.post,
    ),
    AutoMovieEngineVector3.create(0, (ends + bottom) / 2, length / 2),
    { color: BOAT_HULL_PAINT },
  );
  if (stern === 0)
    builder.box(
      "sternpost",
      AutoMovieEngineVector3.create(
        BOAT_RECIPE_ESTIMATES.post,
        ends - bottom,
        BOAT_RECIPE_ESTIMATES.post,
      ),
      AutoMovieEngineVector3.create(0, (ends + bottom) / 2, -length / 2),
      { color: BOAT_HULL_PAINT },
    );
  if (stern > 0)
    builder.box(
      "transom",
      AutoMovieEngineVector3.create(
        2 * stern,
        gunwale - bottom,
        BOAT_RECIPE_ESTIMATES.transom,
      ),
      AutoMovieEngineVector3.create(0, (gunwale + bottom) / 2, -length / 2),
      { color: BOAT_HULL_PAINT },
    );

  // The floorboards lie on the bottom board, and people stand on their top.
  const floor: number =
    bottom +
    BOAT_RECIPE_ESTIMATES.bottom.thickness +
    BOAT_RECIPE_ESTIMATES.floor.thickness;
  builder.box(
    "floor",
    AutoMovieEngineVector3.create(
      beam * BOAT_RECIPE_ESTIMATES.floor.beam,
      BOAT_RECIPE_ESTIMATES.floor.thickness,
      length * BOAT_RECIPE_ESTIMATES.floor.length,
    ),
    AutoMovieEngineVector3.create(
      0,
      floor - BOAT_RECIPE_ESTIMATES.floor.thickness / 2,
      0,
    ),
    { color: BOAT_HULL_WOOD, surface: "wood" },
  );
  builder.affordance({
    id: "floor",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, floor, 0),
    ),
    extent: null,
    width: beam * BOAT_RECIPE_ESTIMATES.floor.beam,
    depth: length * BOAT_RECIPE_ESTIMATES.floor.length,
  });
  builder.rod(
    "gunwale",
    BOAT_RECIPE_RAIL / 2,
    AutoMovieEngineVector3.create(beam / 2, gunwale, -length / 8),
    AutoMovieEngineVector3.create(beam / 2, gunwale, length / 8),
    { color: BOAT_HULL_WOOD, surface: "wood" },
  );
  builder.affordance({
    id: "gunwale",
    kind: "bar",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(beam / 2, gunwale, 0),
      UP,
      AutoMovieEngineVector3.create(0, 0, 1),
    ),
    extent: null,
    grip: "power",
    aperture: BOAT_RECIPE_RAIL,
    length: length / 4,
  });
  builder.affordance({
    id: "bow",
    kind: "ledge",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(
        0,
        ends,
        length / 2 - BOAT_RECIPE_ESTIMATES.ledge / 2,
      ),
    ),
    extent: null,
    length: BOAT_RECIPE_ESTIMATES.ledge,
  });
  builder.affordance({
    id: "stern",
    kind: "ledge",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(
        0,
        ends,
        -length / 2 + BOAT_RECIPE_ESTIMATES.ledge / 2,
      ),
    ),
    extent: null,
    length: Math.max(2 * stern, BOAT_RECIPE_ESTIMATES.ledge),
  });

  outfit(builder, { d, length, beam, bottom, gunwale, stern });
  return { success: true, value: builder.build(d.mass!) };
}
