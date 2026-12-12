/** Buffers for one self-contact pass over a sheet. */
export namespace IAutoMovieProjectSoftClothSelfContact {
  /** A sheet's particles at one step. */
  export interface IProps {
    /**
     * Particles along the first axis, at least 2.
     *
     * @minimum 2
     * @multipleOf 1
     */
    columns: number;

    /**
     * Particles along the second axis, at least 2.
     *
     * @minimum 2
     * @multipleOf 1
     */
    rows: number;

    /** Packed positions before the step, world metres. */
    position: Float64Array<ArrayBufferLike>;

    /** Packed predicted positions, changed in place, world metres. */
    predicted: Float64Array<ArrayBufferLike>;

    /** Inverse masses, per kilogram; 0 holds a particle. */
    inverseMass: Float64Array<ArrayBufferLike>;

    /**
     * The sheet's half thickness, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    thickness: number;

    /** Coulomb friction, not negative. */
    friction: number;
  }

  /** What one pass found. */
  export interface IResult {
    /** Point against triangle contacts projected. */
    faces: number;

    /** Edge against edge contacts projected. */
    edges: number;

    /** Contacts crossed within the step and stopped at their first touch. */
    swept: number;
  }
}
