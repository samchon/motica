import type {
  AutoMovieQuadrupedLink,
  IAutoMovieArticulatedRig,
  IAutoMovieLinkBody,
  IAutoMovieModelPart,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeConvexCell } from "../../core/AutoMovieArchetypeConvexCell";
import { AutoMovieArchetypeMass } from "../../core/AutoMovieArchetypeMass";
import { QUADRUPED_SKELETON_BONES } from "../quadruped-anatomy/QUADRUPED_SKELETON_BONES";
import { QUADRUPED_ENTITY_IDENTITY } from "./QUADRUPED_ENTITY_IDENTITY";
import { linkQuadrupedEntityBone } from "./linkQuadrupedEntityBone";
import { localQuadrupedEntityFrame } from "./localQuadrupedEntityFrame";
import { ofQuadrupedCarriage } from "./ofQuadrupedCarriage";

/**
 * The links' bodies: each bar's link carries its own bar and the accessories
 * that ride it (`ofQuadrupedCarriage`): head-carried tack on the head, the
 * other nodding tack on the neck, the hindquarters-carried tack on the
 * hindquarters and the rest on the trunk. A link's mass is the sum of its
 * parts' masses as the producer distributed the animal's mass
 * (`AutoMovieArchetype.masses`), so the links weigh the whole animal, and its
 * centre is theirs, weighted by those masses, in the link's frame. The
 * part-skinned coat rides no link and weighs nothing: its bars deform it, and
 * a link would move it again.
 * @param animal The animal at rest.
 * @param species Its species, whose selectors bind the accessories.
 * @param rig Its articulated rig.
 * @param rest Every link's rest frame in the model.
 * @returns One body per link that carries a part.
 */
export function bodiesQuadrupedEntityArchetype<
  Affordance extends string,
  Dimension extends string,
>(
  animal: AutoMovieArchetype<Affordance, Dimension>,
  species: AutoMovieArchetypeQuadruped.ISpecies,
  rig: IAutoMovieArticulatedRig<AutoMovieQuadrupedLink>,
  rest: Readonly<Record<AutoMovieQuadrupedLink, IAutoMovieRigidTransform>>,
): IAutoMovieLinkBody<AutoMovieQuadrupedLink>[] {
  const ids: ReadonlySet<string> = new Set(
    animal.parts.map((part: IAutoMovieModelPart): string => part.id),
  );
  const carried: Map<AutoMovieQuadrupedLink, string[]> = new Map(
    rig.bones.map(
      (
        bone: IAutoMovieArticulatedRig.IBone<AutoMovieQuadrupedLink>,
      ): [AutoMovieQuadrupedLink, string[]] => [
        bone.bone,
        ids.has(bone.bone) ? [bone.bone] : [],
      ],
    ),
  );
  // A skeleton bone outside the link vocabulary rides its link with that link's own bar.
  for (const bone of QUADRUPED_SKELETON_BONES) {
    const link: AutoMovieQuadrupedLink = linkQuadrupedEntityBone(bone);
    if (link !== bone && ids.has(bone)) carried.get(link)!.push(bone);
  }
  // An accessory rides the link of the bone the carriage binds it to, as every ride carries it.
  for (const [place, bone] of ofQuadrupedCarriage(
    animal,
    species,
  ).parts.entries())
    if (bone !== undefined)
      carried
        .get(linkQuadrupedEntityBone(bone))!
        .push(animal.parts[place]!.id);
  const masses: Readonly<Record<string, number>> = animal.masses;
  const result: IAutoMovieLinkBody<AutoMovieQuadrupedLink>[] = [];
  for (const [link, parts] of carried) {
    if (parts.length === 0) continue;
    const mass: number = parts.reduce(
      (sum: number, id: string): number => sum + (masses[id] ?? 0),
      0,
    );
    const own: IAutoMovieModelPart[] = animal.parts.filter(
      (part: IAutoMovieModelPart): boolean => parts.includes(part.id),
    );
    const centre: IAutoMovieVector3 | null =
      mass > 0
        ? AutoMovieArchetypeMass.of(
            own,
            mass,
            {},
            Object.fromEntries(
              parts.map((id: string): [string, number] => [
                id,
                masses[id] ?? 0,
              ]),
            ),
            new Map(
              [...animal.convexCells].filter(
                ([id]: [string, AutoMovieArchetypeConvexCell.ICell]): boolean =>
                  parts.includes(id),
              ),
            ),
          ).centerOfMass
        : null;
    result.push({
      link,
      body: {
        mass,
        centerOfMass:
          centre === null
            ? null
            : localQuadrupedEntityFrame(rest[link], {
                position: centre,
                rotation: QUADRUPED_ENTITY_IDENTITY.rotation,
              }).position,
      },
      shapes: [],
      parts,
    });
  }
  return result;
}
