import type { IAutoMovieHumanOralAnatomy } from "@automovie/interface";

/**
 * Forward place of the vestibule's front wall at a lateral place, where the
 * mouth's band meets the sac: `vestibule.x - sweep (|z| / width)^2`, curving
 * back toward the corners as the arch does, flat beyond the vestibule's
 * width.
 */
export function humanMouthVestibuleWall(
  mouth: IAutoMovieHumanOralAnatomy,
  z: number,
): number {
  const { x, sweep, width } = mouth.vestibule;
  const q: number = Math.min(1, Math.abs(z) / width);
  return x - sweep * q * q;
}
