import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeShavingRazor } from "../../props/AutoMovieArchetypeShavingRazor";
import { GROOMING_PROP_DRAW_CARTRIDGE } from "./GROOMING_PROP_DRAW_CARTRIDGE";
import { addHeadGroomingPropDraw } from "./addHeadGroomingPropDraw";
import { prepareGroomingPropDraw } from "./prepareGroomingPropDraw";
import type { AutoMovieArchetypeCareItem } from "../../props/AutoMovieArchetypeCareItem";

/** Build a razor with the handle at Z zero and cartridge toward `+Z`. */
export function createShavingRazorArchetype(
  params: Omit<AutoMovieArchetypeShavingRazor.IParams, "model"> & Pick<AutoMovieArchetypeCareItem.IParams, "model"> = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeShavingRazor.Affordance,
  AutoMovieArchetypeShavingRazor.Dimension
> {
  const admitted = prepareGroomingPropDraw<AutoMovieArchetypeShavingRazor.Affordance>(
    "razor",
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const length: number = d.length!;
  const width: number = d.width!;

  addHeadGroomingPropDraw(
    builder,
    {
      length,
      width,
      head: GROOMING_PROP_DRAW_CARTRIDGE.depth,
      across: GROOMING_PROP_DRAW_CARTRIDGE.width,
    },
    { handle: "#2c2f33", head: "#b9bcc0" },
  );
  return { success: true, value: builder.build(d.mass!) };
}
