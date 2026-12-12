/**
 * The swinging ankle and its articulated sole are corrected together at a key.
 * Unlike the three-pass flat-foot rocker, obstacle callbacks also read the
 * changed fore and aft world locations against the kerb ramps. Bound this
 * extra coupling and check the displayed sole against the rigid allowance
 * after the last effective correction.
 */
export const SWING_CLEARANCE_PASSES: number = 16;
