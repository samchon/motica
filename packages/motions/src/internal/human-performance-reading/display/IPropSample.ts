import type { IAutoMovieArchetypeError, IAutoMovieRigidTransform } from "@automovie/interface";

import type { ISiteSample } from "./ISiteSample";

/** The selected frame and requested material sites sampled for one prop. */
export interface IPropSample {
  readonly frame?: IAutoMovieRigidTransform;
  readonly state?: readonly number[];
  readonly sites: readonly ISiteSample[];
  readonly hasContactFrame: boolean;
  readonly diagnostics?: readonly IAutoMovieArchetypeError[];
}
