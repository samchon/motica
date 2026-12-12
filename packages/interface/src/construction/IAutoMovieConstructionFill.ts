/**
 * A small disc of the realized skin, about a datum point, faired into a G1
 * thin-plate patch once every face is drawn and closed.
 *
 * Where meeting surfaces leave a corner or a fold that no operator owns, as a
 * host's wall turning into a port's band under a slit, the orthodox remedy
 * trims a small neighbourhood and fills it G1 to its rim; the engine fills a
 * disc of the skin whose path along its edges from the nearest skin vertex to
 * the datum is shorter than `radius`, holding the two rings outside it. An
 * anchor evaluates the named face's own chart to obtain that datum. A datum
 * farther than `radius` from every skin vertex produces a diagnostic and the
 * fill is left out.
 */
export type IAutoMovieConstructionFill = {
  /**
   * The disc's radius along the skin, metres, positive.
   *
   * @exclusiveMinimum 0
   */
  radius: number;
} & (
  | {
      /** The datum in the construction's frame, metres. */
      point: [number, number, number];
    }
  | {
      /** A datum carried by the named realized face as that face changes. */
      anchor: {
        face: string;
        /**
         * Share of the face's owned station interval, from 0 to 1.
         *
         * @minimum 0
         * @maximum 1
         */
        stationShare: number;
        /** Phase on the face, radians. */
        phase: number;
      };
    }
);
