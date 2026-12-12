import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import { AutoMovieArchetypeDeer } from "../../animals/AutoMovieArchetypeDeer";
import { type AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import type { CreateCohortQuadrupedAddition } from "../quadruped-placement/CreateCohortQuadrupedAddition";
import type { CreateCohortQuadrupedAffordance } from "../quadruped-placement/CreateCohortQuadrupedAffordance";
import { createCohortQuadruped } from "../quadruped-placement/createCohortQuadruped";
import { DEER_ANTLERS } from "./DEER_ANTLERS";
import { DEER_COHORTS_DEFAULT } from "./DEER_COHORTS_DEFAULT";
import { DEER_COHORTS_MEASURES } from "./DEER_COHORTS_MEASURES";
import { DEER_COHORTS_NAMES } from "./DEER_COHORTS_NAMES";
import { DEER_CONSTRUCTION } from "./DEER_CONSTRUCTION";
import type { DeerCohortsName } from "./DeerCohortsName";
import { attachQuadrupedHeadAttachmentArchetype } from "./attachQuadrupedHeadAttachmentArchetype";
import { buildDeerBody } from "./buildDeerBody";

/**
 * A coarse adult Boso sika reference with sex-matched controls and male
 * antlers.
 */
export function createDeerArchetype(
  params: AutoMovieArchetypeDeer.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  CreateCohortQuadrupedAffordance,
  AutoMovieArchetypeQuadrupedBody.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  if (params.lead !== undefined && params.mass === undefined)
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype: "deer",
      axis: "mass",
      value: null,
      feasible: { kind: "range", minimum: 0, maximum: null, unit: "kg", open: "minimum" },
      reason:
        "the bare animal's cohort mean does not measure authored lead equipment",
      fix: "supply the complete authored model mass when adding equipment",
    }));
  return createCohortQuadruped<DeerCohortsName>({
    kind: "deer",
    name: (cohort: DeerCohortsName): string =>
      cohort === "boso-adult-male"
        ? "adult male Boso sika prototype"
        : "adult female Boso sika prototype",
    names: DEER_COHORTS_NAMES,
    choices:
      params.antlers === true ? ["boso-adult-male"] : DEER_COHORTS_NAMES,
    reference: DEER_COHORTS_DEFAULT,
    cohort: params.cohort,
    references: DEER_COHORTS_MEASURES,
    body: (cohort: DeerCohortsName): AutoMovieArchetypeQuadrupedBody.IBody =>
      buildDeerBody(undefined, cohort),
    params,
    errors,
    seed,
    prepare: (
      rig: AutoMovieArchetypeQuadrupedBody.IRig,
      cohort: DeerCohortsName,
      equipment: IAutoMovieArchetypeError[],
    ): CreateCohortQuadrupedAddition | undefined => {
      if (cohort === "boso-adult-female") {
        if (params.antlers === true)
          equipment.push(createArchetypeError({
            kind: "parameter",
            archetype: "deer",
            axis: "antlers",
            value: true,
            feasible: { kind: "alternatives", values: ["false"] },
            reason:
              "the female reference has no sourced male antler geometry",
            fix: "omit antlers or select the adult male reference",
          }));
        return;
      }
      if (params.antlers === false) return;
      const radius: number =
        (DEER_ANTLERS.baseLong + DEER_ANTLERS.baseShort) / 4;
      const base: IAutoMovieVector3 =
        attachQuadrupedHeadAttachmentArchetype(
          rig,
          {
            x: rig.poll.x + rig.headRadius,
            y: rig.poll.y + rig.headRadius,
            z: rig.poll.z,
          },
          radius,
        );
      const root: number = base.x - rig.poll.x;
      const lateral: number = DEER_ANTLERS.tipWidth / 2 - root;
      // A tip spacing wider than the beam leaves it no rise.
      const riseSquared: number =
        DEER_ANTLERS.curve * DEER_ANTLERS.curve -
        lateral * lateral;
      if (riseSquared <= 0)
        throw new RangeError(
          "The seated antler must preserve a positive beam rise at its declared length and tip spacing",
        );
      const rise: number = Math.sqrt(riseSquared);
      return (
        builder: AutoMovieArchetypeBuilder<
          CreateCohortQuadrupedAffordance,
          AutoMovieArchetypeQuadrupedBody.Dimension
        >,
      ): void => {
        for (const [side, sign] of [
          ["left", 1],
          ["right", -1],
        ] as const) {
          builder.rod(
            `${side}Antler`,
            radius,
            { x: rig.poll.x + sign * root, y: base.y, z: base.z },
            {
              x: rig.poll.x + (sign * DEER_ANTLERS.tipWidth) / 2,
              y: base.y + rise,
              z: base.z,
            },
            { color: "#b2a184" },
          );
          for (let i: number = 1; i <= DEER_CONSTRUCTION.tines; i++) {
            const share: number = i / (DEER_CONSTRUCTION.tines + 1);
            const startX: number =
              rig.poll.x + sign * (root + lateral * share);
            const startY: number = base.y + rise * share;
            const length: number =
              DEER_ANTLERS.curve * DEER_CONSTRUCTION.tineLength;
            builder.rod(
              `${side}AntlerTine${i}`,
              radius * DEER_CONSTRUCTION.tineRadius,
              { x: startX, y: startY, z: base.z },
              {
                x: startX,
                y: startY + length * Math.SQRT1_2,
                z: base.z + length * Math.SQRT1_2,
              },
              { color: "#b2a184" },
            );
          }
        }
      };
    },
  });
}
