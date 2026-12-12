import type {
  AutoMovieHumanoidBone,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

/** A playing instrument's rigid attachment to an independent bone. */
export interface IWornInstrumentVoice {
  bone: AutoMovieHumanoidBone;
  offset: IAutoMovieRigidTransform;
}
