import type { IDogSkeletonSites } from "./IDogSkeletonSites";

/**
 * The joint sites tape landmarks cannot give, read from DeepMind's dm_control
 * dog (Apache-2.0, `dm_control/suite/dog.xml` and its world-placed skin
 * `dog_assets/SKINbody.stl`, commit f71c077d23): its skeleton's joint centres
 * from the body tree's offsets and its surface landmarks from the skin, each
 * over its withers height (0.5726 m, the skin above the scapula's dorsal
 * border). The tail base is the skin above the first caudal vertebra, the
 * back the mean dorsal line from the loin to the withers, the point of buttock
 * the rump's caudal-most skin beside the tail within 5 cm of the hip's height,
 * the stop the eyes' level, the head's radius the mean of each section's half
 * width and half height from the stop to the nose. One anatomically built dog,
 * not a breed survey: the cohort supplies external sizes
 * (`DOG_BODY_MEASURES`), and these fractions locate its control joints.
 */
export const DOG_SKELETON_SITES: Readonly<IDogSkeletonSites> = {
  hipDrop: 0.1304,
  hipBehind: 0.046,
  buttockBehind: 0.1259,
  shoulderAhead: 0.131,
  shoulderDrop: 0.2574,
  neckRoot: 0.0809,
  pollRise: 0.258,
  pollAhead: 0.1453,
  stopAhead: 0.1493,
  noseDrop: 0.0456,
  headRadius: 0.0789,
};
