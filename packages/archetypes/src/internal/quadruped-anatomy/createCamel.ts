import type { AutoMovieArchetypeCamel } from "../../animals/AutoMovieArchetypeCamel";
import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetypeQuadrupedEquipment } from "../../animals/AutoMovieArchetypeQuadrupedEquipment";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { prepareQuadrupedEquipmentArchetype } from "../quadruped-equipment/prepareQuadrupedEquipmentArchetype";
import type { CreateCohortQuadrupedAddition } from "../quadruped-placement/CreateCohortQuadrupedAddition";
import type { CreateCohortQuadrupedAffordance } from "../quadruped-placement/CreateCohortQuadrupedAffordance";
import { createCohortQuadruped } from "../quadruped-placement/createCohortQuadruped";
import { CAMEL_COHORTS_DEFAULT } from "./CAMEL_COHORTS_DEFAULT";
import { CAMEL_COHORTS_DRAW } from "./CAMEL_COHORTS_DRAW";
import { CAMEL_COHORTS_MEASURES } from "./CAMEL_COHORTS_MEASURES";
import { CAMEL_COHORTS_NAMES } from "./CAMEL_COHORTS_NAMES";
import { CAMEL_CONSTRUCTION } from "./CAMEL_CONSTRUCTION";
import type { CamelCohortsName } from "./CamelCohortsName";
import type { ICamelCohortsMeasures } from "./ICamelCohortsMeasures";
import { buildCamelBody } from "./buildCamelBody";

/**
 * A coarse single-hump dromedary reference with an explicitly authored pack or
 * lead.
 * @param params Positive authored whole-model kilograms, optional fixed
 * reference, timing coordinate and equipment.
 * @param seed Without a fixed cohort, selects one whole Maur1-Maur5 mean;
 * seedless construction retains the pooled mean.
 * @returns The hump-bearing model or independent construction findings.
 */
export function createCamel(
  params: AutoMovieArchetypeCamel.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  CreateCohortQuadrupedAffordance,
  AutoMovieArchetypeQuadrupedBody.Dimension
> {
  return createCohortQuadruped<CamelCohortsName>({
    kind: "camel",
    name: (): string => "Mauritanian dromedary prototype",
    names: CAMEL_COHORTS_NAMES,
    choices: CAMEL_COHORTS_DRAW,
    reference: CAMEL_COHORTS_DEFAULT,
    cohort: params.cohort,
    references: CAMEL_COHORTS_MEASURES,
    body: (cohort: CamelCohortsName): AutoMovieArchetypeQuadrupedBody.IBody =>
      buildCamelBody(undefined, cohort),
    params,
    seed,
    prepare: (
      rig: AutoMovieArchetypeQuadrupedBody.IRig,
      cohort: CamelCohortsName,
      errors: IAutoMovieArchetypeError[],
    ): CreateCohortQuadrupedAddition => {
      const m: Readonly<ICamelCohortsMeasures> = CAMEL_COHORTS_MEASURES[cohort];
      const hump: AutoMovieArchetypeQuadrupedEquipment.ISphere = {
        id: "hump",
        radius: m.withers * CAMEL_CONSTRUCTION.humpRadius,
        centre: {
          x: 0,
          y: rig.back,
          z: -rig.trunk * CAMEL_CONSTRUCTION.humpBehind,
        },
      };
      const equipment:
        | ReturnType<typeof prepareQuadrupedEquipmentArchetype>
        | undefined =
        params.equipment === undefined
          ? undefined
          : prepareQuadrupedEquipmentArchetype(
              rig,
              params.equipment,
              "camel",
              [hump],
            );
      if (equipment?.success === false) errors.push(...equipment.errors);
      return (
        builder: AutoMovieArchetypeBuilder<
          CreateCohortQuadrupedAffordance,
          AutoMovieArchetypeQuadrupedBody.Dimension
        >,
      ): void => {
        builder.ball(hump.id, hump.radius, hump.centre, { color: "#ae8b59" });
        equipment?.value?.emit(builder);
      };
    },
  });
}
