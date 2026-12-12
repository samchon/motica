import type { IAutoMovieMotionError } from "@automovie/interface";

/**
 * A refusal read in the mirror image, told in the author's world: every side
 * it names, an arm's, a bone's or a region's, is the mirror image's, so each
 * is the other side of the author's body.
 * Parameter refusal: The refusal the mirrored problem's solve gave.
 * Returns: The same refusal with every side its reason and its fix name taken
 * to the other.
 */
export function mirrorHumanArmRefusal(
  refusal: IAutoMovieMotionError,
): IAutoMovieMotionError {
  function swap(text: string): string {
    return text.replace(
      /(left)|(right)|(Left)|Right/g,
      (
        _side: string,
        left: string | undefined,
        right: string | undefined,
        title: string | undefined,
      ): string =>
        left !== undefined
          ? "right"
          : right !== undefined
            ? "left"
            : title !== undefined
              ? "Right"
              : "Left",
    );
  }
  return {
    ...refusal,
    expected: swap(refusal.expected),
    reason: swap(refusal.reason),
    fix: swap(refusal.fix),
  };
}
