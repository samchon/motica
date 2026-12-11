import type { IAutoMovieRigidTransform } from "@automovie/interface";

/** Both binding sites or both edges in the order requested on one board. */
export interface IHumanBoardSites {
  first: IAutoMovieRigidTransform;
  second: IAutoMovieRigidTransform;
}
