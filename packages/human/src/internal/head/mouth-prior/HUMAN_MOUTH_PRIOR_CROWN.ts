import type { IHumanMouthCrownLaw } from "./IHumanMouthCrownLaw";

/**
 * Crown sections by tooth kind, as shares of the crown's Wheeler width and
 * depth at shares of its height from the neck (0) to the edge (1).
 *
 * Gray 1918, XI.2a, describes each permanent crown from its neck to its
 * cutting edge or cusps (docs/sources/birkholz-2013-vocal-tract.md).
 * Here four sections give its width and its labial and lingual reaches
 * as shares of Wheeler's crown dimensions.
 *
 * Basis: Derived, the shares only. Observed on MetaHuman's teeth mesh (Ada, LOD 0, read locally
 * under Epic's licence; no mesh data is kept): each visible crown cut by
 * horizontal planes 0.5 mm apart with the recovery package's section
 * observation, framed by the arch's tangent and outward normal, from its gum
 * line to its edge or cusps, averaged over the jaws' teeth of the kind. The
 * neck's section is not a share: its width is Wheeler's cervical diameter
 * (`IAutoMovieHumanMouthPrior.ITooth.neck`), since the gum covers MetaHuman's
 * cervical third, and its depth the crown's, centred, where MetaHuman's
 * crowns are deepest.
 *
 * Immature: MetaHuman crowns are low-polygon and show 3 to 6 mm of crown, so
 * the shares are read over the visible crown and stretched to Wheeler's
 * height; the lingual fossa's concavity and the cusps' separate tips are
 * smoothed into one convex section per height. The lean is the upper teeth's,
 * whose crowns are tracked over their whole visible height.
 */
export const HUMAN_MOUTH_PRIOR_CROWN: Readonly<
  Record<"incisor" | "canine" | "premolar" | "molar", IHumanMouthCrownLaw>
> = {
  incisor: {
    shares: [0.25, 0.5, 0.75, 0.9],
    width: [0.99, 0.985, 0.95, 0.88],
    labial: [0.44, 0.37, 0.27, 0.21],
    lingual: [0.38, 0.25, 0.17, 0.13],
    shoulder: 0.45,
    lean: 0.21,
  },
  canine: {
    shares: [0.25, 0.5, 0.75, 0.9],
    width: [0.99, 0.96, 0.86, 0.72],
    labial: [0.42, 0.34, 0.23, 0.18],
    lingual: [0.38, 0.25, 0.16, 0.13],
    shoulder: 0.42,
    lean: 0.31,
  },
  premolar: {
    shares: [0.25, 0.5, 0.75, 0.9],
    width: [0.986, 0.928, 0.756, 0.514],
    labial: [0.408, 0.305, 0.199, 0.116],
    lingual: [0.524, 0.408, 0.191, 0.11],
    shoulder: 0.45,
    lean: 0,
  },
  molar: {
    shares: [0.25, 0.5, 0.75, 0.9],
    width: [1, 0.98, 0.9, 0.75],
    labial: [0.47, 0.45, 0.4, 0.3],
    lingual: [0.48, 0.46, 0.4, 0.3],
    shoulder: 0.55,
    lean: 0,
  },
};
