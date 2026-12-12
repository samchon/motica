import { AutoMovieEngineEntity } from "@automovie/engine";
import type {
  AutoMovieQuadrupedLink,
  IAutoMovieArticulatedRig,
  IAutoMovieEffector,
  IAutoMovieEntity,
  IAutoMovieModelPart,
  IAutoMovieMotionSlot,
  IAutoMovieRigidTransform,
  IAutoMovieSite,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetypeQuadrupedEntity } from "../../animals/AutoMovieArchetypeQuadrupedEntity";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { QUADRUPED_SCAPULA_BONES } from "../quadruped-anatomy/QUADRUPED_SCAPULA_BONES";
import { readQuadrupedJoints } from "../quadruped-anatomy/readQuadrupedJoints";
import { QUADRUPED_ENTITY_IDENTITY } from "./QUADRUPED_ENTITY_IDENTITY";
import { QUADRUPED_ENTITY_SOLE } from "./QUADRUPED_ENTITY_SOLE";
import { QuadrupedRecord } from "./QuadrupedRecord";
import { bodiesQuadrupedEntityArchetype } from "./bodiesQuadrupedEntityArchetype";
import { rigQuadrupedEntityArchetype } from "./rigQuadrupedEntityArchetype";
import { haunchesQuadrupedEntityArchetype } from "./haunchesQuadrupedEntityArchetype";
import { linkQuadrupedEntityBone } from "./linkQuadrupedEntityBone";
import { localQuadrupedEntityFrame } from "./localQuadrupedEntityFrame";
import { lowestQuadrupedEntitySole } from "./lowestQuadrupedEntitySole";
import { ofQuadrupedCarriage } from "./ofQuadrupedCarriage";

/** Derive an animal's entity. */
export function ofQuadrupedEntityArchetype<Affordance extends string, Dimension extends string>(
  animal: AutoMovieArchetype<Affordance, Dimension>,
  options?: AutoMovieArchetypeQuadrupedEntity.IOptions,
): IAutoMovieEntity<AutoMovieQuadrupedLink> {
  const species: AutoMovieArchetypeQuadruped.ISpecies =
    QuadrupedRecord(animal).species;
  // The entity keeps the closed link vocabulary; a bone outside it rides its link rigidly.
  const rig: IAutoMovieArticulatedRig<AutoMovieQuadrupedLink> =
    rigQuadrupedEntityArchetype(animal);
  const rest: Readonly<
    Record<AutoMovieQuadrupedLink, IAutoMovieRigidTransform>
  > = AutoMovieEngineEntity.prepare<AutoMovieQuadrupedLink, string>({
    id: animal.id,
    profile: "quadruped",
    rig,
    bodies: [],
    sites: [],
    slots: [],
    effectors: [],
  }).pose({ root: QUADRUPED_ENTITY_IDENTITY, links: {}, travels: {} }).links;
  const soles: Readonly<
    Record<AutoMovieArchetypeQuadrupedBody.Limb, readonly IAutoMovieVector3[]>
  > = readQuadrupedJoints(animal).limbs;
  const effectors: IAutoMovieEffector<AutoMovieQuadrupedLink>[] =
    AutoMovieArchetypeQuadrupedBody.LIMBS.map(
      (
        limb: AutoMovieArchetypeQuadrupedBody.Limb,
      ): IAutoMovieEffector<AutoMovieQuadrupedLink> => {
        const bones: readonly AutoMovieQuadrupedLink[] =
          AutoMovieArchetypeQuadrupedBody.BONES[limb];
        const pastern: AutoMovieQuadrupedLink = bones[bones.length - 1]!;
        const scapula: AutoMovieQuadrupedLink | null =
          limb === "leftFore" || limb === "rightFore"
            ? QUADRUPED_SCAPULA_BONES[limb]
            : null;
        const sole: IAutoMovieVector3 = lowestQuadrupedEntitySole(
          animal.parts.find(
            (part: IAutoMovieModelPart): boolean => part.id === pastern,
          )!,
          soles[limb][soles[limb].length - 1]!,
        );
        return {
          id: limb,
          kind: species.foot,
          link: pastern,
          contact: localQuadrupedEntityFrame(rest[pastern], {
            position: sole,
            rotation: QUADRUPED_ENTITY_SOLE,
          }),
          chain: scapula === null ? [...bones] : [scapula, ...bones],
          side: limb.startsWith("left") ? "left" : "right",
          swingFold: {
            link: bones[bones.length - 2]!,
            direction: scapula === null ? -1 : 1,
          },
        };
      },
    );
  if (options?.pelvis === true) {
    const contact: IAutoMovieEffector<AutoMovieQuadrupedLink> | null =
      haunchesQuadrupedEntityArchetype(animal, rest, effectors);
    if (contact !== null) effectors.push(contact);
  }
  const lowered: IAutoMovieEntity = AutoMovieEngineEntity.fromModel(animal);
  // Each contact rides the link of the bone the carriage binds it to, as every ride carries it.
  const carriers: ReadonlyMap<string, AutoMovieArchetypeQuadrupedBody.Bone> =
    new Map(
      ofQuadrupedCarriage(animal, species).contacts.map(
        (
          bone: AutoMovieArchetypeQuadrupedBody.Bone,
          place: number,
        ): [string, AutoMovieArchetypeQuadrupedBody.Bone] => [
          animal.affordances[place]!.id,
          bone,
        ],
      ),
    );
  const sites: IAutoMovieSite<AutoMovieQuadrupedLink>[] = lowered.sites
    .filter((site: IAutoMovieSite): boolean => site.link === "root")
    .map((site: IAutoMovieSite): IAutoMovieSite<AutoMovieQuadrupedLink> => {
      // A root site is one of the animal's affordances, so the carriage binds it.
      const link: AutoMovieQuadrupedLink = linkQuadrupedEntityBone(
        carriers.get(site.id)!,
      );
      const frame: IAutoMovieRigidTransform = localQuadrupedEntityFrame(
        rest[link],
        {
          position: site.affordance.frame.translation,
          rotation: site.affordance.frame.rotation,
        },
      );
      return {
        id: site.id,
        link,
        affordance: {
          ...site.affordance,
          frame: {
            translation: frame.position,
            rotation: frame.rotation,
            scale: { ...site.affordance.frame.scale },
          },
        },
      };
    });
  const kept: ReadonlySet<string> = new Set(
    sites.map(
      (site: IAutoMovieSite<AutoMovieQuadrupedLink>): string => site.id,
    ),
  );
  const entity: IAutoMovieEntity<AutoMovieQuadrupedLink> = {
    id: animal.id,
    profile: "quadruped",
    rig,
    bodies: bodiesQuadrupedEntityArchetype(animal, species, rig, rest),
    sites,
    slots: lowered.slots.filter((slot: IAutoMovieMotionSlot.ISlot): boolean =>
      kept.has(slot.site),
    ),
    effectors,
  };
  // Admit it as every reader will.
  AutoMovieEngineEntity.prepare(entity);
  return entity;
}
