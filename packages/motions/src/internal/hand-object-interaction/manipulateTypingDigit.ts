import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanManipulate,
} from "@automovie/interface";

/** Assign a letter or the space bar using the standard home-row fingering. */
export function manipulateTypingDigit(
  letter: string,
): readonly [AutoMovieHumanSide, IAutoMovieMotionHumanManipulate.Finger] | undefined {
  switch (letter) {
    case "q":
    case "a":
    case "z":
      return ["left", "little"];
    case "w":
    case "s":
    case "x":
      return ["left", "ring"];
    case "e":
    case "d":
    case "c":
      return ["left", "middle"];
    case "r":
    case "f":
    case "v":
    case "t":
    case "g":
    case "b":
      return ["left", "index"];
    case "y":
    case "h":
    case "n":
    case "u":
    case "j":
    case "m":
      return ["right", "index"];
    case "i":
    case "k":
      return ["right", "middle"];
    case "o":
    case "l":
      return ["right", "ring"];
    case "p":
      return ["right", "little"];
    case " ":
      return ["right", "thumb"];
    default:
      return undefined;
  }
}
