import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { ELEVATOR_BANDS } from "../internal/passenger-conveyance/ELEVATOR_BANDS";
import { ELEVATOR_CARS } from "../internal/passenger-conveyance/ELEVATOR_CARS";
import { ELEVATOR_DOORS } from "../internal/passenger-conveyance/ELEVATOR_DOORS";
import { ELEVATOR_UNITS } from "../internal/passenger-conveyance/ELEVATOR_UNITS";
import { createElevatorArchetype } from "../internal/passenger-conveyance/createElevatorArchetype";

/** A passenger lift car, with its construction and companion types. */
export namespace AutoMovieArchetypeElevator {
  /**
   * A passenger lift's car at a landing: the accessible car with a centred,
   * centre-opening door.
   *
   * The car's floor is at the landing's level, `y = 0`, and the inside face of
   * its closed door lies in the plane `z = 0`, the car behind it toward `-Z`
   * and the landing toward `+Z`; a person enters walking `-Z`. The front
   * returns flank the door at the depth the regulation gives between the door's
   * face and the front return. Each door leaf slides out toward its own side by
   * half the clear width, opening the entrance.
   *
   * A landing call station, KONE's faceplate, stands on the `+X` front return's
   * landing face at the drawn call height; `call` is its button. Its place
   * across the return is a construction estimate, since no source read places
   * it. The car is built for static use: riding it between floors is standing
   * on a moving support, which no motion law covers. The car's own buttons are
   * not declared, since no source read places them.
   *
   * @param params The car's and the door's heights and any dimension the author
   *   fixes.
   * @param seed The seed that draws each height not given and every dimension
   *   left free inside its band; absent, the least heights and the middle of
   *   each band.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeElevator.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeElevator.Affordance,
    AutoMovieArchetypeElevator.Dimension
  > {
    return createElevatorArchetype(params, seed);
  }

  /**
   * The affordance ids:
   *
   * - `entrance`: the door's clear opening, an aperture in the plane of the
   *   door's inside face.
   * - `leftDoor`, `rightDoor`: the leaves on `+X` and `-X`, sliders running out
   *   along their own side by half the clear width.
   * - `floor`: the car's floor, the surface the riders stand on.
   * - `call`: the landing call button, pressed along `-Z`.
   */
  export type Affordance =
    | "entrance"
    | "leftDoor"
    | "rightDoor"
    | "floor"
    | "call";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `width`: inside the car, side to side.
   * - `depth`: from the back wall to the door's inside face.
   * - `returnDepth`: from the back wall to the front return.
   * - `door`: the door's clear width.
   * - `height`: inside the car, its model's; `doorHeight`: the door's clear
   *   height, its model's.
   * - `callHeight`: the landing call button's centre above the floor.
   * - `mass`: the car, kilograms.
   */
  export type Dimension =
    | "width"
    | "depth"
    | "returnDepth"
    | "door"
    | "height"
    | "doorHeight"
    | "callHeight"
    | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = ELEVATOR_UNITS;

  /**
   * The car and door heights the KONE guide lists, millimetres: KONE MonoSpace
   * 4 DX Core and Pro / 300 and 500 DX planning guide: p. 2, car heights 2 100
   * and 2 200 mm (Core) and 2 100, 2 200, 2 300 and 2 400 mm (Pro); p. 9, door
   * heights 2 000, 2 100, 2 200 and 2 300 mm; centre-opening doors
   * (https://www.kone.co.uk/Images/KONE-MonoSpace-4-DX-Core-and-Pro-Planning-Guide-GBIR_tcm45-139450.pdf).
   */
  export type Height = "2000" | "2100" | "2200" | "2300" | "2400";

  /**
   * The car heights inside the car, the MonoSpace 4 DX Pro's, metres, the least
   * first.
   */
  export const CARS: Readonly<
    Partial<Record<Height, Readonly<Partial<Record<Dimension, number>>>>>
  > = ELEVATOR_CARS;

  /** The door's clear heights, metres, the least first. */
  export const DOORS: Readonly<
    Partial<Record<Height, Readonly<Partial<Record<Dimension, number>>>>>
  > = ELEVATOR_DOORS;

  /**
   * The parameters: the heights, and any free dimension fixed to a value inside
   * its band.
   */
  export interface IParams extends Partial<
    Record<Exclude<Dimension, "height" | "doorHeight">, number>
  > {
    /** The car's height inside; drawn from the seed when absent. */
    car?: Height;

    /**
     * The door's clear height, below the car's; drawn from the seed when
     * absent.
     */
    doorway?: Height;

    /** The model's id, unique in a scene; `elevator` when absent. */
    id?: string;
  }

  /** The band of each free dimension. */
  export const BANDS: Readonly<
    Record<Exclude<Dimension, "height" | "doorHeight">, IAutoMovieArchetypeBand>
  > = ELEVATOR_BANDS;
}
