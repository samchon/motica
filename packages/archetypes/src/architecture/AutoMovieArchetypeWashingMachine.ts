import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createWashingMachineArchetype } from "../internal/cabinet-and-appliance/createWashingMachineArchetype";

/** Public operations for Auto Movie Archetype Washing Machine. */
export namespace AutoMovieArchetypeWashingMachine {
  /**
   * A front-loading washing machine with a hinged round door, a physically
   * hollow drum and a worktop. The door opens 160 degrees and carries its
   * handle; the drum keeps its opening, the waypoint inside it and the seat a
   * load rests on fixed in the body.
   *
   * The construction retains the washer's round door pieces, left hinge and
   * horizontal worktop. The fixture is centred on X, with its back at Z = 0 and
   * its front towards +Z.
   *
   * @param params The scene identifier and any dimensions to fix inside their
   *   bands.
   * @param seed Resolves unspecified values.
   * @returns The admitted fixture or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeWashingMachine.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeWashingMachine.Affordance,
    AutoMovieArchetypeWashingMachine.Dimension
  > {
    return createWashingMachineArchetype(params, seed);
  }

  /**
   * The affordance ids. The machine faces `+Z` with its back at `Z = 0`, and
   * its round door's centre sits one door radius below the 0.15 m control
   * panel:
   *
   * - `door`: the door's hinge on its `-X` edge in the door's front plane, its
   *   `+Y` the vertical axis and its `+X` along the door toward `+X`. It opens
   *   up to 160 degrees toward `+Z` and carries the door ring and its handle.
   * - `doorHandle`: a 0.1 m upright bar near the door's free `+X` edge, a handle
   *   one hand pulls in a power grip round its 20 mm; any turn about it is the
   *   same grasp. Its frame has `+X` up the bar and `+Y` along `+Z`, and rides
   *   the door.
   * - `drumAperture`: the loading porthole in the body's front plane behind the
   *   door, an aperture about 0.29 m wide and tall centred on the door's axis,
   *   its `+Y` pointing out along `+Z`.
   * - `loadOpening`: the porthole's centre in that plane, an unrotated socket
   *   where a load first passes in.
   * - `drumEntry`: the drum's front behind the 3 cm rubber lip, on the same axis,
   *   an unrotated socket.
   * - `drumSeat`: the drum floor's front edge below the entry, an unrotated
   *   socket where a load comes to rest.
   * - `top`: the cabinet's top at its centre, an unrotated stack-top with `+Y`
   *   up, its footprint the whole `width` by `depth`.
   */
  export type Affordance =
    | "door"
    | "doorHandle"
    | "drumAperture"
    | "loadOpening"
    | "drumEntry"
    | "drumSeat"
    | "top";

  /** The dimensions the author may fix inside the producer's bands. */
  export type Dimension = "depth" | "door" | "height" | "mass" | "width";

  /** The numeric overrides and optional scene identifier. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** A unique scene identifier, defaulting to the saved family name. */
    id?: string;
  }
}
