import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { fixtureDrawStreetFixture } from "../internal/mounted-fixtures/fixtureDrawStreetFixture";
import { createStreetFixtureArchetype } from "../internal/seeded-parameters/createStreetFixtureArchetype";
import { STREET_FIXTURE_BANDS } from "../internal/street-fixtures/STREET_FIXTURE_BANDS";
import { STREET_FIXTURE_MODELS } from "../internal/street-fixtures/STREET_FIXTURE_MODELS";
import { AutoMovieArchetypeBollard } from "./AutoMovieArchetypeBollard";
import { AutoMovieArchetypeFireHydrant } from "./AutoMovieArchetypeFireHydrant";
import { AutoMovieArchetypeLampPost } from "./AutoMovieArchetypeLampPost";
import { AutoMovieArchetypeSignPost } from "./AutoMovieArchetypeSignPost";
import { AutoMovieArchetypeTrafficCone } from "./AutoMovieArchetypeTrafficCone";

/**
 * Creates a deterministic street fixture fixture and exposes its construction
 * parameters.
 */
export namespace AutoMovieArchetypeStreetFixture {
  /**
   * Read a saved streetFixture recipe and call the corresponding fixed
   * producer.
   *
   * @param params The saved kind and its recorded model, dimensions or
   *   identifier.
   * @param seed The seed used by the selected producer under the original draw
   *   key.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeStreetFixture.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeStreetFixture.Affordance,
    AutoMovieArchetypeStreetFixture.Dimension
  > {
    return createStreetFixtureArchetype(params, seed);
  }

  /**
   * The kinds of street fixture, each built by its own producer:
   *
   * - `trafficCone`: a traffic cone, `AutoMovieArchetypeTrafficCone`.
   * - `bollard`: a steel pipe bollard, `AutoMovieArchetypeBollard`.
   * - `hydrant`: a fire hydrant, `AutoMovieArchetypeFireHydrant`.
   * - `lampPost`: a street lamp post, `AutoMovieArchetypeLampPost`.
   * - `signPost`: a STOP sign on its post, `AutoMovieArchetypeSignPost`.
   */
  export type Kind =
    | "trafficCone"
    | "bollard"
    | "hydrant"
    | "lampPost"
    | "signPost";
  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = [
    "trafficCone",
    "bollard",
    "hydrant",
    "lampPost",
    "signPost",
  ];
  /**
   * The affordance ids:
   *
   * - `top`: a cone's top, a round handle it is lifted by; a bollard's top face.
   * - `post`: a bollard's or a lamp post's shaft, a sign post below its sign, an
   *   upright bar.
   * - `nut`: a hydrant's operating nut, a knob turned about `+Y`.
   * - `pumper`, `hoseLeft`, `hoseRight`: a hydrant's pumper nozzle face on `+Z`
   *   and hose nozzle faces on `+X` and `-X`, sockets a hose couples to.
   * - `face`: a sign's front, a surface a production letters.
   */
  export type Affordance =
    | "top"
    | "post"
    | "face"
    | "nut"
    | "pumper"
    | "hoseLeft"
    | "hoseRight";
  /**
   * The free dimensions, metres unless stated:
   *
   * - `height`: the fixture above the ground; a lamp post's mounting height; a
   *   sign's bottom edge.
   * - `diameter`: a bollard's pipe, a hydrant's barrel, a lamp post's shaft, a
   *   sign post's side.
   * - `head`, `headHeight`: a lamp post's luminaire across and high; `head` also
   *   a sign's side.
   * - `nozzleHeight`: a hydrant's nozzles' centreline above the ground;
   *   `pumperReach`, `hoseReach`: its pumper's and hose nozzles' faces from its
   *   axis.
   * - `base`, `baseHeight`: a lamp post's base across and high.
   * - `mass`: kilograms.
   */
  export type Dimension =
    | "height"
    | "diameter"
    | "nozzleHeight"
    | "pumperReach"
    | "hoseReach"
    | "base"
    | "baseHeight"
    | "head"
    | "headHeight"
    | "mass";
  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: typeof fixtureDrawStreetFixture =
    fixtureDrawStreetFixture;
  /**
   * The read model names each kind selects from in `MODELS`, `never` for a kind
   * without read models.
   */
  export interface IKindModels {
    /** The MUTCD's 18 and 28 in cones. */
    trafficCone: "cone 18 in" | "cone 28 in";

    /** Reliance's R-1007 bollards. */
    bollard: "R-1007-04" | "R-1007-06" | "R-1007-08" | "R-1007-10";

    /** A hydrant has no read model names. */
    hydrant: never;

    /** A lamp post has no read model names. */
    lampPost: never;

    /** The MUTCD's 30 and 36 in STOP signs. */
    signPost: "STOP 30 in" | "STOP 36 in";
  }

  /**
   * The read models: the MUTCD's 18 and 28 in cones, Reliance's R-1007 bollards
   * and the MUTCD's 30 and 36 in STOP signs.
   */
  export type Model = IKindModels[Kind];
  /**
   * Each kind's models with the figures each fixes, its default first; none for
   * a kind with one read model.
   */
  export const MODELS: Readonly<{
    [K in Kind]?: Readonly<
      Record<
        IKindModels[K],
        Readonly<
          Partial<Record<AutoMovieArchetypeStreetFixture.Dimension, number>>
        >
      >
    >;
  }> = STREET_FIXTURE_MODELS;
  /**
   * The parameters: the kind, and any free dimension fixed to a value inside
   * its band.
   */
  export type IParams = {
    [K in Kind]: IKindParams<K>;
  }[Kind];

  /** One kind's parameters, offering only the models that kind reads. */
  export interface IKindParams<K extends Kind> extends Partial<
    Record<Dimension, number>
  > {
    /** Which fixture. */
    kind: K;
    /**
     * A cone's, a bollard's or a sign's read model; drawn from the seed when
     * absent. A hydrant and a lamp post have one model.
     */
    model?: IKindModels[K];
    /** The model's id, unique in a scene; `streetFixture` when absent. */
    id?: string;
  }
  /** The band of each free dimension, by kind. */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = STREET_FIXTURE_BANDS;
  /** The fixed producer of each saved kind. */
  export const PRODUCERS = {
    trafficCone: AutoMovieArchetypeTrafficCone.create,
    bollard: AutoMovieArchetypeBollard.create,
    hydrant: AutoMovieArchetypeFireHydrant.create,
    lampPost: AutoMovieArchetypeLampPost.create,
    signPost: AutoMovieArchetypeSignPost.create,
  } as const satisfies Readonly<
    Record<Kind, (...args: never[]) => AutoMovieArchetype.IAdmission<AutoMovieArchetype>>
  >;
}
