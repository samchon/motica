import type { IAutoMovieGeometryError } from "../errors/IAutoMovieGeometryError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { AutoMovieVector3Tuple } from "../geometry/AutoMovieVector3Tuple";
import type { IAutoMovieBlendColumn } from "./IAutoMovieBlendColumn";
import type { IAutoMovieLoftContract } from "./IAutoMovieLoftContract";
import type { IAutoMovieSolidHost } from "./IAutoMovieSolidHost";
import type { IAutoMovieSolidIntersection } from "./IAutoMovieSolidIntersection";
import type { IAutoMovieSolidJoinWidthLaw } from "./IAutoMovieSolidJoinWidthLaw";
import type { IAutoMovieSolidRail } from "./IAutoMovieSolidRail";
import type { IAutoMovieSolidRailLegacyStation } from "./IAutoMovieSolidRailLegacyStation";
import type { IAutoMovieSolidRailStation } from "./IAutoMovieSolidRailStation";
import type { IAutoMovieSolidSurface } from "./IAutoMovieSolidSurface";

/** Kept-side rail joins between a periodic part and a host surface atlas. */
export namespace IAutoMovieSolidJoin {
  /** A composed contact and its readers; t is the curve's radian parameter. */
  export interface IJoin {
    /** The intersection curve. */
    curve: IAutoMovieSolidIntersection.ICurve;

    /** Which side of the host the part keeps. */
    keep: IAutoMovieSolidRail.Keep;

    /**
     * Declared G2 boundary continuity under regular compatible source/width
     * jets; sampled admission and later publication do not certify the whole
     * skin.
     */
    continuity: "G2";

    /**
     * Read the rails at curve parameter t in radians. A successful null means
     * the local solve did not settle on a rail.
     */
    rail(t: number): IAutoMovieResult<IAutoMovieSolidRail.IRail | null, IAutoMovieGeometryError, null>;

    /**
     * Explain the solve at radian parameter t, reporting the quantities
     * read and the failed premise (`AutoMovieEngineSolidRail.explain`); null
     * when the curve has no point at t.
     */
    explain(t: number): IAutoMovieSolidRail.IExplanation | null;

    /**
     * Read host-first and part-last boundary ribbons at radian parameter t;
     * null means no rail.
     */
    column(t: number): IAutoMovieResult<IAutoMovieSolidJoin.IColumn | null, IAutoMovieGeometryError, null>;

    /**
     * Sample the host chart loop at count uniform radian parameters from the
     * seed. A successful null means at least one rail did not settle.
     */
    loop(count: number): IAutoMovieResult<[number, number][] | null, IAutoMovieGeometryError, null>;

    /**
     * Read current chord laws at radian t, in mm; part is null for a fixed
     * station.
     */
    widths(t: number): IJoinWidthsResult;
  }

  /** The blend's two edge ribbons and outward source at one curve parameter. */
  export interface IColumn extends IAutoMovieBlendColumn {
    /** The rails it runs between. */
    rail: IAutoMovieSolidRail.IRail;

    /**
     * World direction cross(host.u,host.v)*host.orientation at the host rail;
     * unnormalized, with magnitude inherited from that chart's units.
     */
    outward: AutoMovieVector3Tuple;
  }

  /** Borrowed surfaces, trace request and width laws for one kept-side join. */
  export interface IInput {
    /** The attached part or cutter, `v` periodic. */
    part: IAutoMovieSolidSurface;

    /**
     * The host or base: one surface, or an atlas of the faces of a solid
     * already merged (`IAutoMovieSolidAtlas`).
     */
    host: IAutoMovieSolidHost.IInput;

    /** The intersection's seed, from the landmarks that locate the contact. */
    seed: IAutoMovieSolidIntersection.IInput["seed"];

    /**
     * The curve parameter, defaulting to phase. Phase uses a station rail; both
     * angle and arc use the original square rail direction in the part's chart.
     * Width laws use that same curve parameter in radians.
     */
    parameter?: IAutoMovieSolidIntersection.IParameter;

    /**
     * Traced points over one turn.
     *
     * @minimum 8
     * @multipleOf 1
     */
    count: number;

    /**
     * Intended mm meeting tolerance; the existing solver also includes the
     * unscaled law residual.
     */
    tolerance: number;

    /** Least angle between the tangent planes along the curve, radians. */
    grazing: number;

    /**
     * The curve already traced from this seed on these surfaces with this
     * parameter, count and tolerance, when the caller traced it to read a width
     * law from it; absent, the join traces it.
     */
    curve?: IAutoMovieSolidIntersection.ICurve;

    /**
     * The rails' sides at a curve point from a declared loop
     * (`IAutoMovieSolidRail.IToward`), for a supplied curve that is tangential
     * over part of its turn, where the normals cannot tell them; null where the
     * loop cannot either, which leaves no rail there. Absent, the sides come
     * from the two surfaces' normals and the kept side.
     */
    toward?: (
      point: IAutoMovieSolidIntersection.IPoint,
    ) => IAutoMovieResult<IAutoMovieSolidRail.IToward | null, IAutoMovieGeometryError, null>;

    /**
     * Width laws in the curve's parameter: chords from the curve to each rail,
     * mm, positive.
     */
    width: IInputWidth;

    /**
     * Whether the chords shrink where they do not fit
     * (`AutoMovieEngineSolidJoinClamp`); absent, such a width is refused.
     */
    clamp?: boolean;
  }

  /** The width object of {@link IInput}. */
  export interface IInputWidth {
    /**
     * On the part: a chord per parameter, or `{ station }` (phase parameter
     * only), the part's rail at one station for every phase, where a lofted
     * part's first own section stands, beyond the curve's farthest reach along
     * the part.
     */
    part: IPartWidth;

    /**
     * Positive finite chord in millimetres at trace parameter t in radians. The
     * retained callback is read repeatedly and must remain stable; exceptions
     * propagate. Rail results may be cached while widths reads this law again,
     * so changing the law invalidates the join's consistency.
     */
    host(t: number): number;

    /**
     * The share of its lean a rail that leans along its part's station lines
     * keeps at a parameter; absent, all of it.
     */
    lean?: (t: number) => number;
  }

  /**
   * The part's rail width: a tagged chord law or fixed station, or their
   * earlier spellings, a bare law function and an untagged `{ station }`.
   */
  export type IPartWidth =
    | IAutoMovieSolidJoinWidthLaw
    | IAutoMovieSolidRailStation
    | IAutoMovieSolidRailLegacyStation
    | ((t: number) => number);

  /** The nullable contact and its ordered observed diagnostics. */
  export interface IResult {
    /** The join, or null when a check fails. */
    join: IAutoMovieSolidJoin.IJoin | null;

    /**
     * Where a refused width failed, as indices of the curve's points: every point
     * without its rails, between two crossing edges of a rail, or whose column
     * folds. Empty where the refusal names no place.
     */
    faults?: number[];

    /** Diagnostics observed by this execution path, in order. */
    diagnostics: IAutoMovieLoftContract.IDiagnostic[];

    /** Unchanged findings from refused source reads. */
    errors?: readonly IAutoMovieGeometryError[];
  }

  /** The result of `IJoin.widths`. */
  export interface IJoinWidthsResult {
    /**
     * Current host chord-law value in millimetres, read without a new positive
     * admission check.
     */
    host: number;

    /**
     * Current part chord-law value in millimetres, or null when its rail uses
     * an absolute station.
     */
    part: number | null;
  }
}
