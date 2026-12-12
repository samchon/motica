import type { IHumanEyeConstructionParams } from "./eye-construction/IHumanEyeConstructionParams";
import { humanEyelidRule } from "./eyelid/humanEyelidRule";
import { HUMAN_FACE_PRIORS_PUBLISHED } from "./face-priors/HUMAN_FACE_PRIORS_PUBLISHED";

/**
 * Specimen parameter preset for F1's eye globe seating, orbital pocket gap,
 * anatomical tarsal margin shelf, and bilateral palpebral-fissure ciliary
 * outline.
 *
 * Basis and provisional status:
 * - Globe seating offsets (`globeDiameterMm`, `apexRecessionMm`,
 *   `equatorRecessionMm`, `posteriorRecessionMm`, `visibleCapAdvanceMm`,
 *   `capBlendMm`) and frontal ciliary arch table
 *   (`hostArches`, `rimCentreMm`) are single-specimen F1-calibrated values
 *   (`Own` / `ESTIMATE` in `f1-rules.md`), isolated here as pure data injected
 *   into the general eye-construction and eyelid-port builders.
 * - `marginShelf.upperMarginThicknessMm` (1.95 mm) and `lowerMarginThicknessMm`
 *   (1.87 mm) come from published ocular biometry (`Source`: Hykin & Bron 1992
 *   via Zhu et al. 2022); the radial recess offsets, conic canthal fillet
 *   setbacks, and band-profile squareness are `ESTIMATE` parameters deriving
 *   the posterior conjunctival rail directly from `hostArches`.
 */
export const HUMAN_F1_EYE_PARAMS: IHumanEyeConstructionParams = {
  // Own: transverse bounding extent of F1's positive-side globe in the head frame, mm.
  globeDiameterMm: 29.955,
  // Own: F1's corneal apex, equator, and posterior pole recessions behind the scaled biometric profile, mm.
  apexRecessionMm: 0.237,
  equatorRecessionMm: 1.2,
  posteriorRecessionMm: 1.41,
  // ESTIMATE: limbal blend span in biometric units before scaling to `globeDiameterMm`, mm.
  limbalWidthMm: 3.75,
  // Own / ESTIMATE: visible anterior cap advance over the buried globe and its ease-in blend span, mm.
  visibleCapAdvanceMm: 0.76,
  capBlendMm: 5,
  // The posterior rail belongs to this pocket and shares the lid rule's gap in mm.
  conjunctivalGapMm: humanEyelidRule.gap,
  eyelidPort: {
    referenceCanthalSpanMm: 33.00157785415647,
    rimCentreMm: [-2.2, 1.5],
    // ESTIMATE: 192 columns (~0.3 mm circumferential spacing) resolves sharp 0.25-0.35 mm conic canthal corners cleanly.
    columns: 192,
    rows: 24,
    railScanMm: 0.2,
    // Own: F1 +Z anterior ciliary border (`trunk` cut) in head frontal coordinates
    // relative to `eye.origin` ([dZ, dY] mm; dZ > 0 lateral, dY > 0 up).
    // Conic canthal fillets (`medialTipFilletMm: 0.22`, `lateralTipFilletMm: 0.15`, ESTIMATE)
    // sharpen the lateral commissure while retaining a subtle medial caruncle rounding.
    hostArches: {
      tipFilletMm: 0.2,
      medialTipFilletMm: 0.22,
      lateralTipFilletMm: 0.15,
      upper: [
        [-10.95, -4.15],
        [-10.6, -3.05],
        [-10.13, -1.9],
        [-9.53, -1.05],
        [-8.53, -0.25],
        [-7.03, 0.8],
        [-5.03, 1.95],
        [-2.53, 2.8],
        [-0.03, 3.18],
        [2.97, 3.18],
        [5.97, 2.95],
        [8.97, 2.65],
        [11.47, 2.0],
        [12.97, 1.25],
        [13.97, 0.15],
        [14.27, -0.75],
      ],
      lower: [
        [-10.95, -4.15],
        [-10.55, -4.95],
        [-10.13, -5.5],
        [-9.53, -5.95],
        [-8.53, -6.28],
        [-7.03, -6.65],
        [-5.03, -7.05],
        [-2.53, -7.42],
        [-0.03, -7.6],
        [2.97, -7.42],
        [5.97, -6.88],
        [8.97, -5.85],
        [11.47, -4.35],
        [12.97, -3.0],
        [13.97, -1.65],
        [14.27, -0.75],
      ],
    },
    // Derived posterior conjunctival rail + ~2 mm anatomical tarsal margin shelf.
    marginShelf: {
      upperMarginThicknessMm: HUMAN_FACE_PRIORS_PUBLISHED.lidMarginUpperMm,
      lowerMarginThicknessMm: HUMAN_FACE_PRIORS_PUBLISHED.lidMarginLowerMm,
      upperRecessMm: 0.5,
      lowerRecessMm: 0.62,
      canthalRecessMm: 0.14,
      shelfSquareness: 0.24,
      canthalFadeRad: 0.45,
    },
  },
};
