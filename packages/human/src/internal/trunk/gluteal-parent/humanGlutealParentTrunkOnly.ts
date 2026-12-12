import type {
  IAutoMovieHumanGlutealParent,
  IAutoMovieGeometryError,
  IAutoMovieViewPart,
  IAutoMovieResult,
} from "@automovie/interface";

import type { HumanGlutealParentField } from "./HumanGlutealParentField";
import { humanGlutealParentPrepare } from "./humanGlutealParentPrepare";
import { humanGlutealParentTrunkChord } from "./humanGlutealParentTrunkChord";

/** Read one actual trunk without inventing an unrelated leg parent. */
export function humanGlutealParentTrunkOnly(
  part: IAutoMovieViewPart,
): IAutoMovieResult<IAutoMovieHumanGlutealParent.IParent, IAutoMovieGeometryError, null> {
  const prepared: IAutoMovieResult<
    HumanGlutealParentField,
    IAutoMovieGeometryError,
    null
  > = humanGlutealParentPrepare(
    part,
  );
  if (!prepared.success) return prepared;
  const field: HumanGlutealParentField = prepared.value;
  return {
    success: true,
    value: {
      parts: [part],
      sources: [field],
      chord(
        y: number,
        z: number,
      ): IAutoMovieResult<IAutoMovieHumanGlutealParent.IChord[], IAutoMovieGeometryError, null> {
        return humanGlutealParentTrunkChord(field, y, z);
      },
    },
  };
}
