/** The longitudinal position, final heading and final joint's turn. */
export interface IPlanarSupportCoordinates<T> {
  readonly z: T;
  readonly heading: T;
  readonly turn: T;
}
