import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import type { AutoMovieArchetypeStorage } from "../../furniture/AutoMovieArchetypeStorage";
import type { IStorageMechanismsDrawn } from "./IStorageMechanismsDrawn";
import { STORAGE_BANDS } from "./STORAGE_BANDS";
import { STORAGE_MECHANISMS_NAMES } from "./STORAGE_MECHANISMS_NAMES";
import { STORAGE_MODELS } from "./STORAGE_MODELS";
import { STORAGE_UNITS } from "./STORAGE_UNITS";
import type { StorageMechanismsBuilder } from "./StorageMechanismsBuilder";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * Pick the recorded hinge or slide model and use its figures in the saved
 * dimension stream.
 */
export function drawStorageMechanisms<Id extends AutoMovieArchetypeStorage.Affordance>(
  kind: AutoMovieArchetypeStorage.Kind,
  params: Omit<AutoMovieArchetypeStorage.IParams, "kind">,
  seed?: number,
): AutoMovieArchetype.IAdmission<IStorageMechanismsDrawn<Id>> {
  if (!Object.hasOwn(STORAGE_BANDS, kind))
    return refuseArchetypeVariant("storage", "kind", kind, STORAGE_BANDS);
  const errors: IAutoMovieArchetypeError[] = [];
  const session: AutoMovieArchetypeDrawSession<AutoMovieArchetypeStorage.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeStorage.Dimension>(
      "storage",
      STORAGE_UNITS,
      seed,
      params,
      errors,
    );
  const model: Readonly<
    Partial<Record<AutoMovieArchetypeStorage.Dimension, number>>
  > = session.model<AutoMovieArchetypeStorage.Model>(
    "model",
    params.model,
    STORAGE_MODELS[kind],
  ).figures;
  const d: Partial<Record<AutoMovieArchetypeStorage.Dimension, number>> = {
    ...session.dimensions(STORAGE_BANDS[kind], STORAGE_BANDS),
    ...model,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: StorageMechanismsBuilder<Id> = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: kind === "filingCabinet" || kind === "locker" ? "metal" : "wood",
    id: params.id,
    name: STORAGE_MECHANISMS_NAMES[kind],
    draw: session,
  });
  return { success: true, value: { builder, d } };
}
