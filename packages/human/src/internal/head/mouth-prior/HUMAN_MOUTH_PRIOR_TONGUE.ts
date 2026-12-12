import type { IHumanMouthTongueLaw } from "./IHumanMouthTongueLaw";

/**
 * The resting tongue's sections.
 *
 * Basis: Derived. Observed on MetaHuman's tongue (Ada, LOD 0, read locally
 * under Epic's licence; no mesh data is kept), cut by planes square to its
 * length at each share between its root (the root of
 * `HUMAN_MOUTH_PRIOR_CAVITY`, where the dorsum drops into the pharynx) and its
 * tip, 45.05 mm. Each cut is chained and walked from the dorsum's midline down
 * each side to the sulcus, where the mouth floor's sheet leaves the tongue:
 * the walk's widest point gives the level and half width, and its crossing of
 * each quarter's box diagonal the conic shoulder. The underside at the midline
 * is the tongue's floor where the tongue sits on the mouth floor, and the free
 * tip's underside from the frenulum's fold forward (between shares 0.73 and
 * 0.74). Heights are shares of the dorsum's height over the tongue's floor
 * (22.25 mm), widths of its half width beside the lower first molars
 * (16.2 mm), and the tip's point stands 0.49 of the height up.
 *
 * Immature: one specimen at its neutral. Behind share 0.11 the root closes as
 * a rounded end where MetaHuman's descends into the pharynx, and the lower
 * shoulders at shares 0.11 and 0.17 hold the one at 0.23, as the sides there
 * meet the floor's sheet above the tongue's floor.
 *
 * The margins' clearance is their median distance inside the nearest
 * lateral teeth or gum, 1.3 mm (1 to 1.7 mm along the arch).
 *
 * The dorsum extends Birkholz 2013, Figure 7, to an elliptical body
 * (docs/sources/birkholz-2013-vocal-tract.md). Its parameters are fitted
 * by least squares to the cuts' tops above, which it
 * meets within 0.08 mm rms and 0.14 mm at most: the body's ellipse centred on
 * the floor 19.6 mm from the root, 26.2 mm long and 22.6 mm high in radius,
 * the blade's control point 40.9 mm along and 16.7 mm up, and a tip circle of
 * 1.93 mm. Source construction, Derived parameters.
 */
export const HUMAN_MOUTH_PRIOR_TONGUE: IHumanMouthTongueLaw = {
  shares: [
    0.11, 0.17, 0.23, 0.29, 0.35, 0.41, 0.47, 0.53, 0.59, 0.65, 0.71, 0.77, 0.83,
    0.89, 0.94, 0.98,
  ],
  outline: {
    body: [0.434, 0, 0.581, 1.014],
    blade: [0.908, 0.749],
    tip: 0.043,
  },
  bottom: [
    0, 0, 0, 0, 0, 0, 0, 0, 0, 0.024, 0.047, 0.352, 0.361, 0.368, 0.386, 0.415,
  ],
  centre: [
    0.605, 0.653, 0.658, 0.694, 0.699, 0.695, 0.708, 0.75, 0.729, 0.694, 0.657,
    0.612, 0.567, 0.516, 0.515, 0.503,
  ],
  width: [
    1.01, 1.065, 1.098, 1.111, 1.096, 1.071, 1.038, 0.997, 0.951, 0.901, 0.845,
    0.782, 0.701, 0.596, 0.471, 0.309,
  ],
  shoulderUp: [
    0.521, 0.521, 0.527, 0.516, 0.505, 0.494, 0.482, 0.44, 0.461, 0.506, 0.518,
    0.517, 0.497, 0.489, 0.475, 0.393,
  ],
  shoulderDown: [
    0.137, 0.137, 0.137, 0.058, 0.036, 0.058, 0.105, 0.152, 0.136, 0.144, 0.436,
    0.441, 0.451, 0.461, 0.55, 0.558,
  ],
  tip: 0.49,
  clearance: 1.3,
};
