import type { IAutoMovieVector3 } from "@automovie/interface";

import type { IHumanGroupEndpoint } from "./IHumanGroupEndpoint";
import type { IHumanGroupShape } from "./IHumanGroupShape";
import type { IHumanGroupShapeRange } from "./IHumanGroupShapeRange";
import type { IHumanGroupSite } from "./IHumanGroupSite";

/** A group member's displayed colliders and sites at one second. */
export interface IHumanGroupPose {
  /** The displayed root in world metres. */
  root: IAutoMovieVector3;

  /** Placed collider shapes in collider order. */
  shapes: readonly IHumanGroupShape[];

  /** Read an endpoint's displayed site. */
  site: (endpoint: IHumanGroupEndpoint) => IHumanGroupSite;

  /** Group the shapes into bounded runs. */
  ranges: () => readonly IHumanGroupShapeRange[];
}
