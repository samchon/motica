/**
 * Parameters of the mouth's construction: where the head's lips are read,
 * and how the fissure, the lining, the teeth, the gums and the tongue are
 * lofted.
 */
export interface IHumanMouthConstructionParams {
  /** Masculine (-1) to feminine (1). */
  readonly sex: number;

  /** Station of the menton on the host's median front (phase 0), mm. */
  readonly mentonStationMm: number;

  /** Lateral places the contact valley is read at, an even split of the half width. */
  readonly contactSamples: number;

  /** Height each valley search spans either side of its neighbour's, mm. */
  readonly valleyReachMm: number;

  /** The oral lining's sac. */
  readonly sac: {
    /** Largest station step of its loft, mm. */
    readonly stepMm: number;

    /**
     * Conic shoulder of its cavity's sections; ahead of the canine the
     * vestibule's dome's round to an ellipse's.
     */
    readonly shoulder: number;

    /**
     * Room between the upper incisors' labial faces, with their mucosa, and
     * the vestibule's front pole, mm.
     */
    readonly domeClearanceMm: number;

    /**
     * Shares of the front dome's depth, decreasing from 1 toward 0, at which
     * its closed-form sections are read.
     */
    readonly domeShares: readonly number[];

    /**
     * Largest step, mm, of the sections read off the dental arch between the
     * cavity's sections and on to the dome's deepest one.
     */
    readonly archStepMm: number;

    /** Fourier order of its loft. */
    readonly order: number;

    /** Samples round each section. */
    readonly samples: number;
  };

  /** The port's band between the lips' rim and the sac. */
  readonly port: {
    /**
     * Rails read round the sac, evenly in its phase.
     *
     * Where the sac's sides stop reaching the vestibule's front wall the rail
     * steps from the frontmost cavity section toward the front pole, and the
     * port's periodic cubic through the rails rings across that step: enough
     * rails keep the ring inside the sac. On a synthetic adult head 16 rails
     * rang 0.6 mm past the front pole and 32 kept 1.2 mm inside it.
     */
    readonly rails: number;

    /** Columns round the band. */
    readonly columns: number;

    /**
     * Distances out from the rim, increasing, at which the lips' skin lays a
     * ring of its own vertices per column, mm.
     *
     * The collar replaces the host's skin up to its last ring with each lip
     * running straight from where the host turns convex to the apex where the
     * two lips meet, and the rims recess there (`collarConstructionPortRings`):
     * the last ring must lie past that turn. The first ring's distance is the
     * legs of the rims' quadratic into the crease.
     */
    readonly collarMm: readonly number[];
  };

  /**
   * Largest station step of a tooth's, a gum's or the tongue's loft, and of
   * the port's band from the lips' front to the vestibule wall's sides, mm.
   */
  readonly partStepMm: number;

  /** Largest distance a part's triangles may stand off its surface, mm. */
  readonly partChordMm: number;
}
