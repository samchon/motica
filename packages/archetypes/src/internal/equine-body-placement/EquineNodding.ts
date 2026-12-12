import { EQUINE_HARNESS_HEAD } from "../equine-equipment/EQUINE_HARNESS_HEAD";

/**
 * Equid head-carried vocabulary: neck, head, bridle and the optional
 * nostrils, which nod with the neck. The ear plates, the jaw and the upper lip
 * are bones of their own, hung from the head.
 */
export const EquineNodding: readonly string[] = [
  "neck",
  ...EQUINE_HARNESS_HEAD,
  "leftNostril",
  "rightNostril",
];
