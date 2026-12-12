import type {
  IAutoMovieRenderedProductionSound,
  IAutoMovieRenderProductionSound,
} from "@automovie/interface";
import assert from "node:assert/strict";

import { AutoMovieEngineSound } from "../../../../sound/AutoMovieEngineSound";

/** Require a complete mix for measurements made by sound fixtures. */
export function requireProductionSoundMix(
  props: IAutoMovieRenderProductionSound.IProps,
): IAutoMovieRenderedProductionSound {
  const result = AutoMovieEngineSound.renderProductionSound(props);
  assert.ok(result.success, result.success ? undefined : result.errors.map(({ reason }) => reason).join("\n"));
  return result.value;
}
