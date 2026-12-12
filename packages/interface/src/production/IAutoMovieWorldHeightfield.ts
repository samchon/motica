/** Finite lattice baking inputs for a sampled world-height surface. */
export namespace IAutoMovieWorldHeightfield {
  /** Bake a supplied height callback into a row-major terrain lattice. */
  export interface IInput {
    /**
     * Surface identity containing non-whitespace text. Baking preserves its
     * spelling.
     */
    id: string;
    /**
     * World XZ footprint in metres, cloned into the returned surface. This
     * constructor does not admit polygon geometry; downstream world validation
     * owns footprint validity.
     */
    polygon: IInputPolygonItem[];
    /**
     * Finite world XZ position of lattice column zero, row zero. The
     * constructor checks both coordinates before invoking height.
     */
    origin: IInputOrigin;
    /**
     * Strictly positive finite axis pitches in metres. Individually admitted
     * pitches and dimensions do not guarantee representable derived
     * coordinates.
     */
    spacing: IInputSpacing;
    /**
     * Safe integer at least two. Each row contains this many samples; the
     * product with rows has no separate allocation budget here.
     *
     * @minimum 2
     * @type int64
     * @maximum 9007199254740991
     */
    columns: number;
    /**
     * Safe integer at least two. Rows are sampled in increasing positive-Z
     * order, with columns increasing inside each row.
     *
     * @minimum 2
     * @type int64
     * @maximum 9007199254740991
     */
    rows: number;
    /**
     * Called once at each lattice point in row-major order; return finite world
     * Y in metres. An overflowed return throws, and exceptions propagate
     * without retry. Purity is required for deterministic baking but not
     * enforced.
     */
    height: (point: IInputHeightPoint) => number;
    /**
     * Authored support permission copied unchanged to the surface; lattice
     * slope does not infer or override it.
     */
    walkable: boolean;
  }

  /** The spacing object of {@link IInput}. */
  export interface IInputSpacing {
    /** Metres per column in the positive world X direction. */
    x: number;
    /** Metres per row in the positive world Z direction. */
    z: number;
  }

  /** The origin object of {@link IInput}. */
  export interface IInputOrigin {
    /** World X in metres at column zero. */
    x: number;
    /** World Z in metres at row zero. */
    z: number;
  }

  /** One element of `polygon` of `IInput`. */
  export interface IInputPolygonItem {
    /** World X coordinate in metres for this footprint vertex. */
    x: number;
    /** World Z coordinate in metres for this footprint vertex. */
    z: number;
  }

  /** The `point` argument of `height` of `IInput`. */
  export interface IInputHeightPoint {
    /** Sample world X in metres: origin.x + column * spacing.x. */
    x: number;
    /** Sample world Z in metres: origin.z + row * spacing.z. */
    z: number;
  }
}
