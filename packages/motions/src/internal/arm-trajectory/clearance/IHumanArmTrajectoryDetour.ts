/**
 * A change of a transport's path laid as a bump.
 */
export interface IHumanArmTrajectoryDetour {
  /**
   * The ratio of the transport's path the change is whole at, in (0, 1).
   *
   * @exclusiveMinimum 0
   * @exclusiveMaximum 1
   */
  ratio: number;

  /**
   * Each arm's change of coordinates there, the model's units; zeros for an
   * arm left as it is.
   */
  delta: number[][];

  /**
   * How far past what the admission allows the pair or the sweep the detour
   * answers lay before it, millimetres.
   */
  depth: number;
}
