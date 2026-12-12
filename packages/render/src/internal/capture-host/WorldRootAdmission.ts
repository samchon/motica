import type { IAutoMovieRetainedWorldRootComparison } from "@automovie/interface";

import type { IWorldRootAdmitted } from "./IWorldRootAdmitted";

export type WorldRootAdmission =
  | IWorldRootAdmitted
  | (IAutoMovieRetainedWorldRootComparison.IRefusal & { readonly success: false });
