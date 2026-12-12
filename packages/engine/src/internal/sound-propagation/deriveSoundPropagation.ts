import type { IAutoMovieDeriveSoundPropagation, IAutoMovieProductionSoundEvent } from "@automovie/interface";

import { prepareSoundPropagation } from "./prepareSoundPropagation";

/** Read propagation for callers that supply an admitted emission and profile. */
export function deriveSoundPropagation(
  props: IAutoMovieDeriveSoundPropagation.IProps,
): NonNullable<IAutoMovieProductionSoundEvent["propagation"]> {
  const result: ReturnType<typeof prepareSoundPropagation> = prepareSoundPropagation(props);
  if (result.success) return result.value;
  throw new Error(result.errors[0]!.reason);
}
