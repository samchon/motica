import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import type { IAutoMovieArchetypeBand } from "../../core/IAutoMovieArchetypeBand";
import type { AutoMovieArchetypeHolster } from "../../weapons/AutoMovieArchetypeHolster";
import { HOLSTER_MODELS } from "../costume-fittings/HOLSTER_MODELS";
import { HOLSTER_SCABBARD_BLADES } from "../costume-fittings/HOLSTER_SCABBARD_BLADES";
import { HOLSTER_SHEATH_BLADES } from "../costume-fittings/HOLSTER_SHEATH_BLADES";
import { HOLSTER_SLOTS } from "../costume-fittings/HOLSTER_SLOTS";
import { HOLSTER_UNITS } from "../costume-fittings/HOLSTER_UNITS";
import { HOLSTER_BANDS } from "../wearable-geometry/HOLSTER_BANDS";
import { HOLSTER_BLADES } from "../wearable-geometry/HOLSTER_BLADES";
import type { IStageCarrierConstructionRide } from "./IStageCarrierConstructionRide";
import { STAGE_CARRIER_NAMES } from "./STAGE_CARRIER_NAMES";
import type { StageCarrierConstructionBuild } from "./StageCarrierConstructionBuild";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * Assemble a display carrier from its stored form.
 *
 * Draw the selected fit, mount height and slot count before attaching that
 * carrier's geometry and scene contacts.
 *
 * @param kind The selected carrier form.
 * @param build Adds the selected carrier geometry and wear contacts.
 * @param params The accepted dimensions and choices of the selected carrier.
 * @param seed Uses the original named draw session to resolve omitted settings.
 * @returns The admitted digital model or authored input findings.
 */
export function buildStageCarrierConstruction(
  kind: AutoMovieArchetypeHolster.Kind,
  params: Omit<AutoMovieArchetypeHolster.IParams, "kind">,
  seed: number | undefined,
  build: StageCarrierConstructionBuild,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeHolster.Affordance,
  AutoMovieArchetypeHolster.Dimension
> {
  if (!Object.hasOwn(HOLSTER_BANDS, kind))
    return refuseArchetypeVariant("holster", "kind", kind, HOLSTER_BANDS);
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeHolster.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeHolster.Dimension>(
      "holster",
      HOLSTER_UNITS,
      seed,
      params,
      errors,
    );

  // The slots a quiver holds, from one to the most its source holds.
  const slotted: AutoMovieArchetypeHolster.ISlots | undefined =
    HOLSTER_SLOTS[kind];
  const capacity: number | undefined = slotted?.capacity;
  const slots: number = params.slots ?? slotted?.slots ?? 0;
  if (params.slots !== undefined &&
      (capacity === undefined || !Number.isInteger(slots) || slots < 1 || slots > capacity))
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype: "holster",
      axis: "slots",
      value: params.slots,
      feasible:
        capacity === undefined
          ? { kind: "alternatives", values: ["quiver"] }
          : { kind: "range", minimum: 1, maximum: capacity, unit: "" },
      reason:
        capacity === undefined
          ? `a ${kind} has no slots`
          : `a ${kind} holds 1 to ${capacity}, not ${params.slots}`,
      fix:
        capacity === undefined
          ? "leave slots out, or choose a quiver"
          : "give a whole number of slots",
    }));
  // A holster rides at one of the maker's three heights; a scabbard or a sheath is made to one blade, its length and width that blade's with the maker's fit.
  const ride: IStageCarrierConstructionRide =
    draw.model<AutoMovieArchetypeHolster.Ride>(
      "model",
      params.model,
      HOLSTER_MODELS[kind],
    );
  const blades:
    | Readonly<
        Partial<
          Record<
            AutoMovieArchetypeHolster.Blade,
            AutoMovieArchetypeHolster.Fitted
          >
        >
      >
    | undefined =
    kind === "scabbard"
      ? HOLSTER_BLADES.scabbard
      : kind === "sheath"
        ? HOLSTER_BLADES.sheath
        : undefined;
  // The blade is picked by name; its fitted bands are what it gives, so it carries no figures.
  const figures: Partial<
    Record<
      AutoMovieArchetypeHolster.Blade,
      Readonly<Partial<Record<AutoMovieArchetypeHolster.Dimension, number>>>
    >
  > = {};
  if (kind === "scabbard")
    for (const name of HOLSTER_SCABBARD_BLADES) figures[name] = {};
  else if (kind === "sheath")
    for (const name of HOLSTER_SHEATH_BLADES) figures[name] = {};
  const blade: AutoMovieArchetypeHolster.Blade | undefined =
    draw.model<AutoMovieArchetypeHolster.Blade>(
      "blade",
      params.blade,
      blades === undefined ? undefined : figures,
    ).name;
  const fitted: Readonly<
    Partial<
      Record<AutoMovieArchetypeHolster.Dimension, IAutoMovieArchetypeBand>
    >
  > = blade === undefined || blades === undefined ? {} : blades[blade]!;
  const d: Partial<Record<AutoMovieArchetypeHolster.Dimension, number>> = {
    ...draw.dimensions(
      { ...HOLSTER_BANDS[kind], ...fitted },
      {
        ...HOLSTER_BANDS,
        ...HOLSTER_BLADES.scabbard,
        ...HOLSTER_BLADES.sheath,
      },
    ),
    ...ride.figures,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeHolster.Affordance,
    AutoMovieArchetypeHolster.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "soft",
    id: params.id,
    name: STAGE_CARRIER_NAMES[kind],
    draw,
  });
  build(builder, d, slots);
  return { success: true, value: builder.build(d.mass!) };
}
