import type { IAutoMovieMixFilmSound, IAutoMovieResult, IAutoMovieVideoEncodingError } from "@automovie/interface";

import { filmSoundFinding } from "./filmSoundFinding";

/** Read one asset while keeping the host cause and the authored reference. */
export async function readFilmSoundAsset(
  read: IAutoMovieMixFilmSound.IProps["read"],
  asset: string,
  path: string,
): Promise<IAutoMovieResult<Uint8Array, IAutoMovieVideoEncodingError, null>> {
  try {
    return { success: true, value: await read(asset) };
  } catch (cause: unknown) {
    const error: Error = new Error(`Film sound cannot read "${asset}".`, { cause });
    return { success: false, value: null, errors: [filmSoundFinding(path, error,
      "The audio asset referenced by the authored sound list.", error.message,
      "Restore or correct the referenced asset before drawing the film.")] };
  }
}
