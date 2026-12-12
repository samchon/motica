import type { IAutoMovieHumanOralAnatomy } from "@automovie/interface";

import type { IHumanMouthLiningField } from "./IHumanMouthLiningField";

/** Rest skin and its opening control in metres, with oral bounds in millimetres. */
export interface IHumanOralTransferInput {
  positions: ArrayLike<number>;
  indices: ArrayLike<number>;
  mouth: IAutoMovieHumanOralAnatomy;
  lining: Uint8Array;
  liningField: IHumanMouthLiningField | null | undefined;
  pivot: readonly number[];
  jawWeights: Float64Array;
  opening: Float64Array;
}
