import type { IAutoMovieFlexedCeiling } from "@automovie/interface";

/*
 * A hip's abduction ceiling flexed: 45 degrees with the hip straight (the
 * `abduction` interval's own) rising to 60 with the hip flexed 90, the upper
 * AAOS 1965 norm for abduction with the hip and knee flexed 90 (45-60), as
 * Cejudo, Sainz de Baranda, Santonja and Ayala tabulate it (2016, SporTK
 * 5(1):35-46, Table 1); flexion slackens the ligaments that stop a straight
 * hip's abduction (Kapandji, as they cite).
 */
export const HIP_FLEXED_ABDUCTION: IAutoMovieFlexedCeiling = {
  flexion: 90,
  max: 60,
};
