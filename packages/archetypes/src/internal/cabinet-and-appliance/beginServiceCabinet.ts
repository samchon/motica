import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeMachine } from "../../architecture/AutoMovieArchetypeMachine";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { fixtureDrawMachine } from "../mounted-fixtures/fixtureDrawMachine";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import type { IServiceCabinetCabinet } from "./IServiceCabinetCabinet";
import { SERVICE_CABINET_BANDS } from "./SERVICE_CABINET_BANDS";
import { SERVICE_CABINET_MODELS } from "./SERVICE_CABINET_MODELS";

/**
 * Draw the measurements and place the cabinet on the floor.
 *
 * @param kind The fixed profile and model table to draw.
 * @param name Display name before the optional model name.
 * @param color The cabinet finish.
 * @param params The scene identifier, possibly a model choice, and fixed
 *   dimensions.
 * @param seed The seed for the unresolved draws.
 * @returns The cabinet's builder, mass and dimensions or independent input findings.
 */
export function beginServiceCabinet<Id extends string>(
  kind: AutoMovieArchetypeMachine.Kind,
  name: string,
  color: string,
  params: Omit<AutoMovieArchetypeMachine.IParams, "kind">,
  seed?: number,
): AutoMovieArchetype.IAdmission<IServiceCabinetCabinet<Id>> {
  if (!Object.hasOwn(SERVICE_CABINET_BANDS, kind))
    return refuseArchetypeVariant("machine", "kind", kind, SERVICE_CABINET_BANDS);
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeMachine.Dimension> =
    new AutoMovieArchetypeDrawSession(
      "machine",
      fixtureDrawMachine,
      seed,
      params,
      errors,
    );
  const model: AutoMovieArchetypeDrawSession.IModel<
    AutoMovieArchetypeMachine.Model,
    AutoMovieArchetypeMachine.Dimension
  > = draw.model("model", params.model, SERVICE_CABINET_MODELS[kind]);
  const d: Partial<Record<AutoMovieArchetypeMachine.Dimension, number>> = {
    ...draw.dimensions(SERVICE_CABINET_BANDS[kind], SERVICE_CABINET_BANDS),
    ...model.figures,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    Id,
    AutoMovieArchetypeMachine.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "metal",
    id: params.id,
    name: model.name === undefined ? name : `${name} ${model.name}`,
    draw,
  });
  const width: number = d.width!;
  const height: number = d.height!;
  const depth: number = d.depth!;
  builder.box(
    "cabinet",
    AutoMovieEngineVector3.create(width, height, depth),
    AutoMovieEngineVector3.create(0, height / 2, 0),
    {
      color,
      density: 0.4,
    },
  );
  return { success: true, value: { builder, width, height, depth, mass: d.mass! } };
}
