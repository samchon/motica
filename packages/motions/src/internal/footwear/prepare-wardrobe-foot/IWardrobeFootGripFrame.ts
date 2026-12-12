import type {
  AutoMovieGripKind,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

/** Resolved world grip frame, chosen heel handle site, and grip kind. */
export interface IWardrobeFootGripFrame {
  frame: IAutoMovieRigidTransform;
  site: "heelLeft" | "heelRight";
  grip: AutoMovieGripKind;
}
