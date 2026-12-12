import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../../core/IAutoMovieArchetypeBand";
import type { AutoMovieArchetypeBow } from "../../weapons/AutoMovieArchetypeBow";
import { BOW_BANDS } from "../archery-geometry/BOW_BANDS";
import { BOW_BRACES } from "./BOW_BRACES";
import { BOW_MODELS } from "./BOW_MODELS";
import { BOW_UNITS } from "./BOW_UNITS";
import { BOW_WEIGHTS } from "./BOW_WEIGHTS";
import type { IStageBowConstructionModel } from "./IStageBowConstructionModel";
import type { IStageBowConstructionWeight } from "./IStageBowConstructionWeight";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * Prepare the stored digital bow silhouette.
 *
 * Resolve a display model and dimensions on the original draw axes before
 * invoking the selected shape.
 *
 * @param kind The saved profile label.
 * @param build The selected digital shape and contact builder.
 * @param params See the input options of the selected form.
 * @param seed Uses the original named draw session to resolve omitted settings.
 * @returns The admitted digital model or authored input findings.
 */
export function buildStageBowConstruction(
  kind: AutoMovieArchetypeBow.Kind,
  params: Omit<AutoMovieArchetypeBow.IParams, "kind">,
  seed: number | undefined,
  build: (
    builder: AutoMovieArchetypeBuilder<
      AutoMovieArchetypeBow.Affordance,
      AutoMovieArchetypeBow.Dimension
    >,
    dimensions: Readonly<
      Partial<Record<AutoMovieArchetypeBow.Dimension, number>>
    >,
  ) => AutoMovieArchetype<
    AutoMovieArchetypeBow.Affordance,
    AutoMovieArchetypeBow.Dimension
  >,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeBow.Affordance,
  AutoMovieArchetypeBow.Dimension
> {
  if (!Object.hasOwn(BOW_BANDS, kind))
    return refuseArchetypeVariant("bow", "kind", kind, BOW_BANDS);
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeBow.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeBow.Dimension>(
      "bow",
      BOW_UNITS,
      seed,
      params,
      errors,
    );

  // A longbow is one of the three read approximations, its mass and draw whole; a recurve one of the maker's two lengths with its brace band; a horse bow one of the two read bows, drawn at one of its maker's draw weights.
  const model: IStageBowConstructionModel =
    draw.model<AutoMovieArchetypeBow.Model>(
      "model",
      params.model,
      BOW_MODELS[kind],
    );
  const weight: IStageBowConstructionWeight =
    draw.model<AutoMovieArchetypeBow.Weight>(
      "weight",
      params.weight,
      BOW_WEIGHTS[kind],
    );
  const bands: Readonly<
    Partial<Record<AutoMovieArchetypeBow.Dimension, IAutoMovieArchetypeBand>>
  > = {
    ...BOW_BANDS[kind],
    ...(model.name === undefined ? {} : BOW_BRACES[model.name]),
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const d: Partial<Record<AutoMovieArchetypeBow.Dimension, number>> = {
    ...draw.dimensions(bands, BOW_BANDS),
    ...model.figures,
    ...weight.figures,
  };
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeBow.Affordance,
    AutoMovieArchetypeBow.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "wood",
    id: params.id,
    name:
      kind === "longbow"
        ? "longbow"
        : kind === "recurve"
          ? "recurve bow"
          : kind === "crossbow"
            ? "crossbow"
            : "horse bow",
    draw,
  });
  return { success: true, value: build(builder, d) };
}
