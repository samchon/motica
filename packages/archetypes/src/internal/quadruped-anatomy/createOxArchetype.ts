import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import { AutoMovieArchetypeOx } from "../../animals/AutoMovieArchetypeOx";
import { type AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { prepareQuadrupedEquipmentArchetype } from "../quadruped-equipment/prepareQuadrupedEquipmentArchetype";
import type { CreateCohortQuadrupedAddition } from "../quadruped-placement/CreateCohortQuadrupedAddition";
import type { CreateCohortQuadrupedAffordance } from "../quadruped-placement/CreateCohortQuadrupedAffordance";
import { createCohortQuadruped } from "../quadruped-placement/createCohortQuadruped";
import { OX_BODY_MEASURES } from "./OX_BODY_MEASURES";
import { OX_CONSTRUCTION } from "./OX_CONSTRUCTION";
import { attachQuadrupedHeadAttachmentArchetype } from "./attachQuadrupedHeadAttachmentArchetype";
import { buildOxBody } from "./buildOxBody";

/**
 * A coarse Kathani working-ox reference with horns and authored equipment,
 * declaring the roper's targets: `head` at the poll, `horns` between the horns'
 * bases and `hind` between the hocks.
 */
export function createOxArchetype(
  params: AutoMovieArchetypeOx.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  CreateCohortQuadrupedAffordance,
  AutoMovieArchetypeQuadrupedBody.Dimension
> {
  return createCohortQuadruped<"kathani-working-bullock">({
    kind: "ox",
    name: (): string => "Kathani working-ox prototype",
    names: ["kathani-working-bullock"],
    choices: ["kathani-working-bullock"],
    reference: "kathani-working-bullock",
    references: { "kathani-working-bullock": OX_BODY_MEASURES },
    body: (): AutoMovieArchetypeQuadrupedBody.IBody => buildOxBody(),
    params,
    seed,
    prepare: (
      rig: AutoMovieArchetypeQuadrupedBody.IRig,
      _cohort: "kathani-working-bullock",
      errors: IAutoMovieArchetypeError[],
    ): CreateCohortQuadrupedAddition => {
      const equipment:
        | ReturnType<typeof prepareQuadrupedEquipmentArchetype>
        | undefined =
        params.equipment === undefined
          ? undefined
          : prepareQuadrupedEquipmentArchetype(
              rig,
              params.equipment,
              "ox",
            );
      if (equipment?.success === false) errors.push(...equipment.errors);
      return (
        builder: AutoMovieArchetypeBuilder<
          CreateCohortQuadrupedAffordance,
          AutoMovieArchetypeQuadrupedBody.Dimension
        >,
      ): void => {
        const bases: IAutoMovieVector3[] = [];
        for (const [side, sign] of [
          ["left", 1],
          ["right", -1],
        ] as const) {
          const x: number = (sign * rig.headRadius) / 2;
          const y: number = rig.poll.y + rig.headRadius / 2;
          const hornRadius: number =
            OX_BODY_MEASURES.horn * OX_CONSTRUCTION.hornRadius;
          const horn: IAutoMovieVector3 =
            attachQuadrupedHeadAttachmentArchetype(
              rig,
              { x, y, z: rig.poll.z },
              hornRadius,
            );
          bases.push(horn);
          builder.rod(
            `${side}Horn`,
            hornRadius,
            horn,
            {
              x: horn.x + sign * OX_BODY_MEASURES.horn * Math.SQRT1_2,
              y: horn.y + OX_BODY_MEASURES.horn * Math.SQRT1_2,
              z: horn.z,
            },
            { color: "#c0ac7a" },
          );
          const earRadius: number =
            OX_BODY_MEASURES.ear * OX_CONSTRUCTION.earRadius;
          const ear: IAutoMovieVector3 =
            attachQuadrupedHeadAttachmentArchetype(
              rig,
              { x: sign * rig.headRadius, y: rig.poll.y, z: rig.poll.z },
              earRadius,
            );
          builder.rod(
            `${side}Ear`,
            earRadius,
            ear,
            {
              x: ear.x + sign * OX_BODY_MEASURES.ear,
              y: ear.y,
              z: ear.z,
            },
            { color: "#8a6a46" },
          );
        }
        // The roper's targets: the poll on the head's top, the horns' bases on the skull and the middle between the hocks a heel loop closes on.
        builder.affordance({
          id: "head",
          kind: "surface",
          direction: "normal",
          frame: AutoMovieArchetypeFrame.upright(rig.poll),
          extent: null,
          width: 2 * rig.headRadius,
        });
        builder.affordance({
          id: "horns",
          kind: "surface",
          direction: "normal",
          frame: AutoMovieArchetypeFrame.upright(
            AutoMovieEngineVector3.prepareLerp(bases[0]!, bases[1]!)(0.5),
          ),
          extent: null,
          width: AutoMovieEngineVector3.distance(bases[0]!, bases[1]!),
        });
        builder.affordance({
          id: "hind",
          kind: "surface",
          direction: "normal",
          frame: AutoMovieArchetypeFrame.upright(
            AutoMovieEngineVector3.prepareLerp(
              rig.limbs.leftHind[2]!,
              rig.limbs.rightHind[2]!,
            )(0.5),
          ),
          extent: null,
          width: AutoMovieEngineVector3.distance(
            rig.limbs.leftHind[2]!,
            rig.limbs.rightHind[2]!,
          ),
        });
        equipment?.value?.emit(builder);
      };
    },
  });
}
