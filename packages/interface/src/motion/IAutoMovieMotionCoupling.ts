import type { IAutoMovieQuaternion } from "../geometry/IAutoMovieQuaternion";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { AutoMovieHumanoidBone } from "../skeleton/AutoMovieHumanoidBone";
import type { AutoMovieHumanoidRegion } from "../skeleton/AutoMovieHumanoidRegion";
import type { IAutoMovieMotionHumanContactWindow } from "./IAutoMovieMotionHumanContactWindow";

/**
 * How one role of a meeting bears another: the borne role's contacts on the
 * bearer's regions, each with the share of the borne weight it carries, and the
 * borne mass with its centre, which the bearer's balance takes in.
 *
 * The bearer may be any entity: Link is its rig's link vocabulary and Region
 * its contact regions, a person's humanoid bones and body regions by default, a
 * horse's links and sites for a rider borne on a saddle.
 *
 * @template Link The bearer's link vocabulary.
 * @template Region The contact regions of both roles.
 */
export interface IAutoMovieMotionCoupling<
  Link extends string = AutoMovieHumanoidBone,
  Region extends string = AutoMovieHumanoidRegion,
> {
  /** The bearing role's name. */
  bearer: string;

  /** The borne role's name. */
  borne: string;

  /** The borne role's contacts on the bearer. */
  contacts: readonly IAutoMovieMotionCoupling.IContact<Region>[];

  /** The borne mass the bearer carries, kilograms. */
  mass: number;

  /** The borne centre of mass in the bearer's anchor frame, metres. */
  centre: IAutoMovieVector3;

  /**
   * The bearer's link the key and the holds are stated in: the link the borne
   * body's resting region lies on, so the borne body rides that link.
   */
  anchor: Link;

  /**
   * Each further bearer's anchor frame in the first bearer's anchor frame at
   * the key pose, by role, with that anchor bone: a borne body walked between
   * two helpers. None when one body bears alone.
   */
  bearers?: Readonly<
    Record<string, IAutoMovieMotionCoupling.IBearerFrame<Link>>
  >;

  /**
   * The borne body's root frame in the bearer's anchor frame at the coupling's
   * key pose, its legs there and the bearer's stance it was placed on.
   */
  key: IAutoMovieMotionCoupling.IKey;
}

/** Companion types of {@link IAutoMovieMotionCoupling}. */
export namespace IAutoMovieMotionCoupling {
  /**
   * A further bearer's anchor frame in the first bearer's anchor frame at the
   * key pose, with the bone that anchors it.
   */
  export interface IBearerFrame<Link extends string = AutoMovieHumanoidBone> {
    /**
     * Further bearer's anchor position in the first bearer's anchor frame,
     * metres.
     */
    position: IAutoMovieVector3;
    /**
     * Further bearer's anchor rotation relative to the first bearer's anchor,
     * unit quaternion.
     */
    rotation: IAutoMovieQuaternion;
    /** The link anchoring this bearer to the shared coupling. */
    anchor: Link;
  }

  /**
   * The borne body's root frame in the bearer's anchor frame at the coupling's
   * key pose, its legs there and the bearer's stance it was placed on.
   */
  export interface IKey {
    /** Metres. */
    position: IAutoMovieVector3;

    /** Unit quaternion. */
    rotation: IAutoMovieQuaternion;

    /**
     * Both legs' hip flexion, knee flexion and hip abduction, degrees: the
     * carry's own, changed least so the bearer's arms reach the holds.
     */
    legs: readonly [number, number, number];

    /**
     * The first bearer's stance: its trunk's forward inclination, degrees,
     * shared by the lumbopelvic rhythm, and how far it lowers by bending its
     * knees, a share of a squat's drop in [0, 1]. Upright, both none, changed
     * least so its arms reach the holds.
     */
    stance: IStance;
  }

  /**
   * The first bearer's stance at the key: trunk inclination and knee-bend
   * lowering, both none when upright.
   */
  export interface IStance {
    /** Forward trunk inclination in degrees. */
    incline: number;
    /**
     * Lowering as a share of the body's squat drop in [0, 1]; zero is the
     * standing alignment.
     *
     * @minimum 0
     * @maximum 1
     */
    depth: number;
  }

  /** One contact of a borne body on its bearer. */
  export interface IContact<Region extends string = AutoMovieHumanoidRegion> {
    /** The borne body's part. */
    part: IAutoMovieMotionHumanContactWindow["part"];

    /** The borne body's region that touches. */
    region: Region;

    /** The bearer's role and region it lies on. */
    on: IContactOn<Region>;

    /**
     * How it bears: on the bearer (`bear`), or a hold of the borne hand
     * (`grip`).
     */
    kind: "bear" | "grip";

    /**
     * The share of the borne weight it carries, in [0, 1]; a grip carries none.
     *
     * @minimum 0
     * @maximum 1
     */
    load: number;

    /**
     * Where it bears at the key, metres in the frame of the first bearer's
     * anchor bone (`IAutoMovieMotionCoupling.anchor`): the point its share of
     * the weight presses the bearer at.
     */
    at?: IAutoMovieVector3;
  }

  /** The on object of {@link IContact}. */
  export interface IContactOn<Region extends string = AutoMovieHumanoidRegion> {
    /** Name of the bearer role supplying this contact surface. */
    role: string;
    /** The bearer's region on which the carried body bears. */
    region: Region;
  }
}
