import type {
  AutoMovieQuadrupedLink,
  IAutoMovieEntity,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { ofQuadrupedEntityArchetype } from "../internal/quadruped-placement/ofQuadrupedEntityArchetype";

/**
 * A quadruped as an entity: its rig, the four feet it touches the ground with
 * and the contacts its tack offers, for the legged locomotion law and the laws
 * of the people who ride, lead or groom it.
 *
 * Use it to hand a horse, a dog, a camel or any animal a quadruped producer
 * builds to a law that reads entities (`IAutoMovieEntity`). The model itself is
 * unchanged; the entity is derived from it.
 */
export namespace AutoMovieArchetypeQuadrupedEntity {
  /**
   * Derive an animal's entity.
   *
   * - **Rig:** the animal's bars as typed links (`AutoMovieQuadrupedLink`), the
   *   trunk the root, each joint as the skeleton reads it
   *   (`AutoMovieArchetypeQuadrupedSkeleton.prepareOf`), within its
   *   anatomical range. The tail is its three caudal links, `tail`,
   *   `tailMiddle` and `tailTip`, so a curl shares its turn among their
   *   joints. The face bones (jaw, lip, ears), which the link vocabulary
   *   does not name, ride the head rigidly. A pose's `root` places the
   *   model's origin, so a trajectory's placement poses the animal standing on it.
   * - **Effectors:** one per limb, its id the limb's (`leftFore`, `rightFore`,
   *   `leftHind`, `rightHind`, the gait table's limbs), of the species' foot
   *   kind (`ISpecies.foot`), on the limb's pastern. Its contact is the sole:
   *   the lowest point of the pastern bar's lower end at rest, on the floor the
   *   animal stands on (a tilted cylinder's rim, an upright cylinder's end
   *   centre on its axis, a capsule's cap), with `+Y`
   *   the sole's outward normal, down at rest, and `+Z` forward. Its chain runs
   *   from the shoulder blade (fore) or the femur (hind) down to the pastern.
   *   The cannon folds along positive flexion at the carpus and negative
   *   flexion at the hock in the gait's swing.
   *   `options.pelvis` also measures a `haunches` pelvis contact on its
   *   hindquarters solid when that solid can bear a sit with the foreleg
   *   roots in place.
   * - **Sites and slots:** the animal's contacts as the engine lowers a model's
   *   affordances (`AutoMovieEngineEntity.fromModel`), each carried by the link
   *   it rides in every ride of the animal: a contact the species' head carries
   *   (`ISpecies.headedContacts`) rides the head, another it nods
   *   (`ISpecies.noddingContacts`) the neck, every other contact the trunk, at
   *   the frame it has at rest.
   * - **Bodies:** one per link that draws a part. Each bar's link carries its own
   *   bar and the accessories that ride it: the tack the head carries
   *   (`ISpecies.headed`) on the head, the other nodding tack on the neck, the
   *   tack the species quarters (`ISpecies.quartered`) on the hindquarters and
   *   the rest on the trunk, so `AutoMovieEngineEntity.prepareDraw` moves every part
   *   with its link. A link's mass is the sum of its parts' masses as the
   *   producer distributed the animal's (`AutoMovieArchetype.masses`, the
   *   species' cited segment shares where it has them, else by volume), so the
   *   links weigh the whole animal; its centre is its parts', in its frame.
   *
   * @param animal An animal a quadruped producer built, at rest.
   * @param options Additional supports a posture reader will use.
   * @returns The admitted entity, with the animal's id and the `quadruped`
   *   profile.
   * @throws {IAutoMovieArchetypeError} When the animal is no quadruped's.
   * @throws {RangeError} For a missing or malformed bar, as the skeleton's
   *   reader refuses it.
   */
  export function of<Affordance extends string, Dimension extends string>(
    animal: AutoMovieArchetype<Affordance, Dimension>,
    options?: IOptions,
  ): IAutoMovieEntity<AutoMovieQuadrupedLink> {
    return ofQuadrupedEntityArchetype<Affordance, Dimension>(animal, options);
  }

  /** Contacts prepared in addition to the gait's four feet. */
  export interface IOptions {
    /** Locate the hindquarters' support for a sit, when the rig has one. */
    pelvis?: boolean;
  }
}
