import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieBodyMeasure,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeConvexCell } from "../../core/AutoMovieArchetypeConvexCell";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import type { AutoMovieArchetypeArmour } from "../../weapons/AutoMovieArchetypeArmour";
import { ARMOUR_BANDS } from "./ARMOUR_BANDS";
import { ARMOUR_GLANCE } from "./ARMOUR_GLANCE";
import { ARMOUR_MODELS } from "./ARMOUR_MODELS";
import { ARMOUR_UNITS } from "./ARMOUR_UNITS";
import type { IArmourProfileCell } from "./IArmourProfileCell";
import type { IArmourProfileProfile } from "./IArmourProfileProfile";
import type { ICostumeConstructionSteel } from "./ICostumeConstructionSteel";
import { admitCostumeMeasure } from "./admitCostumeMeasure";
import { createArmourProfile } from "./createArmourProfile";

/**
 * Fit a digital costume piece from its admitted record.
 *
 * Each type builds its hollow form. The pre-fit record determines its saved
 * dimensions and the wear frame stays at the model origin.
 *
 * @param kind The selected costume form.
 * @param params An optional body measure along with the corresponding costume
 *   record and dimensions.
 * @param seed Uses the original named draw session to resolve omitted
 *   settings.
 * @param cellsOf Builds the hollow costume shell cells.
 * @returns The fitted model or independent errors for the selected profile.
 */
export function buildCostumeConstruction(
  kind: AutoMovieArchetypeArmour.Kind,
  params: Omit<AutoMovieArchetypeArmour.IParams, "kind">,
  seed: number | undefined,
  cellsOf: (profile: IArmourProfileProfile) => readonly IArmourProfileCell[]
    | AutoMovieArchetype.IAdmission<readonly IArmourProfileCell[]>,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeArmour.IAssemblyModel> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeArmour.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeArmour.Dimension>(
      "armour",
      ARMOUR_UNITS,
      seed,
      params,
      errors,
    );

  const model: AutoMovieArchetypeDrawSession.IModel<
    AutoMovieArchetypeArmour.Model,
    AutoMovieArchetypeArmour.Dimension
  > = draw.model<AutoMovieArchetypeArmour.Model>(
    "model",
    params.model,
    ARMOUR_MODELS[kind],
  );
  const d: Partial<Record<AutoMovieArchetypeArmour.Dimension, number>> = {
    ...draw.dimensions(ARMOUR_BANDS[kind], ARMOUR_BANDS),
    ...model.figures,
  };
  const m: Partial<IAutoMovieBodyMeasure> | undefined = params.measure;
  if (m !== undefined) errors.push(...admitCostumeMeasure(kind, m));
  if (errors.length !== 0) return refusedArchetypeConstruction(errors);
  if (model.name === undefined)
    throw new Error(`Missing armour catalogue for ${kind}`);
  const fitted: ReturnType<typeof createArmourProfile> = createArmourProfile(kind, model.name, d, m);
  if (!fitted.success) return fitted;
  const profile: IArmourProfileProfile = fitted.value;
  const formed: ReturnType<typeof cellsOf> = cellsOf(profile);
  if ("success" in formed && !formed.success) return formed;
  const cells: readonly IArmourProfileCell[] = "success" in formed ? formed.value : formed;
  const warnings: readonly IAutoMovieArchetypeError[] = [
    ...(fitted.warnings ?? []),
    ...("success" in formed ? formed.warnings ?? [] : []),
  ];
  const steel: ICostumeConstructionSteel = {
    color: "#8f979e",
    surface: "steel",
  };
  // Each cell is admitted once, shared by the piece and the segment holding it.
  const admitted: readonly {
    cell: IArmourProfileCell;
    convex: AutoMovieArchetypeConvexCell.ICell;
  }[] = cells.map((cell: IArmourProfileCell) => ({
    cell,
    convex: cell.prepared ?? AutoMovieArchetypeConvexCell.of(cell.points),
  }));
  const id: string = params.id ?? draw.archetype;
  const volume: number = admitted.reduce(
    (sum: number, { convex }): number => sum + convex.volume,
    0,
  );
  // A piece riding several bones splits into a model per bone, each the
  // piece's steel by its cells' share of the volume.
  const bones: readonly (AutoMovieArchetypeArmour.SegmentBone | undefined)[] = [
    ...new Set(admitted.map(({ cell }) => cell.bone)),
  ];
  const segments: readonly AutoMovieArchetypeArmour.ISegment[] =
    bones.length === 1
      ? []
      : bones.map(
          (
            bone: AutoMovieArchetypeArmour.SegmentBone | undefined,
          ): AutoMovieArchetypeArmour.ISegment => {
            const held: typeof admitted = admitted.filter(
              ({ cell }): boolean => cell.bone === bone,
            );
            const share: number = held.reduce(
              (sum: number, { convex }): number => sum + convex.volume,
              0,
            );
            return {
              bone: bone ?? null,
              model: construct(
                bone === undefined ? id : `${id}-${bone}`,
                held,
                (d.mass! * share) / volume,
                undefined,
              ),
            };
          },
        );
  return {
    success: true,
    ...(warnings.length === 0 ? {} : { warnings }),
    value: construct(id, admitted, d.mass!, {
      kind: "armour",
      fitted: m ?? null,
      height: profile.outer.y,
      segments,
    }),
  };

  /** One model of the given cells, its `wear` socket at the origin. */
  function construct(
    named: string,
    held: typeof admitted,
    mass: number,
    record: AutoMovieArchetypeArmour.IRecord | undefined,
  ): AutoMovieArchetype<
    AutoMovieArchetypeArmour.Affordance,
    AutoMovieArchetypeArmour.Dimension
  > {
    const builder: AutoMovieArchetypeBuilder<
      AutoMovieArchetypeArmour.Affordance,
      AutoMovieArchetypeArmour.Dimension
    > = new AutoMovieArchetypeBuilder({
      id: named,
      name: kind,
      material: "steel",
      draw,
    });
    for (const { cell, convex } of held)
      builder.convex(cell.id, convex, AutoMovieEngineVector3.create(0, 0, 0), {
        ...(kind === "mail"
          ? { color: "#6f757b", surface: "steel" as const }
          : steel),
        ...(cell.rotation === undefined ? {} : { rotation: cell.rotation }),
      });
    builder.affordance({
      id: "wear",
      kind: "socket",
      frame: AutoMovieArchetypeFrame.upright(
        AutoMovieEngineVector3.create(0, 0, 0),
      ),
      extent: null,
    });
    if (record !== undefined) builder.publish(record);

    // Plate publishes provisional glance metadata; current flight/melee outcomes do not consume it. Mail declares none.
    return builder.build(mass, {
      rests: "steel",
      ...(kind === "mail" ? {} : { outcome: { glance: ARMOUR_GLANCE } }),
    });
  }
}
