import type { IAutoMovieFlexedCeiling } from "@automovie/interface";

/*
 * A hip's external-rotation ceiling flexed: 45 degrees with the hip straight
 * (the `twist` interval's own) rising to 58.9 with the hip flexed 90, the mean
 * goniometric external rotation of the flexed hip against 48.3 extended, its
 * internal rotation unchanged (41.3 against 41.7), in Ore, Nasic and Riad 2020
 * (Heliyon 6(8):e04713, Table 2). It admits the figure-four sit, measured at
 * 83.3 degrees of flexion and 55.2 of external rotation (Ganokroj et al. 2021,
 * BMC Musculoskeletal Disorders 22:618, Table 3).
 */
export const HIP_FLEXED_EXTERNAL_ROTATION: IAutoMovieFlexedCeiling = {
  flexion: 90,
  max: 58.9,
};
