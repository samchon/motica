import type { IAutoMovieHumanLegIdentity } from "@automovie/interface";

import type { IAutoMovieHumanBodyAnatomySchema } from "./IAutoMovieHumanBodyAnatomySchema";

/**
 * Measurements and joint mobility for one leg, for typia validation. Lengths,
 * girths and ankle and arch heights use millimetres. Mobility is measured in
 * degrees.
 */
export type IAutoMovieHumanLegIdentitySchema = IAutoMovieHumanLegIdentity &
  Required<
    Pick<
      IAutoMovieHumanBodyAnatomySchema,
      "lowerThighCircumference" | "calfCircumference" | "ankleCircumference"
    >
  > & {
    /**
     * Thigh length: trochanterion height minus tibiale height, the top of the greater trochanter to the upper edge of the medial tibial condyle, millimetres.
     *
     * @minimum 60
     * @maximum 800
     */
    thighLength: number;

    /**
     * Shank length: tibiale height minus lateral malleolus height, millimetres.
     *
     * @minimum 60
     * @maximum 700
     */
    shankLength: number;

    /**
     * Lateral malleolus height: the lateral malleolus landmark, the most laterally prominent point of the fibula's lower end, above the standing surface, millimetres (ANSUR II; women 62.7, SD 5.1, men 72.9, SD 5.7).
     *
     * @minimum 15
     * @maximum 150
     */
    ankleHeight: number;

    /**
     * Foot length: the back of the heel to the tip of the longest toe, millimetres (ISO 8559-1 5.5.5; ANSUR II women 246.3, SD 12.4, men 271.2, SD 13.1).
     *
     * @minimum 50
     * @maximum 400
     */
    footLength: number;

    /**
     * Foot breadth: the maximum breadth across the metatarsal heads, millimetres (ISO 8559-1 5.5.6; ANSUR II women 92.7, SD 4.8, men 101.9, SD 5.2).
     *
     * @minimum 20
     * @maximum 180
     */
    footBreadth: number;

    /**
     * Navicular height: the navicular tuberosity, the bony prominence in front of and below the medial malleolus, above the standing surface with full weight on the foot, millimetres. Reported navicular heights are about 0.20 of foot length in Dutch adults and 0.17 in Malawian adults (Stolwijk et al. 2013, PLoS ONE 8(2):e57209), and lower in young children, 15.8 mm at 2 years and 27.0 mm at 6 (Chang et al. 2012, Biomed Eng Online 11:76).
     *
     * @minimum 5
     * @maximum 100
     */
    navicularHeight: number;

    /**
     * Thigh circumference at the gluteal furrow, perpendicular to the thigh axis, millimetres.
     *
     * @minimum 120
     * @maximum 1300
     */
    thighCircumference: number;

    /**
     * Hip flexion, the thigh raised forward, degrees. Goniometric, as in the CDC normal joint range of motion study (Soucie et al. 2011, Haemophilia 17(3)): means of 127 to 141 degrees by age and sex.
     *
     * @minimum 0
     * @maximum 180
     */
    hipFlexion: number;

    /**
     * Hip extension, the thigh carried backward, degrees; 13.5 to 28.3 in the same study.
     *
     * @minimum 0
     * @maximum 90
     */
    hipExtension: number;

    /**
     * Knee flexion from full extension, degrees, before the thigh and calf meet.
     *
     * @minimum 0
     * @maximum 180
     */
    kneeFlexion: number;

    /**
     * Knee extension beyond straight, degrees; negative when the knee does not straighten fully.
     *
     * @minimum -30
     * @maximum 30
     */
    kneeHyperextension: number;

    /**
     * Ankle dorsiflexion, the foot raised, degrees.
     *
     * @minimum 0
     * @maximum 60
     */
    ankleDorsiflexion: number;

    /**
     * Ankle plantar flexion, the foot pointed, degrees.
     *
     * @minimum 0
     * @maximum 100
     */
    anklePlantarFlexion: number;
  };
