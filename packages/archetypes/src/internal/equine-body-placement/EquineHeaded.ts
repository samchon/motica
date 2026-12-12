import { EquineNodding } from "./EquineNodding";

/**
 * The equid nodding vocabulary the head itself carries: all of it but the
 * neck, which is a bone of its own. The bridle and the nostrils turn with the
 * head where it turns on the neck.
 */
export const EquineHeaded: readonly string[] = EquineNodding.filter(
  (id: string): boolean => id !== "neck",
);
