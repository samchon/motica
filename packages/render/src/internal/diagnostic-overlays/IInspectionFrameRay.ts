import * as THREE from "three";

/**
 * One frame point's ray between the clip planes.
 */
export interface IInspectionFrameRay {
  /**
   * World point on the near plane, metres.
   */
  origin: [number, number, number];

  /**
   * Unit world direction toward the far plane.
   */
  direction: [number, number, number];

  /**
   * Metres from the near point to the far point.
   */
  travel: number;

  /**
   * A world point's depth along the camera's view axis, metres.
   */
  depth: (point: THREE.Vector3) => number;

  /**
   * Depth gained per metre of travel: the cosine between the ray and the
   * view axis, positive.
   *
   * @exclusiveMinimum 0
   */
  along: number;

  /**
   * Depth of the near point, metres.
   */
  originDepth: number;
}
