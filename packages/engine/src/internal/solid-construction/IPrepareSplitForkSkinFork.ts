import type { IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

import type { IPrepareSplitForkSkinReading } from "./IPrepareSplitForkSkinReading";
import type { PrepareSplitForkSkinJet } from "./PrepareSplitForkSkinJet";
import type { PrepareSplitForkSkinPair } from "./PrepareSplitForkSkinPair";
import type { PrepareSplitForkSkinVec } from "./PrepareSplitForkSkinVec";

export interface IPrepareSplitForkSkinDistance {
  value: number;
  first: number;
  second: number;
}

export interface IPrepareSplitForkSkinFork {
  origin: PrepareSplitForkSkinVec;
  normal: PrepareSplitForkSkinVec;
  plane: (value: PrepareSplitForkSkinVec) => PrepareSplitForkSkinPair;
  read(value: PrepareSplitForkSkinJet, exactPhase?: number): IAutoMovieResult<IPrepareSplitForkSkinReading, IAutoMovieGeometryError, null>;
  seamDistance(station: number): IAutoMovieResult<IPrepareSplitForkSkinDistance, IAutoMovieGeometryError, null>;
}
