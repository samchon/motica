import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeRadio } from "../../props/AutoMovieArchetypeRadio";
import { fullFaceHandheldDevice } from "./fullFaceHandheldDevice";
import type { AutoMovieArchetypeDevice } from "../../props/AutoMovieArchetypeDevice";

/** Build a radio slab resting on its bottom edge, facing model `+Z`. */
export function createRadioArchetype(
  params: Omit<AutoMovieArchetypeRadio.IParams, "model"> & Pick<AutoMovieArchetypeDevice.IParams, "model"> = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeRadio.Affordance,
  AutoMovieArchetypeRadio.Dimension
> {
  return fullFaceHandheldDevice(
    "walkieTalkie",
    "walkie-talkie",
    params,
    seed,
    "speaker",
  );
}
