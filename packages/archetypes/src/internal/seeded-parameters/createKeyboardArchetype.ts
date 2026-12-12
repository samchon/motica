import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeKeyboard } from "../../props/AutoMovieArchetypeKeyboard";
import { createDesktopKeyboardArchetype } from "../handheld-electronics/createDesktopKeyboardArchetype";
import { createLaptop } from "../handheld-electronics/createLaptop";
import { refuseArchetypeVariant } from "./refuseArchetypeVariant";

/** Reads a saved desktop keyboard or laptop recipe. */
export function createKeyboardArchetype(
  params: AutoMovieArchetypeKeyboard.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeKeyboard.Affordance,
  AutoMovieArchetypeKeyboard.Dimension
> {
  const kind: AutoMovieArchetypeKeyboard.Kind = params.kind;
  if (!Object.hasOwn(PRODUCERS, kind))
    return refuseArchetypeVariant("keyboard", "kind", kind, PRODUCERS);
  return PRODUCERS[kind](params, seed);
}

const PRODUCERS: Readonly<Record<
  AutoMovieArchetypeKeyboard.Kind,
  (
    params: AutoMovieArchetypeKeyboard.IParams,
    seed?: number,
  ) => AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeKeyboard.Affordance,
    AutoMovieArchetypeKeyboard.Dimension
  >
>> = {
  keyboard: createDesktopKeyboardArchetype,
  laptop: createLaptop,
};
