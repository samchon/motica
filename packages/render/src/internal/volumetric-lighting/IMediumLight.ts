import * as THREE from "three";

import type { IMediumLightShadow } from "./IMediumLightShadow";

/**
 * One light as the medium's march reads it, in world metres.
 */
export interface IMediumLight {
  /**
   * The light's kind.
   */
  kind: "directional" | "point" | "spot" | "area";

  /**
   * Linear colour times intensity, per channel.
   */
  color: THREE.Vector3;

  /**
   * World position; a panel's centre.
   */
  position: THREE.Vector3;

  /**
   * Unit direction of travel of a directional or spot light, a panel's front.
   */
  direction: THREE.Vector3;

  /**
   * Point or spot cutoff distance in metres; zero is unbounded.
   */
  range: number;

  /**
   * Cosine of a spot light's cone half-angle; −1 for other kinds.
   */
  cone: number;

  /**
   * A panel's half extent along its width, world metres.
   */
  across: THREE.Vector3;

  /**
   * A panel's half extent along its height, world metres.
   */
  up: THREE.Vector3;

  /**
   * The shadow the march tests, or null.
   */
  shadow: IMediumLightShadow | null;
}
