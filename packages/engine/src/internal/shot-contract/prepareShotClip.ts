import type {
  IAutoMovieAuthoringDiagnostic,
  IAutoMovieResult,
} from "@automovie/interface";

import { ClipPlaybackInputError } from "../keyframes/clip-playback/ClipPlaybackInputError";
import { shotContractDiagnostic } from "./shotContractDiagnostic";

/** Surface the clip sampler's known authored refusal at the shot boundary. */
export function prepareShotClip<Value>(
  read: () => Value,
  source: Pick<Parameters<typeof shotContractDiagnostic>[0], "expected" | "fix" | "location">,
): IAutoMovieResult<Value, IAutoMovieAuthoringDiagnostic, null> {
  try {
    return { success: true, value: read() };
  } catch (error) {
    if (!(error instanceof ClipPlaybackInputError)) throw error;
    return {
      success: false,
      value: null,
      errors: [shotContractDiagnostic({
        ...source,
        kind: error.kind,
        path: error.path,
        value: error.value,
        reason: error.message,
      })],
    };
  }
}
