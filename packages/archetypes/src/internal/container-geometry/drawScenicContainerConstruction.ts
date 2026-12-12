import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import type { CreateScenicContainerDimension } from "./CreateScenicContainerDimension";
import type { CreateScenicContainerKind } from "./CreateScenicContainerKind";
import type { ICreateScenicContainerParams } from "./ICreateScenicContainerParams";
import type { IScenicContainerConstructionDrawResult } from "./IScenicContainerConstructionDrawResult";
import { SCENIC_CONTAINER_BANDS } from "./SCENIC_CONTAINER_BANDS";
import { SCENIC_CONTAINER_CONSTRUCTION_NAMES } from "./SCENIC_CONTAINER_CONSTRUCTION_NAMES";
import { SCENIC_CONTAINER_UNITS } from "./SCENIC_CONTAINER_UNITS";
import type { ScenicContainerConstructionBuilder } from "./ScenicContainerConstructionBuilder";
import type { ScenicContainerConstructionDrawContact } from "./ScenicContainerConstructionDrawContact";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * Draw the four dimensions for the selected shape before building its solids.
 */
export function drawScenicContainerConstruction<Id extends ScenicContainerConstructionDrawContact>(
  kind: CreateScenicContainerKind,
  params: Omit<ICreateScenicContainerParams, "kind">,
  seed?: number,
): AutoMovieArchetype.IAdmission<IScenicContainerConstructionDrawResult<Id>> {
  if (!Object.hasOwn(SCENIC_CONTAINER_BANDS, kind))
    return refuseArchetypeVariant("scenicContainer", "kind", kind, SCENIC_CONTAINER_BANDS);
  const errors: IAutoMovieArchetypeError[] = [];
  const session: AutoMovieArchetypeDrawSession<CreateScenicContainerDimension> =
    new AutoMovieArchetypeDrawSession(
      "scenicContainer",
      SCENIC_CONTAINER_UNITS,
      seed,
      params,
      errors,
    );
  const dimensions: Record<CreateScenicContainerDimension, number> =
    session.dimensions(SCENIC_CONTAINER_BANDS[kind]);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: ScenicContainerConstructionBuilder<Id> = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic:
      kind === "moldedCrate" || kind === "cargoPod" ? "plastic" : "wood",
    id: params.id,
    name: SCENIC_CONTAINER_CONSTRUCTION_NAMES[kind],
    draw: session,
  });

  return { success: true, value: { builder, dimensions } };
}
