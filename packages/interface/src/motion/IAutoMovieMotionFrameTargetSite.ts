/**
 * A site on an entity: a prop's affordance, a contact site, or a performer's
 * body region (a touch site such as `face`, `chest` or `palmRight`).
 */
export interface IAutoMovieMotionFrameTargetSite {
  /** The variant. */
  type: "site";

  /** The entity's subject; the acting performer when absent. */
  entity?: string;

  /** The affordance id, contact id or touch site id. */
  site: string;
}
