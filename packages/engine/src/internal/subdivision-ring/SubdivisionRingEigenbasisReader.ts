import type { IAutoMovieSubdivisionRingEigenbasis } from "@automovie/interface";

import type { SubdivisionRingPoints } from "./SubdivisionRingPoints";

export type SubdivisionRingEigenbasisReader = (
  ring: SubdivisionRingPoints,
) => IAutoMovieSubdivisionRingEigenbasis.IResult;
