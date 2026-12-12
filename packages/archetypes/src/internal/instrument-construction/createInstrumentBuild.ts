import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import type { AutoMovieArchetypeInstrument } from "../../music/AutoMovieArchetypeInstrument";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { INSTRUMENT_BANDS } from "./INSTRUMENT_BANDS";
import { INSTRUMENT_BUILD_UNITS } from "./INSTRUMENT_BUILD_UNITS";

/**
 * Build one instrument in the original seed namespace and return its local
 * parts and contacts.
 */
export function createInstrumentBuild<Id extends AutoMovieArchetypeInstrument.Affordance>(
  kind: AutoMovieArchetypeInstrument.Kind,
  name: string,
  params: Readonly<
    Partial<Omit<AutoMovieArchetypeInstrument.IParams, "kind">>
  >,
  seed: number | undefined,
  construct: (
    builder: AutoMovieArchetypeBuilder<
      Id,
      AutoMovieArchetypeInstrument.Dimension
    >,
    dimensions: Partial<
      Record<AutoMovieArchetypeInstrument.Dimension, number>
    >,
  ) => void,
): AutoMovieArchetype.IConstruction<Id, AutoMovieArchetypeInstrument.Dimension> {
  if (!Object.hasOwn(INSTRUMENT_BANDS, kind))
    return refuseArchetypeVariant("instrument", "kind", kind, INSTRUMENT_BANDS);
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeInstrument.Dimension> =
    new AutoMovieArchetypeDrawSession(
      "instrument",
      INSTRUMENT_BUILD_UNITS,
      seed,
      params,
      errors,
    );
  const dimensions: Partial<
    Record<AutoMovieArchetypeInstrument.Dimension, number>
  > = draw.dimensions(INSTRUMENT_BANDS[kind], INSTRUMENT_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    Id,
    AutoMovieArchetypeInstrument.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: kind === "bugle" ? "metal" : "wood",
    id: params.id,
    name,
    draw,
  });
  construct(builder, dimensions);
  return { success: true, value: builder.build(dimensions.mass!) };
}
