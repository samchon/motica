import type { IAutoMovieHingeResistance } from "@automovie/interface";

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import { CREATE_DOOR_MEASURES_BREAKING } from "../internal/building-openings/CREATE_DOOR_MEASURES_BREAKING";
import { CREATE_DOOR_MEASURES_HARDWARE } from "../internal/building-openings/CREATE_DOOR_MEASURES_HARDWARE";
import { CREATE_DOOR_MEASURES_KINDS } from "../internal/building-openings/CREATE_DOOR_MEASURES_KINDS";
import { CREATE_DOOR_MEASURES_PLATE } from "../internal/building-openings/CREATE_DOOR_MEASURES_PLATE";
import { CREATE_DOOR_MEASURES_PLATE_HEIGHT } from "../internal/building-openings/CREATE_DOOR_MEASURES_PLATE_HEIGHT";
import { CREATE_DOOR_MEASURES_PULL } from "../internal/building-openings/CREATE_DOOR_MEASURES_PULL";
import { CREATE_DOOR_MEASURES_PULL_HEIGHT } from "../internal/building-openings/CREATE_DOOR_MEASURES_PULL_HEIGHT";
import type { CreateDoorMeasuresHardware } from "../internal/building-openings/CreateDoorMeasuresHardware";
import type { CreateDoorMeasuresKind } from "../internal/building-openings/CreateDoorMeasuresKind";
import { DOOR_BANDS } from "../internal/building-openings/DOOR_BANDS";
import { DOOR_UNITS } from "../internal/building-openings/DOOR_UNITS";
import { createDoorArchetype } from "../internal/building-openings/createDoorArchetype";
import { readDoorHingeResistance } from "../internal/building-openings/readDoorHingeResistance";

/** Creates framed doors with articulated leaves and named hand contacts. */
export namespace AutoMovieArchetypeDoor {
  /**
   * Creates a framed door with a moving leaf and matching hand contacts.
   *
   * The default is a right-hinged leaf with a lever. Select `sliding` to
   * produce a translating leaf with a pull bar on each face.
   *
   * The door stands in the `XY` plane with its threshold's middle at the
   * origin. A hinged leaf opens toward `+Z`, the side it is pulled from, about
   * the `hinge` on the side `hinge` names as seen from there; a sliding leaf
   * runs toward that side. The leaf, its hardware and the hardware's
   * affordances all move with the articulation, so a hand on the handle follows
   * the leaf's arc. The two levers or knobs share one spindle, the `latch`, a
   * `knob` articulation on the leaf: its travel presses both levers down or
   * turns both knobs to draw the latch.
   *
   * `pull` and `push` are where a hand takes the door from the `+Z` and the
   * `-Z` side. The fixed `aperture` describes the clear opening, while the
   * `push` and `pull` frames follow the moving hardware.
   *
   * @param params The kind, the hinge side, the hardware, the leaf's standard
   *   sizes, a latch's backset, a lever's style and any dimension the author
   *   fixes.
   * @param seed The seed that draws each size and style not given and every
   *   dimension left free inside its band; absent, the first of each list and
   *   the middle of each band.
   * @returns The admitted model or findings about the authored inputs.
   */
  export function create(
    params: AutoMovieArchetypeDoor.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeDoor.Affordance,
    AutoMovieArchetypeDoor.Dimension
  > {
    return createDoorArchetype(params, seed);
  }

  /**
   * Read a hinged door's moving inertia and effective opening resistance.
   *
   * The drawn opening force is the continuous force at the pull. Represent it
   * as an equivalent constant dry-friction torque about the hinge.
   *
   * @param door An admitted door from `create`, at rest.
   * @returns Inertia and opposing torque for a hinged door, or a finding
   *   identifying the missing hinge of a sliding door.
   */
  export function hingeResistance(
    door: AutoMovieArchetype<Affordance, Dimension>,
  ): AutoMovieArchetype.IAdmission<IAutoMovieHingeResistance> {
    return readDoorHingeResistance(door);
  }

  /** Prototype impact threshold in joules for releasing a hinged leaf. */
  export const BREAKING: typeof CREATE_DOOR_MEASURES_BREAKING = CREATE_DOOR_MEASURES_BREAKING;
  /** Chooses rotation about a hinge or translation along the frame. */
  export type Kind = CreateDoorMeasuresKind;
  /** Lists the leaf motions accepted by the factory. */
  export const KINDS: typeof CREATE_DOOR_MEASURES_KINDS = CREATE_DOOR_MEASURES_KINDS;
  /** Chooses a lever, knob, or push plate and pull bar for a hinged leaf. */
  export type Hardware = CreateDoorMeasuresHardware;
  /** Lists the hardware choices accepted for a hinged leaf. */
  export const HARDWARE: typeof CREATE_DOOR_MEASURES_HARDWARE = CREATE_DOOR_MEASURES_HARDWARE;
  /** Default pull bar centre above the threshold, in metres. */
  export const PULL_HEIGHT: typeof CREATE_DOOR_MEASURES_PULL_HEIGHT = CREATE_DOOR_MEASURES_PULL_HEIGHT;
  /** Push plate centre above the threshold, in metres. */
  export const PLATE_HEIGHT: typeof CREATE_DOOR_MEASURES_PLATE_HEIGHT = CREATE_DOOR_MEASURES_PLATE_HEIGHT;
  /** Model push plate width and height, in metres. */
  export const PLATE: typeof CREATE_DOOR_MEASURES_PLATE = CREATE_DOOR_MEASURES_PLATE;
  /** Estimated pull bar length and clearance from the leaf, in metres. */
  export const PULL: typeof CREATE_DOOR_MEASURES_PULL = CREATE_DOOR_MEASURES_PULL;

  /**
   * The affordance ids:
   *
   * - `hinge`: a hinged leaf's axis; its travel swings the leaf toward `+Z`.
   * - `slide`: a sliding leaf's run toward the side `hinge` names, out past the
   *   frame, which has no jamb on that side.
   * - `aperture`: the clear opening, passed through along `+Z` or against it.
   * - `pull`: what a hand takes on the `+Z` face: the lever's arm, the knob, or
   *   the pull bar.
   * - `push`: what a hand takes on the `-Z` face: the lever's arm, the knob, the
   *   push plate of a hinged plate door, or a sliding door's pull bar.
   * - `latch`: the spindle that joins the two levers or knobs, a `knob`
   *   articulation on the face its axis points out of; its travel presses both
   *   levers down or turns both knobs, and `pull` and `push` ride it.
   */
  export type Affordance =
    | "hinge"
    | "slide"
    | "aperture"
    | "pull"
    | "push"
    | "latch";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `width`, `height`, `thickness`: the leaf.
   * - `hardwareHeight`: the lever's or knob's axis above the floor.
   * - `backset`: the lever's or knob's axis, the push plate's centre or a sliding
   *   door's pull from the leaf's latch edge.
   * - `grip`: the length of a lever's arm, or a knob's diameter.
   * - `projection`: how far the lever's arm or the knob's centre stands off the
   *   leaf's face.
   * - `latchTurn`: the turn that draws the latch, degrees.
   * - `swing`: the widest opening, degrees.
   * - `force`: the reference opening force recorded with the model, newtons.
   * - `mass`: the leaf with its frame, kilograms.
   */
  export type Dimension =
    | "width"
    | "height"
    | "thickness"
    | "hardwareHeight"
    | "backset"
    | "grip"
    | "projection"
    | "latchTurn"
    | "swing"
    | "force"
    | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = DOOR_UNITS;

  /** The leaf's nominal widths, ANSI/SDI A250.8's. */
  export type Width = "2ft10in" | "3ft0in";

  /** The leaf's nominal heights, ANSI/SDI A250.8's. */
  export type Height = "6ft8in" | "7ft0in";

  /** The leaf's thicknesses, ANSI/SDI A250.8's. */
  export type Thickness = "1-3/8in" | "1-3/4in";

  /** A cylindrical lock's backsets, the Schlage ND's. */
  export type Backset = "2-3/8in" | "2-3/4in";

  /** The Schlage ND lever styles read, each with its own length and projection. */
  export type Lever =
    | "ATH"
    | "BRK"
    | "BRW"
    | "LAT"
    | "LON"
    | "OME"
    | "RHO"
    | "SPA"
    | "TLR";

  /**
   * The parameters: the kind, the hinge side, the hardware, the picked sizes
   * and style, and any remaining free dimension fixed to a value inside its
   * band.
   */
  export type IParams = IHingedParams | ISlidingParams;

  /** A hinged leaf, selected by its hardware. */
  export type IHingedParams = ILeverParams | IKnobParams | IPlateParams;

  /** A hinged leaf with a lever, the default hardware. */
  export interface ILeverParams extends ISharedParams {
    /** A hinged door; hinged when absent. */
    kind?: "hinged";

    /** Lever hardware; the default when absent. */
    hardware?: "lever";
  }

  /** A hinged leaf with a knob, which has no lever style. */
  export interface IKnobParams extends ISharedParams {
    /** A hinged door; hinged when absent. */
    kind?: "hinged";

    /** Knob hardware. */
    hardware: "knob";

    /** A knob has no lever style. */
    lever?: never;
  }

  /** A hinged leaf with a push plate and pull bar, which has no latch. */
  export interface IPlateParams extends ISharedParams {
    /** A hinged door; hinged when absent. */
    kind?: "hinged";

    /** Push plate and pull bar hardware. */
    hardware: "plate";

    /** A plate has no latch, so no backset. */
    latchBackset?: never;

    /** A plate has no lever style. */
    lever?: never;
  }

  /** A sliding leaf with integral pull bars and no hinged hardware. */
  export interface ISlidingParams extends ISharedParams {
    /** A sliding door. */
    kind: "sliding";

    /** A sliding leaf has no hinged hardware. */
    hardware?: never;

    /** A sliding leaf has no lever style. */
    lever?: never;
  }

  /** The band of each free dimension, by hardware, and for a sliding door. */
  export const BANDS: typeof DOOR_BANDS = DOOR_BANDS;

  /**
   * The parameters every leaf shares: its nominal sizes, and an override for
   * any other dimension in that dimension's unit. An override out of its band
   * is refused, and each dimension left out is drawn from the seed.
   */
  interface ISharedParams extends Partial<
    Record<Exclude<Dimension, "width" | "height" | "thickness">, number>
  > {
    /**
     * The leaf's nominal width, which sets its width; drawn from the seed when
     * absent.
     */
    nominalWidth?: Width;

    /**
     * The leaf's nominal height, which sets its height; drawn from the seed
     * when absent.
     */
    nominalHeight?: Height;

    /**
     * The leaf's nominal thickness, which sets its `thickness`; drawn from the
     * seed when absent.
     */
    nominalThickness?: Thickness;

    /**
     * A lever's or knob's backset, or a sliding door's pull's, the same lock's;
     * drawn from the seed when absent.
     */
    latchBackset?: Backset;

    /** A lever's style; drawn from the seed when absent. */
    lever?: Lever;

    /** Which door; hinged when absent. */
    kind?: Kind;

    /**
     * The side the hinges are on, or a sliding leaf runs toward, as seen by
     * someone on the `+Z` side facing the door: `left` is `-X`. Right when
     * absent.
     */
    hinge?: "left" | "right";

    /**
     * A hinged door's hardware; a lever when absent. A sliding door has a pull
     * bar on each face and refuses this parameter.
     */
    hardware?: Hardware;

    /** The model's id, unique in a scene; `door` when absent. */
    id?: string;
  }
}
