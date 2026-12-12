/** Both boundaries of an eyelid port before weighting the surrounding face. */
export interface IHumanLidBoundaries {
  /** The two posterior paths per eye, keyed by the sign of its lateral axis. */
  margins: Map<number, [number[], number[]]>;

  /** Full influence on strip triangles, including their host-owned corners. */
  influence: Map<number, number>;
}
