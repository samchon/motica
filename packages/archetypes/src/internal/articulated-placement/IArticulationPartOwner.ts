/** The indexed contact and driving articulation that carry a model part. */
export interface IArticulationPartOwner {
  readonly place: number;
  readonly drive: number | undefined;
}
