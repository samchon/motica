import type { IAutoMovieMotionFixture } from "@automovie/interface";

/** A conveyor rail by its name and the reader of its place. */
export interface IRailReader {
  name: string;
  read: IAutoMovieMotionFixture.IConveyorBand["tread"];
}
