import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanPreparedContact,
} from "@automovie/interface";

import type { IHumanShuffle } from "./IHumanShuffle";
import type { IHumanShuffleSpan } from "./IHumanShuffleSpan";

/**
 * A foot's plants through its steps: between its swings, and through a pivot,
 * none before an airborne entry foot lands.
 */
export function plantHumanShuffleFoot(
  shuffle: IHumanShuffle,
  side: AutoMovieHumanSide,
  windows: readonly IHumanShuffleSpan[],
  duration: number = shuffle.end,
): IAutoMovieMotionHumanPreparedContact[] {
  // Each plant starts where a swing ends and ends where the next one starts.
  const starts: readonly IHumanShuffleSpan[] = [
    ...(side === shuffle.pivot ? [] : windows),
    { start: shuffle.end, end: shuffle.end },
  ];
  return starts
    .map(
      (
        { start }: IHumanShuffleSpan,
        k: number,
      ): IAutoMovieMotionHumanPreparedContact => ({
        part: side === "left" ? "leftFoot" : "rightFoot",
        kind: "plant",
        start: (k === 0 ? 0 : starts[k - 1]!.end) / duration,
        end: start / duration,
        support: { kind: "ground" },
      }),
    )
    .filter(
      (contact: IAutoMovieMotionHumanPreparedContact, k: number): boolean =>
        contact.end > contact.start && !(k === 0 && side === shuffle.airborne),
    );
}
