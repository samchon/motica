import { EQUINE_HARNESS_ESTIMATES } from "../equine-equipment/EQUINE_HARNESS_ESTIMATES";

/**
 * The equid tack the hindquarters carry: the harness's crupper, breeching and
 * hip straps and the pack saddle's breeching and hip straps, which wrap the
 * rear end and the tail's root. Each breeching runs in as many straps as the
 * harness's arc.
 */
export const EquineQuartered: readonly string[] = [
  "crupper",
  ...Array.from(
    { length: EQUINE_HARNESS_ESTIMATES.arc },
    (_: unknown, k: number): string => `breeching-${k + 1}`,
  ),
  "breeching-left",
  "breeching-right",
  "hip-left",
  "hip-right",
  "hip-left-drop",
  "hip-right-drop",
];
