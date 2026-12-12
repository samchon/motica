import type { IAutoMovieSceneCollision } from "@automovie/interface";
import type * as THREE from "three";

import { bindCollisionAssembly } from "../internal/collision-inspection/bindCollisionAssembly";
import { bindCollisionCord } from "../internal/collision-inspection/bindCollisionCord";
import { bindCollisionInstances } from "../internal/collision-inspection/bindCollisionInstances";
import { bindCollisionJointedBody } from "../internal/collision-inspection/bindCollisionJointedBody";
import { buildCollisionAssemblySource } from "../internal/collision-inspection/buildCollisionAssemblySource";
import { readBoundCollisionCord } from "../internal/collision-inspection/readBoundCollisionCord";
import { readBoundCollisionInstances } from "../internal/collision-inspection/readBoundCollisionInstances";
import { readCollisionAssembly } from "../internal/collision-inspection/readCollisionAssembly";
import { readCollisionAssemblyContacts } from "../internal/collision-inspection/readCollisionAssemblyContacts";
import { readCollisionAssemblyGroups } from "../internal/collision-inspection/readCollisionAssemblyGroups";
import { readCollisionJointedBody } from "../internal/collision-inspection/readCollisionJointedBody";

/**
 * Collision identities that a scene generator attaches to the native objects it
 * actually draws, so the placed-scene collision check reads the same members
 * and segments the frame shows.
 */
export namespace AutoMovieRenderCollisionSource {
  /** Drawn members of one instanced batch. */
  export interface IInstances {
    /** Stable path prefix of the members, such as the formation's identity. */
    readonly id: string;

    /** Generator-owned exclusion group, omitted for independent instances. */
    readonly group?: IAutoMovieSceneCollision.IGroup;

    /** Broad refinement region shared by this batch, such as its chunk. */
    readonly region?: string;

    /** Generator slot of each drawn instance index. */
    readonly slots: readonly number[];
  }

  /** The solver particles a cord tube was drawn through. */
  export interface ICord {
    /**
     * Positive tube radius in object-local metres.
     *
     * @exclusiveMinimum 0
     */
    readonly radius: number;

    /**
     * Particle coordinates x, y, z in object-local metres, at least two
     * distinct points.
     */
    readonly points: readonly number[];
  }

  /**
   * Record the generator's drawn instance membership.
   *
   * @param mesh The batch the generator draws.
   * @param source Slot of every instance index and its managed group.
   */
  export function bindInstances(
    mesh: THREE.InstancedMesh,
    source: IInstances,
  ): void {
    bindCollisionInstances(mesh, source);
  }

  /**
   * Record a drawn cord's particles and radius, or clear the record with null.
   *
   * @param object The tube mesh drawn for the cord.
   * @param source Its particles and radius, or null for a surface that is not a
   *   cord.
   */
  export function bindCord(object: THREE.Object3D, source: ICord | null): void {
    bindCollisionCord(object, source);
  }

  /**
   * Record drawn part placements relative to the root at build time.
   *
   * @param root The model root.
   * @param parts Every drawn part object of the model.
   */
  export function bindAssembly(
    root: THREE.Object3D,
    parts: Iterable<THREE.Object3D>,
  ): void {
    bindCollisionAssembly(root, parts);
  }

  /**
   * Read contacts by ordered part UUID joined with `|`.
   *
   * Call after `assemblyGroups` admits the model.
   *
   * @param root A model whose built members are still under it.
   * @returns Touching pairs by ordered part UUID, joined with `|`.
   */
  export function assemblyContacts(
    root: THREE.Object3D,
  ): ReadonlySet<string> | undefined {
    return readCollisionAssemblyContacts(root);
  }

  /**
   * Read a built assembly that still moves as one group.
   *
   * Update world matrices first. Return undefined when the assembly is absent,
   * a part is missing, or parts moved relative to one another.
   *
   * @param root A visible object, after the frame's world-matrix update.
   * @returns The assembly's parts, or undefined when none was built, a part is
   *   missing or two parts moved relative to each other (`assemblyGroups`).
   */
  export function assembly(
    root: THREE.Object3D,
  ): ReadonlySet<THREE.Object3D> | undefined {
    return readCollisionAssembly(root);
  }

  /**
   * Group built parts by their rigid motion relative to the root.
   *
   * Update world matrices first. Order groups by their first built part. Return
   * undefined if the assembly is absent or a part left the root.
   *
   * MuJoCo uses `body_weldid` in `filterBodyPair`, revision `da8449a`,
   * `src/engine/engine_collision_driver.c:517-523`.
   *
   * @param root A visible object, after the frame's world-matrix update.
   * @returns The groups in the order of their first part as built, or undefined
   *   when none was built or a part is no longer under the root (a clone's
   *   parts carry new uuids).
   */
  export function assemblyGroups(
    root: THREE.Object3D,
  ): readonly ReadonlySet<THREE.Object3D>[] | undefined {
    return readCollisionAssemblyGroups(root);
  }

  /**
   * Read the original root-relative part placements.
   *
   * The record stays stable until rebound. Return undefined if a part left the
   * root or the model was never bound.
   *
   * @param root A model root.
   * @returns The record (its identity changes only when the model is bound
   *   again) and each part with its built placement, or undefined when none was
   *   built or a part is no longer under the root.
   */
  export function assemblyBuilt(
    root: THREE.Object3D,
  ): IAssemblyBuilt | undefined {
    return buildCollisionAssemblySource(root);
  }

  /** A built assembly's parts at their built placements. */
  export interface IAssemblyBuilt {
    /** The assembly's binding record. */
    readonly record: object;

    /** Each part and its placement relative to the root as built. */
    readonly parts: readonly {
      readonly part: THREE.Object3D;
      readonly built: THREE.Matrix4;
    }[];
  }

  /** A jointed body's own drawn parts, as the placed-scene check reads them. */
  export interface IJointedBody {
    /** Every drawn part of the body. */
    readonly parts: readonly THREE.Object3D[];

    /**
     * Pairs of its parts that never collide with each other: the parts of one
     * link, the two links a joint connects and the pairs the body's contact
     * profile declares.
     */
    readonly exclusions: readonly (readonly [THREE.Object3D, THREE.Object3D])[];

    /**
     * How far, metres, two other parts of the body may pass into each other and
     * still rest in contact, as soft tissue presses; deeper is an error. Zero
     * for a body with no give.
     */
    readonly give: number;
  }

  /**
   * Register a jointed body's drawn parts and allowed self-contact.
   *
   * Skip excluded pairs and allow other internal pairs within `give`. A clone
   * with new part UUIDs has no matching record and is checked in full.
   *
   * See MuJoCo `filterBodyPair` at `da8449a` in
   * `src/engine/engine_collision_driver.c:514-557` and Bullet's
   * `btMultiBodyLinkCollider::checkCollideWithOverride` at `d3afe76` in
   * `btMultiBodyLinkCollider.h:74-131`.
   *
   * @param root The body's drawing root.
   * @param body Its parts, their never-colliding pairs and their give.
   */
  export function bindJointedBody(
    root: THREE.Object3D,
    body: IJointedBody,
  ): void {
    bindCollisionJointedBody(root, body);
  }

  /**
   * Read surviving parts and exclusions for a recorded jointed body.
   *
   * Return undefined if no recorded part remains under the root.
   *
   * @param root A visible object.
   * @returns The body's parts still under the root, the excluded pairs of those
   *   parts and the give, or undefined when none was recorded or none of its
   *   parts is under the root.
   */
  export function jointedBody(root: THREE.Object3D): IJointedBody | undefined {
    return readCollisionJointedBody(root);
  }

  /**
   * Read drawn instance membership, or undefined for an anonymous batch.
   *
   * @param mesh A visible instanced mesh.
   * @returns The generator record, or undefined for an anonymous batch.
   */
  export function instances(mesh: THREE.InstancedMesh): IInstances | undefined {
    return readBoundCollisionInstances(mesh);
  }

  /**
   * Read drawn cord particles, or undefined for a surface without a record.
   *
   * @param object A visible mesh.
   * @returns The cord record, or undefined for any other surface.
   */
  export function cord(object: THREE.Object3D): ICord | undefined {
    return readBoundCollisionCord(object);
  }
}
