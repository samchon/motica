/** Filtered bone list and frame-rate divisor for a selected detail level. */
export interface IFilteredPolygonTrackBones<Bone extends string> {
  /** Retained bone names for the selected detail level. */
  readonly bones: readonly Bone[];

  /**
   * Integer frame-rate divisor (`1` for full/body, `>= 2` for distant).
   *
   * @minimum 1
   * @multipleOf 1
   */
  readonly rateDivisor: number;
}
