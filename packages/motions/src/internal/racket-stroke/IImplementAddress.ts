import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanRacket,
  IAutoMovieMotionManner,
} from "@automovie/interface";

/** Inputs shared by the racket, golf and batting addresses. */
export interface IImplementAddress {
  family: "racket" | "baseball";
  address: IAutoMovieMotionHumanRacket.IAddress | undefined;
  prop: string | undefined;
  hand: AutoMovieHumanSide | undefined;
  hold: number | undefined;
  manner: IAutoMovieMotionManner | undefined;
}
