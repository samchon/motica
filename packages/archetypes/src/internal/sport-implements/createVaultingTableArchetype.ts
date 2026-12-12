import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeVaultingTable } from "../../sport/AutoMovieArchetypeVaultingTable";
import { VAULTING_TABLE_BANDS } from "./VAULTING_TABLE_BANDS";
import { VAULTING_TABLE_BASE } from "./VAULTING_TABLE_BASE";
import { VAULTING_TABLE_COLUMN } from "./VAULTING_TABLE_COLUMN";
import { VAULTING_TABLE_TOP } from "./VAULTING_TABLE_TOP";
import { VAULTING_TABLE_UNITS } from "./VAULTING_TABLE_UNITS";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A vaulting table: the padded top on a pedestal a gymnast's hands push off in
 * a vault.
 */
export function createVaultingTableArchetype(
  params: AutoMovieArchetypeVaultingTable.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeVaultingTable.Affordance,
  AutoMovieArchetypeVaultingTable.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeVaultingTable.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeVaultingTable.Dimension>(
      "vaultingTable",
      VAULTING_TABLE_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeVaultingTable.Kind = params.kind;
  if (!Object.hasOwn(VAULTING_TABLE_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, VAULTING_TABLE_BANDS);
  const d: Record<AutoMovieArchetypeVaultingTable.Dimension, number> =
    draw.dimensions(VAULTING_TABLE_BANDS[kind]);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeVaultingTable.Affordance,
    AutoMovieArchetypeVaultingTable.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "soft",
    id: params.id,
    name: "vaulting table",
    draw,
  });
  builder.box(
    "base",
    AutoMovieEngineVector3.create(d.width, VAULTING_TABLE_BASE, d.length),
    AutoMovieEngineVector3.create(0, VAULTING_TABLE_BASE / 2, 0),
    {
      color: "#55595f",
      density: 4,
    },
  );
  builder.rod(
    "column",
    VAULTING_TABLE_COLUMN / 2,
    AutoMovieEngineVector3.create(0, VAULTING_TABLE_BASE, 0),
    AutoMovieEngineVector3.create(0, d.height - VAULTING_TABLE_TOP, 0),
    { color: "#55595f", density: 4 },
  );
  builder.box(
    "top",
    AutoMovieEngineVector3.create(d.width, VAULTING_TABLE_TOP, d.length),
    AutoMovieEngineVector3.create(0, d.height - VAULTING_TABLE_TOP / 2, 0),
    {
      color: "#2f5d9e",
    },
  );
  builder.affordance({
    id: "surface",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, d.height, 0),
    ),
    extent: null,
    width: d.width,
    depth: d.length,
  });
  return { success: true, value: builder.build(d.mass) };
}
