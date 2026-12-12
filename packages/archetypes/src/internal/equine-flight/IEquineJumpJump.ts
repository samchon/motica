/** Jump the obstacles on this leg. */
export interface IEquineJumpJump {
  /** Selects this technique: the obstacles jumped. */
  kind: "jump";
  /**
   * Metres the lowest displayed part keeps above each obstacle, at least 0:
   * authored.
   *
   * @minimum 0
   */
  clearance: number;
}
