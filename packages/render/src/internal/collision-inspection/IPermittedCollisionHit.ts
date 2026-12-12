import type { IAutoMovieVector3 } from "@automovie/interface";

/** Displayed contact measured within a named allowance. */
export interface IPermittedCollisionHit {
  readonly success: true;
  readonly type: "permitted";
  readonly point: IAutoMovieVector3 | null;
  readonly separation: number;
  readonly allowance: number;
}
