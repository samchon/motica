import type { IAutoMovieVector3 } from "@automovie/interface";

import type { IStrikeProfile } from "./IStrikeProfile";

export interface IStrikePosition {
  windup: number;
  time: number;
  through: number;
  direction: IAutoMovieVector3;
  profile: IStrikeProfile;
  chamber?: (time: number) => IAutoMovieVector3;
}
