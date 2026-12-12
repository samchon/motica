import type { AutoMovieEngineWind } from "@automovie/engine";

export interface IWorldHinge<Link extends string> {
  link: Link;
  branch: AutoMovieEngineWind.IBranch;
  projection: number;
  path: string;
}
