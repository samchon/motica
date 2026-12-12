import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import type { AutoMovieArchetypeBed } from "../../furniture/AutoMovieArchetypeBed";
import { BED_BANDS } from "./BED_BANDS";
import { BED_UNITS } from "./BED_UNITS";
import type { BedConstructionBuilder } from "./BedConstructionBuilder";
import type { IBedConstructionDrawn } from "./IBedConstructionDrawn";
import { MATTRESS_SIZES } from "./MATTRESS_SIZES";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * Select the existing size, then draw the remaining dimensions in the saved
 * stream.
 */
export function drawBedConstruction<Id extends AutoMovieArchetypeBed.Affordance>(
  kind: AutoMovieArchetypeBed.Kind,
  params: Omit<AutoMovieArchetypeBed.IParams, "kind">,
  seed?: number,
): AutoMovieArchetype.IAdmission<IBedConstructionDrawn<Id>> {
  if (!Object.hasOwn(BED_BANDS, kind))
    return refuseArchetypeVariant("bed", "kind", kind, BED_BANDS);
  const errors: IAutoMovieArchetypeError[] = [];
  const session: AutoMovieArchetypeDrawSession<AutoMovieArchetypeBed.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeBed.Dimension>(
      "bed",
      BED_UNITS,
      seed,
      params,
      errors,
    );
  const size: Readonly<
    Partial<Record<AutoMovieArchetypeBed.Dimension, number>>
  > = session.model<AutoMovieArchetypeBed.Mattress>(
    "size",
    params.size,
    MATTRESS_SIZES[kind],
  ).figures;
  const d: Partial<Record<AutoMovieArchetypeBed.Dimension, number>> = {
    ...session.dimensions(BED_BANDS[kind], BED_BANDS),
    ...size,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: BedConstructionBuilder<Id> = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "soft",
    id: params.id,
    name:
      kind === "mattress"
        ? "mattress"
        : kind === "gurney"
          ? "stretcher"
          : `${kind} bed`,
    draw: session,
  });
  return { success: true, value: { builder, d } };
}
