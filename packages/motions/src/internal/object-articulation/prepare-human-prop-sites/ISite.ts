import type {
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { prepareHumanPropSite } from "../prepareHumanPropSite";

/** A site read either as a fixed local transform or through its own reader. */
export type ISite =
  | {
      /** Absent for a fixed site. */
      read?: undefined;

      /** The site's position in the prop's frame. */
      translation: IAutoMovieVector3;

      /** The site's rotation in the prop's frame. */
      turn: IAutoMovieQuaternion;
    }
  | {
      /** The site's own world frame reader. */
      id: string;
      read: ReturnType<typeof prepareHumanPropSite>;

      translation?: undefined;

      turn?: undefined;
    };
