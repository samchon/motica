import type {
  AutoMovieVector3Tuple,
  AutoMovieViseme,
  IAutoMovieHumanTonguePose,
} from "@automovie/interface";

import type { IHumanVisemeTongueContact } from "./IHumanVisemeTongueContact";

/** The tongue's pose under one viseme and the contact it closes. */
export interface IHumanVisemeTongue {
  /** The viseme. */
  viseme: AutoMovieViseme;

  /** The tongue's pose fields. */
  pose: IAutoMovieHumanTonguePose;

  /** The contact the pose closes. */
  contact: IHumanVisemeTongueContact;

  /** The place the contact aims at, metres, with the viseme's jaw. */
  target: AutoMovieVector3Tuple;

  /** Where the tongue's point reaches under the pose, metres. */
  reached: AutoMovieVector3Tuple;
}
