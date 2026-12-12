/**
 * Where a dog's joints stand from its surface landmarks, each a fraction of the
 * height at the withers.
 */
export interface IDogSkeletonSites {
  /** The hip joint below the dorsal tail base. */
  hipDrop: number;

  /** The hip joint behind the dorsal tail base. */
  hipBehind: number;

  /** The point of buttock behind the hip joint. */
  buttockBehind: number;

  /** The shoulder joint ahead of the withers. */
  shoulderAhead: number;

  /** The shoulder joint below the withers. */
  shoulderDrop: number;

  /** The neck's root, the cervicothoracic joint, below the back. */
  neckRoot: number;

  /** The poll, the atlanto-occipital joint, above the back. */
  pollRise: number;

  /** The poll ahead of the shoulder joint. */
  pollAhead: number;

  /** The stop, between the eyes, ahead of the poll. */
  stopAhead: number;

  /** The nose's tip below the poll. */
  noseDrop: number;

  /** The head's mean section radius from the stop to the nose. */
  headRadius: number;
}
