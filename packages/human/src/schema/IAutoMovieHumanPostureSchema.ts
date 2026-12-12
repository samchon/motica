import type { IAutoMovieHumanPosture } from "@automovie/interface";

/**
 * Standing sagittal measurements for typia validation. Pelvic tilt, sacral
 * slope, thoracic kyphosis and craniovertebral angle use degrees. Sagittal
 * vertical axis is a signed horizontal distance in millimetres.
 */
export type IAutoMovieHumanPostureSchema = IAutoMovieHumanPosture & {
  /**
   * Pelvic tilt: the angle from the vertical of the line from the axis of the femoral heads to the midpoint of the sacral plate, degrees, positive when the sacral plate lies behind the hips. It rises with age as the pelvis tilts back, about 12 to 15 degrees under 50 and 20 to 25 at 80 (Asai et al. 2017, PLoS ONE 12(6):e0178697).
   *
   * @minimum -30
   * @maximum 60
   */
  pelvicTilt: number;

  /**
   * Sacral slope: the angle of the sacral plate, the top of the first sacral vertebra, from the horizontal, degrees, its front edge lower. The lumbar spine leaves the sacrum perpendicular to the plate, leaning forward by this angle.
   *
   * @minimum 0
   * @maximum 80
   */
  sacralSlope: number;

  /**
   * Thoracic kyphosis: the Cobb angle of the thoracic curve from the second to the twelfth thoracic vertebra, degrees, positive for the normal backward convexity. About 33 under 50 and 40 to 44 at 80 (Asai et al. 2017).
   *
   * @minimum -20
   * @maximum 100
   */
  thoracicKyphosis: number;

  /**
   * Sagittal vertical axis: the horizontal distance from the plumb line through the centre of the seventh cervical vertebral body to the posterior superior corner of the sacral plate, millimetres, positive in front. Under 50 the neck stands 10 to 20 mm behind the sacrum; at 80 and over 40 to 50 mm in front (Asai et al. 2017).
   *
   * @minimum -200
   * @maximum 400
   */
  sagittalVerticalAxis: number;

  /**
   * Craniovertebral angle: the angle above the horizontal of the line from the seventh cervical spinous process to the tragus, degrees; smaller is a head carried further forward. About 48 to 50 in adults, falling 1.6 degrees a decade (Zárate-Tejero et al. 2024, Appl Sci 14:8639).
   *
   * @minimum 10
   * @maximum 90
   */
  craniovertebralAngle: number;
};
