import type { AutoMovieArchetypeStageBayonet } from "../../weapons/AutoMovieArchetypeStageBayonet";
import { requireStockArchetype } from "../seeded-parameters/requireStockArchetype";
import { createLongGunArchetype } from "../stage-mechanisms/createLongGunArchetype";

/** A gallery reference fitted to the default musket. */
export function galleryStageBayonetParams(): Readonly<AutoMovieArchetypeStageBayonet.IParams> {
  return {
    gun: requireStockArchetype(createLongGunArchetype({
      kind: "musket",
      id: "bayonet-reference-musket",
    })),
  };
}
