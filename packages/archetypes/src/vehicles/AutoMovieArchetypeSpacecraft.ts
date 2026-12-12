import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { SPACECRAFT_BANDS } from "../internal/vehicle-structures/SPACECRAFT_BANDS";
import { SPACECRAFT_UNITS } from "../internal/vehicle-structures/SPACECRAFT_UNITS";
import { createSpacecraftArchetype } from "../internal/vehicle-structures/createSpacecraftArchetype";

/** Constructs the spacecraft archetype from its recipe. */
export namespace AutoMovieArchetypeSpacecraft {
  /**
   * A fictional civilian spacecraft set with an occupiable cabin, rear boarding
   * hatch and forward crew station. The cabin floor is at Y=0, the blunt nose
   * faces +Z and boarding proceeds along +Z from the walkway. The hatch is
   * closed at rest and swings 90 degrees out to -Z on its -X jamb. Two
   * starboard handrails stage a clear glide alongside the crew furniture. Their
   * color and function follow the mobility aid guidance of NASA-STD-3001
   * Volume 2, sections 8.5.2 and 8.5.5
   * (https://www.nasa.gov/reference/8-0-architecture-vol-2/#8.5): identifiable
   * handholds give crew contact points to start and stop translating.
   *
   * @param params The model id and any fixed dimensions in metres.
   * @param seed A number that draws the remaining dimensions. With no seed,
   *   dimensions take the middle of their bands.
   * @returns The admitted model or independent authored input findings.contacts.

   */
  export function create(
    params: AutoMovieArchetypeSpacecraft.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeSpacecraft.Affordance,
    AutoMovieArchetypeSpacecraft.Dimension
  > {
    return createSpacecraftArchetype(params, seed);
  }

  /* The spacecraft's typed contacts, dimensions and fictional staging bands. */
  /**
   * The affordance ids. The nose faces `+Z`, the cabin floor is `Y = 0` and
   * boarding runs along `+Z` from the rear:
   *
   * - `boardingWalkway`: the walkway behind the rear hatch, an unrotated surface
   *   with `+Y` up, the hatch's width across and `walkwayLength` long.
   * - `boardingOpening`: the rear hatch's opening in the rear wall, an unrotated
   *   aperture `hatchWidth` wide and `hatchHeight` tall.
   * - `boardingHatch`: the hatch leaf's hinge on the opening's `-X` jamb, an
   *   unrotated frame halfway up the hatch, whose travel swings the leaf out
   *   toward `-Z` by up to 90 degrees; it carries the leaf and its grip.
   * - `boardingHandle`: the hatch leaf's outside grip, a 0.18 m upright handle
   *   held in a power grip round its 32 mm at 1.03 m up, riding
   *   `boardingHatch`; the grasp exists at one turn only.
   * - `cabinFloor`: the cabin's floor from the rear wall to the nose's shoulder,
   *   an unrotated surface the hatch's width across, where the crew walk.
   * - `aftHandrail`, `forwardHandrail`: the two handrails on the starboard (`-X`)
   *   wall, 1.2 m and 3.6 m forward of the rear wall at 1.63 m up, each a 0.32
   *   m bar along `Z` held in a power grip round its 32 mm, its `+Y` pointing
   *   out from the wall; any turn about it is the same grasp.
   * - `crewSeat`: the crew seat at the forward station on the port side, an
   *   unrotated seat frame at its front edge 0.46 m up, facing `+Z`, 0.52 m
   *   wide and 0.48 m deep with a 0.5 m back.
   * - `controlConsole`: the console's top ahead of the seat, 0.86 m up, an
   *   unrotated surface 0.72 m wide and 0.44 m deep, where the crew's hands
   *   work the controls.
   */
  export type Affordance =
    | "boardingWalkway"
    | "boardingOpening"
    | "boardingHatch"
    | "boardingHandle"
    | "cabinFloor"
    | "aftHandrail"
    | "forwardHandrail"
    | "crewSeat"
    | "controlConsole";
  /**
   * Drawn dimensions, in metres. Length excludes the walkway and width is at
   * the cabin.
   */
  export type DrawnDimension =
    | "length"
    | "width"
    | "cabinHeight"
    | "hatchWidth"
    | "hatchHeight"
    | "walkwayLength";
  /** The drawn dimensions plus the derived scenic mass in kilograms. */
  export type Dimension = DrawnDimension | "mass";
  /**
   * Optional fixed dimensions in metres. Omitted fields are drawn from their
   * bands.
   */
  export interface IParams extends Partial<Record<DrawnDimension, number>> {
    /** The scene model id, which defaults to spacecraft. */
    id?: string;
  }

  /** Units of the controlled dimensions and derived mass. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = SPACECRAFT_UNITS;

  /**
   * Set design bounds. The references identify the visual cue each dimension
   * supports.
   */
  export const BANDS: Readonly<
    Record<DrawnDimension, IAutoMovieArchetypeBand>
  > = SPACECRAFT_BANDS;
}
