import type { IAutoMovieArchetypeError } from "../errors/IAutoMovieArchetypeError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieMotionHumanSeated } from "./IAutoMovieMotionHumanSeated";
import type { IAutoMovieRigidTransform } from "../geometry/IAutoMovieRigidTransform";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { AutoMovieAffordanceKind } from "../model/AutoMovieAffordanceKind";
import type { IAutoMovieAffordance } from "../model/IAutoMovieAffordance";
import type { IAutoMovieBody } from "../model/IAutoMovieBody";
import type { IAutoMoviePhysicalShape } from "../physics/IAutoMoviePhysicalShape";
import type { AutoMovieHumanoidBone } from "../skeleton/AutoMovieHumanoidBone";
import type { IAutoMovieSoftCollider } from "../soft/IAutoMovieSoftCollider";
import type { IAutoMovieSoftSolver } from "../soft/IAutoMovieSoftSolver";
import type { IAutoMovieMotionFrameTarget } from "./IAutoMovieMotionFrameTarget";
import type { IAutoMovieMotionHumanObjectLegacyPlacement } from "./IAutoMovieMotionHumanObjectLegacyPlacement";
import type { IAutoMovieMotionHumanObjectPlacementSelection } from "./IAutoMovieMotionHumanObjectPlacementSelection";
import type { IAutoMovieMotionHumanProp } from "./IAutoMovieMotionHumanProp";

/**
 * Attach actions to an object: an object says where a person meets it through
 * its affordances (a seat, a handle, a surface), and this gives the actions
 * what they read of it, placed in the world.
 *
 * The object is any model that declares affordances in its own space, such as
 * an archetype; nothing here depends on how it was made. Its place is where the
 * scene puts it. A sitting action then sits on the seat the chair declares, at
 * the height and depth the chair has, and a grasp, a touch or a look goes to
 * the contact the object names instead of to coordinates written by hand.
 */
export namespace IAutoMovieMotionHumanObject {
  /** Place a declared seat and its linked supports in world space. */
  export type SeatReader = (placement: IPlacement) => IAutoMovieMotionHumanSeated.ISeat;
  /** Select the attachment frame for a held or worn prop. */
  export interface IGrip {
    /** Selects a grip socket when `bone` is omitted. */
    readonly side: AutoMovieHumanSide;

    /** Selects the worn bone's origin and axes, regardless of `side`. */
    readonly bone?: AutoMovieHumanoidBone;
  }

  /**
   * An object as a prop of a performance: actions aim at its contacts by their
   * ids, hands grasp its handles, and it rides the hand that holds it. What is
   * read of an object.
   */
  export interface IModel {
    /**
     * Whether the model declares internal articulation. Omission leaves the
     * adapter unable to certify that a model with a pose method is rigid.
     */
    readonly hasArticulations?: boolean;

    /** Its contacts, in its own space. */
    affordances?: readonly IAutoMovieAffordance[] | null;

    /** Endpoints of a declared span at this model's current articulation state. */
    span?: SpanReader;

    /** Its colliders in its own space, for a hand to close on. */
    shapes?(): IAutoMoviePhysicalShape[];

    /**
     * The object with its articulations at stated travels, for an object whose
     * parts move (an archetype's `articulate`). Providers may expose this
     * method on rigid models with `hasArticulations: false`.
     *
     * @param state Travel by articulation id.
     * @returns A total pose or the modeled result with its original findings.
     */
    articulate?(
      state: Readonly<Record<string, number>>,
    ): IModel | IAutoMovieResult<IModel, IAutoMovieArchetypeError>;

    /**
     * Prepare a single-contact projection of the same absolute articulation as
     * `articulate`, when the model supports selected reads.
     */
    prepareArticulateSite?(): IAutoMovieMotionHumanProp["articulateSite"];

    /** Its physical data (an archetype's model body); none when absent or null. */
    body?: IAutoMovieBody | null;
  }

  /** Two endpoints in the current model pose, in model-space metres. */
  export interface ISpanEnds {
    /** The first endpoint in the model's posed space, in metres. */
    from: IAutoMovieVector3;

    /** The second endpoint in the model's posed space, in metres. */
    to: IAutoMovieVector3;
  }

  /** Read a declared span's endpoints or the model's placement findings. */
  export type SpanReader = (id: string) => IAutoMovieResult<ISpanEnds, IAutoMovieArchetypeError, null>;

  /** The model's declared span geometry and its current endpoint reader. */
  export type ISpanModel = IModel &
    Required<Pick<IModel, "span">> & {
      /**
       * Each line's stable id, radius and declared length, null for a rigid
       * span.
       */
      readonly spans: readonly {
        readonly id: string;
        readonly radius: number;
        readonly length: number | null;
      }[];
    };

  /** A declared span's soft-cord placement and physical discretization. */
  export interface ICord {
    /** Unique subject id of the soft cord in the performance. */
    subject: string;

    /** The existing prop built from the same model, included in the performance. */
    owner: Pick<IAutoMovieMotionHumanProp, "subject" | "frame" | "motion">;

    /** Number of cord links, at least two. The soft body has one more particle. */
    links: number;

    /** Total cord mass in kilograms, distributed along the line. */
    mass: number;

    /** The fixed-step solver's integration, stiffness and budget settings. */
    solver: IAutoMovieSoftSolver;

    /** Coulomb friction coefficient used for cord contact. */
    friction: number;

    /** Whether the cord asks the engine to project self-contact. */
    selfCollision?: boolean;

    /** Additional collision boundaries, absent for a free-hanging cord. */
    colliders?: readonly IAutoMovieSoftCollider[];
  }

  /**
   * Where the scene puts an object: a rigid world frame, or the floor point
   * under its origin and the heading its own `+Z` faces, degrees about +Y;
   * `fixed` sets it as a fixture, which hands grip and never carry
   * (`IAutoMovieMotionHumanProp.fixed`).
   */
  export type IPlacement =
    | IAutoMovieMotionHumanObjectPlacementSelection
    | IAutoMovieMotionHumanObjectLegacyPlacement;

  /** A placement given as a rigid transform, without the floor fields. */
  export interface IRigidPlacementFields
    extends IAutoMovieRigidTransform, IPlacementOptions {
    /** Absent from a rigid placement. */
    at?: never;
    /** Absent from a rigid placement. */
    yaw?: never;
  }

  /**
   * A placement given as a floor point and yaw, without the rigid fields.
   */
  export interface IFloorPlacementFields extends IPlacementOptions {
    /** Absent from a floor placement. */
    position?: never;
    /** Absent from a floor placement. */
    rotation?: never;

    /**
     * World floor point beneath the object's origin, metres; the object builder
     * places its origin above this floor point.
     */
    at: IAutoMovieVector3;

    /** Object yaw in degrees about world +Y. */
    yaw: number;
  }

  /** What a prop is asked to be (`AutoMovieMotionHumanObject.check`). */
  export interface ICheck {
    /** The prop's subject. */
    prop: string;

    /**
     * What it must be: `ball`, a portable prop of one sphere; `portable`, one a
     * hand may carry; `fixture`, one no hand carries. Any when absent.
     */
    kind?: "ball" | "portable" | "fixture";

    /** The sites it must declare; none when absent. */
    sites?: readonly string[];

    /** The joint travels it must show at the second; none when absent. */
    joints?: readonly IJointState[];

    /** The hand that must hold it, or `none`; unchecked when absent. */
    held?: AutoMovieHumanSide | "none";

    /** The second, since the action's start; 0 when absent. */
    time?: number;
  }

  /** A site read from a prop (`AutoMovieMotionHumanObject.site`). */
  export interface ISite {
    /** The prop's subject. */
    prop: string;

    /** The site's affordance id. */
    site: string;

    /** The kinds the act can use; any when absent. */
    kinds?: readonly AutoMovieAffordanceKind[];

    /** The template's input that named the site. */
    axis: string;
  }

  /** A joint travel a prop must show. */
  export interface IJointState {
    /** The articulation's id. */
    articulation: string;

    /** Its travel, metres or degrees, within the film's tolerance. */
    travel: number;
  }

  /** A point read against a prop's surface (`AutoMovieMotionHumanObject.over`). */
  export interface IOver {
    /** The prop's subject. */
    prop: string;

    /** The surface's site. */
    site: string;

    /** The frame whose origin is read. */
    target: IAutoMovieMotionFrameTarget;

    /** The second, since the action's start. */
    time: number;
  }

  interface IPlacementOptions {
    /**
     * Whether the object is immovable; omitted leaves the normal movable
     * placement behavior.
     */
    fixed?: boolean;
  }
}
