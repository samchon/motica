import type { IAutoMovieArchetypeError, IAutoMovieResult } from "@automovie/interface";

import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import type { IPreparedFurnishRoomLayout } from "./IPreparedFurnishRoomLayout";

/** Address each precomputed room finding at its placed module's id. */
export function refuseFurnishRoomLayout(
  id: string,
  refusals: IPreparedFurnishRoomLayout["refusals"],
  kit?: IAutoMovieArchetypeError,
): IAutoMovieResult.IFailure<null, IAutoMovieArchetypeError> {
  const errors: IAutoMovieArchetypeError[] = kit === undefined ? [] : [kit];
  for (const refusal of refusals)
    errors.push(createArchetypeError({
      ...refusal,
      archetype: id,
      reason: refusal.axis === "room" ? `${id} ${refusal.reason}` : refusal.reason,
    }));
  return refusedArchetypeConstruction(errors);
}
