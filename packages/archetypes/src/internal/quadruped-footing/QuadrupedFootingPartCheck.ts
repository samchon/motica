import type { IAutoMovieArchetypeError, IAutoMovieTransform } from "@automovie/interface";

import type { IQuadrupedFootingGeometry } from "./IQuadrupedFootingGeometry";

/** Read one displayed part against the terrain and carry any contact finding. */
export type QuadrupedFootingPartCheck = (
  animal: IQuadrupedFootingGeometry,
  placement: IAutoMovieTransform,
) => IAutoMovieArchetypeError | undefined;
