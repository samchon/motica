import type { IAutoMovieBuiltRoute } from "@automovie/interface";

import type { IPlacedNode } from "./IPlacedNode";

/**
 * Where an end stands, or why it cannot.
 */
export type IPlacedEnd = IPlacedNode | IAutoMovieBuiltRoute.IEndpointError;
