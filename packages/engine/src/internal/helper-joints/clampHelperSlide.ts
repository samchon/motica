import type {
  IAutoMovieHelperSlide,
  IAutoMovieVector3,
} from "@automovie/interface";

/**
 * Clamp a helper's slide to its range, axis by axis.
 *
 * @param translation The slide in the parent's frame, metres; absent or
 *   `null` stays as it is.
 * @param slide The helper's slide range; `null`, the helper does not slide.
 * @returns `translation` itself when it lies in range, else the clamped slide,
 *   or `null` when the helper cannot slide.
 */
export function clampHelperSlide(
  translation: IAutoMovieVector3 | null | undefined,
  slide: IAutoMovieHelperSlide | null,
): IAutoMovieVector3 | null | undefined {
  if (translation === undefined || translation === null) return translation;
  if (slide === null)
    return translation.x === 0 && translation.y === 0 && translation.z === 0
      ? translation
      : null;
  const x: number = Math.min(slide.max.x, Math.max(slide.min.x, translation.x));
  const y: number = Math.min(slide.max.y, Math.max(slide.min.y, translation.y));
  const z: number = Math.min(slide.max.z, Math.max(slide.min.z, translation.z));
  return x === translation.x && y === translation.y && z === translation.z
    ? translation
    : { x, y, z };
}
