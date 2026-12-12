import type { Object3D } from "three";

/** Exact displayed parts participating in an authored support or grip. */
export interface IAutoMovieRenderContactParts {
  /** Part owning the support socket or grip. */
  readonly first: Object3D;
  /** Part supporting the socket or held by the grip. */
  readonly second: Object3D;
  /** Contact joints when the first part is a displayed skin. */
  readonly firstJoints?: readonly string[];
  /** Contact joints when the second part is a displayed skin. */
  readonly secondJoints?: readonly string[];
}
