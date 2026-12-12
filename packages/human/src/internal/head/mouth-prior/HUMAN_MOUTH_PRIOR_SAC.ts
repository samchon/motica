import type { IHumanMouthSacLaw } from "./IHumanMouthSacLaw";

/**
 * The oral sac's sections behind the vestibule.
 *
 * Birkholz 2013, Figure 6, gives the upper and lower covers
 * (docs/sources/birkholz-2013-vocal-tract.md). Here `roof`, `floor` and
 * `width` give their heights, depths and half widths along the tract.
 * The fitted `vault` conic runs from the upper gum to the midline.
 *
 * Basis: Derived, the values only. Read on MetaHuman Ada (LOD 0, locally under Epic's licence;
 * no mesh data is kept), cut by planes square to the depth every 4 mm from
 * 20 mm behind the lips' front (107.5 mm forward) to 72 mm, in shares of its
 * face (stomion 1423.0 mm high, menton 41.2 mm below). The roof is the teeth
 * mesh's palate and velum at the midline, the surface the mouth shows above,
 * as the bag's roof stands hidden over it; it peaks 23.5 mm above the stomion
 * 32 mm back and the velum falls to 9.3 mm at 72 mm. The floor is the bag's
 * at the midline, and the half width is the bag's at the line from the
 * stomion at the lips' front to the bag's rearmost point, 77.39 mm back and
 * 5.31 mm up, the back pole's depth.
 *
 * Immature: one specimen at its neutral. The cut 56 mm back is left out,
 * where the hard palate's back edge folds over in the source; behind the
 * velum's last cut the bag's own roof rises again, so the sac closes on its
 * last section rather than at the bag's height.
 *
 * The vault is the teeth mesh's palate cut by planes square to the depth
 * every 2 mm from 24 to 40 mm behind the lips' front, from the midline to its
 * foot, where the cut drops onto the upper crowns' palatal necks (13.5 to
 * 17.5 mm out, 8.8 to 11.2 mm above the stomion). In the box from the foot to
 * the midline every cut keeps one shape: the conic that leaves the foot at
 * slope 1.85 and reaches the midline level, at shoulder 0.615, fitted by least
 * squares to its 582 samples (residual 0.032 of the box's height). Derived.
 */
export const HUMAN_MOUTH_PRIOR_SAC: IHumanMouthSacLaw = {
  depth: [
    0.485, 0.583, 0.68, 0.777, 0.874, 0.971, 1.068, 1.165, 1.262, 1.456, 1.553,
    1.65, 1.748,
  ],
  roof: [
    0.379, 0.487, 0.559, 0.57, 0.559, 0.546, 0.533, 0.504, 0.456, 0.436, 0.417,
    0.385, 0.225,
  ],
  floor: [
    -0.341, -0.347, -0.352, -0.358, -0.362, -0.364, -0.366, -0.366, -0.364,
    -0.36, -0.335, -0.309, -0.263,
  ],
  width: [
    0.507, 0.556, 0.603, 0.641, 0.671, 0.702, 0.714, 0.727, 0.729, 0.72, 0.686,
    0.643, 0.527,
  ],
  back: 1.878,
  vault: { slope: 1.85, shoulder: 0.615 },
};
