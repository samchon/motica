/**
 * The jaw's centre of rotation as it opens, in the midsagittal frame of the
 * eye's globe centre and the stomion: from the stomion, `[0]` of the span
 * from the globe to the stomion and `[1]` of the same span turned a right
 * angle forward-up (`(-dy, dx)` in `(x, y)`), as `HUMAN_MOUTH_PRIOR_CAVITY`'s
 * root.
 *
 * Birkholz 2013, Figure 7, rotates the lower jaw about an effective
 * transverse axis and permits translation. This landmark fits a pure
 * opening to one fixed axis (docs/sources/birkholz-2013-vocal-tract.md).
 *
 * Basis: Derived, the place only. Read on MetaHuman Ada (LOD 0, evaluated locally under
 * Epic's licence; no mesh data is kept): the fixed point of the lower teeth's
 * rigid motion under `jawOpen` 0.6 (Horn's quaternion method), 88.9 mm behind
 * and 16.9 mm above her stomion, which stands 74.5 mm from her right globe's
 * centre. It moves 1.6 mm from `jawOpen` 0.3 to 1 (7 to 24 degrees). It stands about
 * 10 mm below her `FACIAL_C_Jaw` joint, which the rig also translates as it
 * turns; one rotation about this centre carries the teeth as the rig does.
 *
 * Immature: one specimen.
 */
export const HUMAN_MOUTH_PRIOR_JAW_CENTRE: readonly [number, number] = [
  -0.676, -1.009,
];
