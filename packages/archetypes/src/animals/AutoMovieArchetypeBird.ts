import type { IAutoMovieEntity } from "@automovie/interface";

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { BIRD_BANDS } from "../internal/bird-geometry/BIRD_BANDS";
import { BIRD_UNITS } from "../internal/bird-geometry/BIRD_UNITS";
import { createBird } from "../internal/bird-geometry/createBird";
import { entityBird } from "../internal/bird-geometry/entityBird";

/** Constructs a pigeon for the bird flight and walk laws. */
export namespace AutoMovieArchetypeBird {
  /**
   * A rock pigeon (Columba livia) standing, wings spread level. The floor is
   * at `Y = 0` midway between the feet, the bill faces `+Z` and the wings
   * spread along `X`.
   *
   * The wings are articulated, so the bird is an entity as it stands:
   * `AutoMovieEngineEntity.fromModel(bird)` gives the articulation hinges,
   * and `AutoMovieMotionBird.flight` binds
   * `wings.shoulders` to `leftShoulder` and `rightShoulder` and
   * `wings.folds` to `leftWrist` and `rightWrist`. The bones' lengths are
   * the mean adult male rock pigeon's of Johnston (1990, Wilson Bulletin
   * 102:213-225), scaled by the drawn length against the band's middle; the
   * wing's mean chord is the span over the pigeon's aspect ratio 6.5
   * (Pennycuick 1990, DOI 10.1242/jeb.150.1.171).
   *
   * @param params The model id and any fixed dimensions.
   * @param seed A number that draws the remaining dimensions. With no seed,
   *   dimensions take the middle of their bands.
   * @returns A standing, articulated pigeon or all invalid authored dimensions.
   */
  export function create(
    params: AutoMovieArchetypeBird.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeBird.Affordance,
    AutoMovieArchetypeBird.Dimension
  > {
    return createBird(params ?? {}, seed);
  }

  /**
   * The affordance ids, each an articulation whose parts it carries:
   *
   * - `leftShoulder`, `rightShoulder`: each wing's root on the trunk, a hinge
   *   about the body's long axis (`+Z` for the left, `-Z` for the right), so a
   *   positive travel raises that wing. It travels 90 degrees each way, the
   *   wing from straight down to straight up, the widest a drawn stroke
   *   reaches; it carries the arm wing.
   * - `leftWrist`, `rightWrist`: each wing's wrist, a hinge riding its
   *   shoulder about the wing's vertical (`+Y` for the left, `-Y` for the
   *   right), so a positive travel sweeps that hand back. It travels up to 90
   *   degrees, the hand laid back along the body, a bounding bird's tuck; it
   *   carries the hand wing, which lies one wing thickness under the arm wing,
   *   so a swept hand slides under the arm as primaries tuck beneath the
   *   secondaries.
   * - `leftKnee`, `rightKnee`, `leftHock`, `rightHock`, `leftFoot` and
   *   `rightFoot`: the legs' sagittal hinges for staging. Their spherical
   *   form and contact frames are available through {@link entity}.
   */
  export type Affordance =
    | "leftShoulder"
    | "rightShoulder"
    | "leftWrist"
    | "rightWrist"
    | Leg;

  /** The knee, hock and base of the toes of each leg. */
  export type Leg = `${"left" | "right"}${"Knee" | "Hock" | "Foot"}`;

  /**
   * Lower a standing bird to a rig with soles for `AutoMovieMotionBird.walk`.
   *
   * The wings keep their hinges. Each leg has three rotating links so it
   * can solve its own footprint and sole normal on a course.
   *
   * @param bird The model in its authored standing pose.
   * @returns The model's bones, carried parts and two foot effectors.
   */
  export function entity(
    bird: AutoMovieArchetype<Affordance, Dimension>,
  ): IAutoMovieEntity {
    return entityBird(bird);
  }

  /**
   * Bill tip to tail tip (`length`) and wingtip to wingtip spread level
   * (`span`), metres, and `mass`, kilograms.
   */
  export type Dimension = "length" | "span" | "mass";

  /** The model id and any fixed dimensions. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** The scene model id, which defaults to bird. */
    id?: string;
  }

  /** Units of the dimensions. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = BIRD_UNITS;

  /** The rock pigeon's bands, each with its source. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    BIRD_BANDS;
}
