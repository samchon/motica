/**
 * The resting tongue's heights, as shares of the face below the lips, and its
 * root, in the eye-to-stomion span.
 *
 * Birkholz 2013, Figure 7, places the tongue body and controls the root
 * independently. Here the floor and dorsum bound an elliptical body, and
 * the root is the back of the loft (docs/sources/birkholz-2013-vocal-tract.md).
 *
 * Basis: Derived, the values only. Read on MetaHuman Ada (LOD 0, locally under Epic's licence;
 * no mesh data is kept): its stomion 1423.0 mm high, its soft-tissue menton
 * 41.2 mm below, the tongue's underside 9.9 mm below the stomion and its
 * dorsum 12.5 mm above. The tongue's root, where its dorsum drops into the
 * pharynx, is placed in the midsagittal frame of the eye's globe centre and
 * the stomion: from the stomion, `root[0]` of the span from the globe to the
 * stomion and `root[1]` of the same span turned a right angle forward-up
 * (`(-dy, dx)` in `(x, y)`).
 *
 * Immature: one specimen, at MetaHuman's neutral, whose tongue rests clear of
 * the palate.
 */
export const HUMAN_MOUTH_PRIOR_CAVITY: {
  /** Depth of the tongue's underside below the stomion, share of stomion to menton. */
  readonly tongueFloor: number;
  /** Height of the tongue's dorsum above the stomion, same share. */
  readonly tongueDorsum: number;
  /** The tongue's root in the globe-stomion frame. */
  readonly root: readonly [number, number];
} = {
  tongueFloor: 0.24,
  tongueDorsum: 0.3,
  root: [-0.355, -0.752],
};
