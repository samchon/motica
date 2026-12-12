import type { IAutoMovieTransform } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { IQuadrupedFootingGeometry } from "./IQuadrupedFootingGeometry";

/** Read only the displayed solids and their live world placement. */
export type QuadrupedFootingVerify = (
  animal: IQuadrupedFootingGeometry,
  placement: IAutoMovieTransform,
) => AutoMovieArchetype.IAdmission<null>;
