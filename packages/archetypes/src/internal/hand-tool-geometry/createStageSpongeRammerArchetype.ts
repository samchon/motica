import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeStageSpongeRammer } from "../../props/AutoMovieArchetypeStageSpongeRammer";
import type { ILongImplementDrawParams } from "./ILongImplementDrawParams";

import { buildSpongeRammerFieldImplement } from "./buildSpongeRammerFieldImplement";
import { prepareLongImplementDraw } from "./prepareLongImplementDraw";

/** Inert sponge-and-rammer prop with visible end markers and a shaft hold. */
export function createStageSpongeRammerArchetype(
  params: Pick<
    ILongImplementDrawParams,
    "id" | "length" | "shaftDiameter" | "mass"
  > = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeStageSpongeRammer.Affordance,
  AutoMovieArchetypeStageSpongeRammer.Dimension
> {
  const admitted = prepareLongImplementDraw<"spongeRammer", AutoMovieArchetypeStageSpongeRammer.Affordance>(
    "spongeRammer",
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  buildSpongeRammerFieldImplement(
    builder,
    d.length,
    d.shaftDiameter / 2,
    d.mass,
  );
  return { success: true, value: builder.build(d.mass) };
}
