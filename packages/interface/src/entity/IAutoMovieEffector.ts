import type { IAutoMovieRigidTransform } from "../geometry/IAutoMovieRigidTransform";
import type { AutoMovieEffectorKind } from "./AutoMovieEffectorKind";

/**
 * A link that touches the world, with the frame it touches by: a palm, a sole,
 * a hoof, a tyre's patch, a muzzle.
 *
 * Foot placement, ground fit, support polygons, grips and slot claims address
 * effectors by id, never by a named bone. One kernel therefore plants a
 * person's foot, a horse's hoof and a road wheel. `contact` is the contact
 * frame in the link's frame, with `+Y` out of the contact surface. `chain`
 * lists the links an inverse-kinematic solve may move to place it.
 */
export interface IAutoMovieEffector<Link extends string = string> {
  /** The effector's id, unique within the entity. */
  id: string;

  /** What it touches with. */
  kind: AutoMovieEffectorKind;

  /** The link that carries it. */
  link: Link;

  /** The contact frame in the link's frame, `+Y` out of the contact. */
  contact: IAutoMovieRigidTransform;

  /**
   * The links an IK solve may move to place it, root-most first and ending at
   * `link`. It is empty for an effector no solve places, such as a road wheel.
   */
  chain: Link[];

  /** Its side, for mirrored laws; absent on the midline. */
  side?: "left" | "right";

  /** The joint a gait folds at mid-swing, such as a carpus or hock. */
  swingFold?: IAutoMovieEffector.ISwingFold<Link>;
}

/** Folds of chains with unlocked spherical joints. */
export namespace IAutoMovieEffector {
  /** A fold in a chain of four or five unlocked spherical joints. */
  export interface ISwingFold<Link extends string = string> {
    /**
     * The next-to-last link, such as the cannon below a carpus or hock, whose
     * joint folds about its flexion axis. A clinical flexion range on it,
     * which must hold the rest, caps the fold.
     */
    link: Link;

    /** Multiply the gait's fold in degrees by this sign along local flexion. */
    direction: 1 | -1;
  }
}
