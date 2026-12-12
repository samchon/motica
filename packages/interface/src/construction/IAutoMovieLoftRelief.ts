import type { AutoMovieVector3Tuple } from "../geometry/AutoMovieVector3Tuple";

/**
 * Height field over a station and phase window of a base loft. The cubic
 * control net gives a displacement in millimetres along the authored world
 * direction. Keep the three outer rows and columns at zero so height and its
 * first two partials vanish at the window edge. Changing the net changes
 * height; changing the window changes its support.
 */
export interface IAutoMovieLoftRelief {
  /** Relief identifier used by diagnostics and part references. */
  name: string;

  /** Increasing physical station window on the base loft, in millimetres. */
  stations: IAutoMovieLoftRelief.IRange;

  /**
   * Phase window in radians. The evaluator wraps the endpoint difference to one
   * turn; a whole-turn difference or equal endpoints selects a full turn.
   */
  phases: IAutoMovieLoftRelief.IRange;

  /**
   * Unit world displacement direction. With turn present, this direction
   * applies at the middle of the window.
   */
  axis: [number, number, number];

  /**
   * Optional unit world direction perpendicular to axis. At phase t the
   * displacement direction is cos(t − c) × axis + sin(t − c) × turn, where c is
   * the middle phase of the window. Omit it for a fixed axis.
   */
  turn?: [number, number, number];

  /**
   * The height's direction as a field of the window instead of the window
   * middle's rule. Two angle nets share the control grid of `heights`: the turn
   * `phi` from `axis` toward `turn`, and the tilt `psi` toward `axis x turn`.
   * The direction is `cos(psi) (cos(phi) axis + sin(phi) turn) + sin(psi) (axis
   * x turn)`. Unlike the height, the nets need no zero rings. Read `phi` off
   * the base's own normal at the control points to keep the height along the
   * wall. Do so where the window is too long against the wall's radius for one
   * axis or one turn. Requires `turn`. Absent, the direction is `axis`, or with
   * `turn` its rotation by the phase from the window's middle.
   */
  bearing?: IAutoMovieLoftRelief.IBearing;

  /**
   * Number of station controls in the net. Use at least seven rows to leave
   * interior controls after the three zero rows at each end.
   */
  rows: number;

  /**
   * Number of phase controls in each row. Use at least seven columns to leave
   * interior controls after the three zero columns at each end.
   */
  columns: number;

  /**
   * Control heights in millimetres, stored in rows from the lowest station with
   * phase varying within each row. Supply rows × columns values with the three
   * outer rows and columns zero.
   */
  heights: number[];

  /**
   * Optional station shift in millimetres on the same net and zero border as
   * heights. The reader evaluates height at s + D(s, t) for interpolated shift
   * D. Omit the field to read height at the base station s.
   */
  shift?: number[];
}

/** Direction field and window endpoints of a loft relief. */
export namespace IAutoMovieLoftRelief {
  /** Direction and partial derivatives through total order two. */
  export interface IBearingJet {
    /** World direction. */
    direction: AutoMovieVector3Tuple;
    /** First station derivative. */
    station: AutoMovieVector3Tuple;
    /** First phase derivative. */
    phase: AutoMovieVector3Tuple;
    /** Second station derivative. */
    stationSecond: AutoMovieVector3Tuple;
    /** Mixed station and phase derivative. */
    stationPhase: AutoMovieVector3Tuple;
    /** Second phase derivative. */
    phaseSecond: AutoMovieVector3Tuple;
  }

  /**
   * A relief's direction field: angle control values in radians, `rows *
   * columns` each, row by row from the window's lowest station. The same
   * uniform cubic B-spline as `heights` reads them.
   */
  export interface IBearing {
    /** The turn `phi` from `axis` toward `turn`. */
    turn: number[];

    /** The tilt `psi` toward `axis x turn`; absent, zero everywhere. */
    tilt?: number[];
  }

  /**
   * Endpoints of an authored relief window. The stations field interprets them
   * in millimetres and phases in radians with wrapped width.
   */
  export interface IRange {
    /** Window start in the owning field's units. */
    readonly start: number;
    /**
     * Window end in the owning field's units. Phase windows apply their
     * wrapped-width convention to this endpoint.
     */
    readonly end: number;
  }
}
