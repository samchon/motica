import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeCareItem } from "../../props/AutoMovieArchetypeCareItem";
import { createTissueArchetype } from "../handheld-accessories/createTissueArchetype";
import { createCombArchetype } from "../handheld-accessories/createCombArchetype";
import { createToothbrushArchetype } from "../handheld-accessories/createToothbrushArchetype";
import { createSqueezeTubeArchetype } from "../handheld-accessories/createSqueezeTubeArchetype";
import { createShavingRazorArchetype } from "../handheld-accessories/createShavingRazorArchetype";
import { createLipstickArchetype } from "../handheld-accessories/createLipstickArchetype";
import { refuseArchetypeVariant } from "./refuseArchetypeVariant";

/** Build the personal-care prop selected by a saved recipe. */
export function createCareItemArchetype(
  params: AutoMovieArchetypeCareItem.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeCareItem.Affordance,
  AutoMovieArchetypeCareItem.Dimension
> {
  const kind: AutoMovieArchetypeCareItem.Kind = params.kind;
  if (!Object.hasOwn(PRODUCERS, kind))
    return refuseArchetypeVariant("careItem", "kind", kind, PRODUCERS);
  return PRODUCERS[kind](params, seed);
}

const PRODUCERS: Readonly<Record<
  AutoMovieArchetypeCareItem.Kind,
  (
    params: AutoMovieArchetypeCareItem.IParams,
    seed?: number,
  ) => AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeCareItem.Affordance,
    AutoMovieArchetypeCareItem.Dimension
  >
>> = {
  tissue: ({ model: _model, ...params }, seed) =>
    createTissueArchetype(params, seed),
  comb: ({ model: _model, ...params }, seed) =>
    createCombArchetype(params, seed),
  toothbrush: ({ model: _model, ...params }, seed) =>
    createToothbrushArchetype(params, seed),
  tube: createSqueezeTubeArchetype,
  razor: createShavingRazorArchetype,
  lipstick: ({ model: _model, ...params }, seed) =>
    createLipstickArchetype(params, seed),
};
