import type {
  IAutoMovieEntity,
  IAutoMovieModel,
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionEntityReader,
  IAutoMovieMotionPose,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { entityFromModel as entityFromModelInternal } from "../internal/entity-preparation/entityFromModel";
import { prepareEntity as prepareEntityInternal } from "../internal/entity-preparation/prepareEntity";
import { prepareEntityDraw as prepareEntityDrawInternal } from "../internal/entity-preparation/prepareEntityDraw";
import { prepareEntityDrawFromLinks as prepareEntityDrawFromLinksInternal } from "../internal/entity-preparation/prepareEntityDrawFromLinks";
import { prepareEntityReader as prepareEntityReaderInternal } from "../internal/entity-reader/prepareEntityReader";

/**
 * Entities of any kind: admission of their rig, bodies, sites, slots and
 * effectors, their world frames at a pose, and the reader a planned movement
 * offers every law.
 *
 * One forward kinematics serves a person, a horse, a car and a door: each
 * link's frame is its rest composed with its typed joint's motion, couplings
 * resolved first (`AutoMovieEngineKinematics.prepareArticulatedRig`). A site
 * rides its link at its affordance frame, an effector at its contact frame.
 */
export namespace AutoMovieEngineEntity {
  /**
   * Admit an entity and prepare it to pose.
   *
   * Admission checks what the types cannot say: the rig is a connected tree
   * whose joints, limits and couplings are well formed; link bodies, sites and
   * effectors name existing links, each body's link and each site's and
   * effector's id once; every model part rides at most one link; each slot
   * names an existing site once and admits at least one role with a positive
   * integer capacity; each effector's chain runs down parent links to its own
   * link.
   *
   * @param entity The entity.
   * @returns The prepared entity, independent of later changes to `entity`.
   * @throws {RangeError} For the first admission rule broken, naming it.
   */
  export function prepare<Link extends string, Site extends string>(
    entity: IAutoMovieEntity<Link, Site>,
  ): IAutoMovieEntity.IPrepared<Link, Site> {
    return prepareEntityInternal(entity);
  }

  /**
   * Prepare to draw a model at its entity's poses: each part a link body names
   * moves rigidly with that link, and every other part stays where the model
   * has it.
   *
   * A body part's transform becomes `L(pose) · L(rest)⁻¹ · T`, where `L` is its
   * link's frame with the root at the origin, `T` the part's transform in the
   * model (identity when absent) and the rest the pose with every joint at
   * rest; its scale is kept. The pose's `root` is not applied, so the caller
   * places the drawn model, as a ride's sample places its archetype. The rest
   * frames are solved once, here.
   *
   * Use it to show a non-human law's plan, such as `AutoMovieMotionLegged.move`
   * or `AutoMovieMotionVehicle.drive`: the plan gives the pose, this gives the
   * model to render, and the pose's `root` gives where to place it. Only parts
   * listed in the entity's link bodies (`IAutoMovieLinkBody.parts`) move. A
   * part-skinned part (`IAutoMovieMesh.partSkin`) deforms by its joint parts
   * from where the model has it, so no link body may list it.
   *
   * @example
   *   const prepared = AutoMovieEngineEntity.prepare(entity);
   *   const draw = AutoMovieEngineEntity.prepareDraw(model, prepared);
   *   const pose = plan.pose(t);
   *   const shown = draw(pose);
   *   // place `shown` at pose.root
   *
   * @param model The model the entity was lowered from, at rest.
   * @param prepared The model's entity, prepared.
   * @returns The reader of the pose to draw at, its `root` ignored: a new model,
   *   its parts moved; the input is unchanged.
   * @throws {RangeError} When a link body lists a part-skinned part, or as
   *   `prepared.pose` refuses the pose.
   */
  export function prepareDraw<Link extends string, Site extends string>(
    model: IAutoMovieModel,
    prepared: IAutoMovieEntity.IPrepared<Link, Site>,
  ): (pose: IAutoMovieMotionPose<Link>) => IAutoMovieModel {
    return prepareEntityDrawInternal(model, prepared);
  }

  /**
   * Prepare drawing from already resolved model-local entity links.
   *
   * Use the same neutral links as the caller's other rest readers, with the root
   * at the model origin. Resolve each sampled pose with the same model-local
   * root so the returned model can share that sample's sites and effectors.
   */
  export function prepareDrawFromLinks<Link extends string, Site extends string>(
    model: IAutoMovieModel,
    entity: IAutoMovieEntity<Link, Site>,
    rest: Readonly<Record<Link, IAutoMovieRigidTransform>>,
  ): (links: Readonly<Record<Link, IAutoMovieRigidTransform>>) => IAutoMovieModel {
    return prepareEntityDrawFromLinksInternal(model, entity, rest);
  }

  /**
   * Lower a model into an entity: the model's own `entity` when it declares
   * one, otherwise one built from its humanoid `skeleton` and its articulation
   * affordances.
   *
   * A humanoid skeleton becomes spherical joints on its bones, each limited by
   * the bone's own constraint, else the engine's humanoid default, else free,
   * on the bone's axes, else the humanoid table's, else the default basis.
   * Without a skeleton the rig's root is a link named `root` at the model's
   * origin. Each articulation affordance becomes a link of its own id, child of
   * the articulation it `rides` (or the root), resting at its frame:
   *
   * - `hinge`, `knob` and `wheel` a revolute joint about the frame's `+Y`,
   *   `crank` the same, or continuous when it has no `travel`;
   * - `slider` a prismatic joint along `+X`; `button`, `pedal` and `trigger` a
   *   prismatic joint along `-Y`;
   * - The range is `AutoMovieEngineAffordanceValidation.affordanceTravelRange`'s, an open
   *   end infinite, and `follows` becomes the joint's coupling. A `pedal`
   *   riding a `crank` keeps its orientation, as on its spindle: a continuous
   *   link `<pedal>#level` between them turns against the crank (ratio -1). The
   *   parts an articulation names ride its link; the rest, and the model's
   *   `body`, ride the root. Every affordance becomes a site on the link it
   *   rides (its own link for an articulation), framed in that link. Slots
   *   follow from the contact kinds: a seat 1 `seat`, a `wheel` rim 2 `grip`, a
   *   `handle`, `bar`, `knob`, `slider`, `button`, `trigger` and `crank` 1
   *   `grip`, a `rein` 2 `lead`, a `pedal` and a `stirrup` 1 `foot`, a `socket`
   *   1 `socket`, a `hook` 1 `load`, each bearing the contact's `load` or any
   *   load. Effectors are not inferred: a model that touches the world declares
   *   its own entity.
   *
   * @param model The model.
   * @returns The entity, with the model's id.
   */
  export function fromModel(model: IAutoMovieModel): IAutoMovieEntity {
    return entityFromModelInternal(model);
  }

  /**
   * Prepare the reader of a planned entity: its root, links and sites by film
   * time, its cycles, and proof of rest before the plan begins.
   *
   * Frames are the prepared entity posed at the plan's pose of the time. A
   * segment face reads the link's own collider at the requested station. Its +Y
   * is the outward surface normal and its +Z follows the link's axis along the
   * surface when the two directions are independent. `rate` answers the root's
   * analytic derivatives where the plan has them and null otherwise, so
   * `AutoMovieEngineMotionFrame.prepareSample` differentiates links and sites
   * centrally. The plan states no claims: `claims` is empty, and the
   * performance's ledger answers for occupancy. Rest is proven through any
   * time before its start, where the plan holds its first pose.
   *
   * @param plan The entity's planned movement.
   * @returns Its reader.
   * @throws {RangeError} When the plan's entity fails admission, as
   *   {@link prepare} does.
   */
  export function prepareReader<Link extends string>(
    plan: IAutoMovieMotionEntityPlan<Link>,
  ): IAutoMovieMotionEntityReader {
    return prepareEntityReaderInternal(plan);
  }
}
