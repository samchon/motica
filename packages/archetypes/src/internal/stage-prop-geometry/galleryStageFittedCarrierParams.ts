import type { AutoMovieArchetypeStageFittedCarrier } from "../../props/AutoMovieArchetypeStageFittedCarrier";
import { createStageTwoHandedSwordPropArchetype } from "./createStageTwoHandedSwordPropArchetype";
import { requireStockArchetype } from "../seeded-parameters/requireStockArchetype";

/** A gallery reference with one independent canonical padded display. */
export function galleryStageFittedCarrierParams(): Readonly<AutoMovieArchetypeStageFittedCarrier.IParams> {
  return {
    display: requireStockArchetype(createStageTwoHandedSwordPropArchetype({
      id: "fitted-carrier-reference-display",
    })),
  };
}
