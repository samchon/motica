import type { IInitialHumanPropCustody } from "../human-contact-windows/IInitialHumanPropCustody";
import type { IHumanPlacementSession } from "./IHumanPlacementSession";

/** Internal build controls for provisional entity/force reconciliation passes. */
export interface IHumanPerformanceBuildOptions {
  /** Initial prop admission shared by all passes over the same authored input. */
  readonly initialProps?: IInitialHumanPropCustody;

  /** Defer final settlement, hit solving, soft props and group contacts until `finalize()`. */
  readonly provisional?: boolean;

  /** Scoped placement recording or reuse session active only while `resolving` is true. */
  readonly placement?: IHumanPlacementSession;
}
