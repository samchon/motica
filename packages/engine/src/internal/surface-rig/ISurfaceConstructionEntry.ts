import type { IAutoMovieSurfaceConstruction } from "@automovie/interface";

import type { SurfaceConstructionWriter } from "./SurfaceConstructionWriter";

/** One observation's metadata and generating writers. */
export interface ISurfaceConstructionEntry {
  kind: IAutoMovieSurfaceConstruction["kind"];
  name: string;
  closed: boolean;
  writers: SurfaceConstructionWriter[];
}
