import type { DogCohort } from "./DogCohort";
import type { IDogBodyMeasures } from "./IDogBodyMeasures";

/**
 * Table 1 cohort means, without the standard deviations being treated as
 * independent trait bands.
 */
export const DOG_BODY_MEASURES: Readonly<
  Record<DogCohort, Readonly<IDogBodyMeasures>>
> = {
  pet: {
    eyes: 4.45,
    snout: 9.45,
    ear: 8.79,
    chestWidth: 13.94,
    neck: 35.99,
    girth: 67.23,
    withers: 56.92,
    tailBase: 55.32,
    body: 61.85,
    tail: 35.71,
    foreCircumference: 9.91,
  },
  show: {
    eyes: 4.42,
    snout: 9.19,
    ear: 8.43,
    chestWidth: 12.29,
    neck: 37.41,
    girth: 62.56,
    withers: 56.85,
    tailBase: 54.03,
    body: 54.69,
    tail: 35.84,
    foreCircumference: 10.24,
  },
  sled: {
    eyes: 4.11,
    snout: 9.42,
    ear: 8.38,
    chestWidth: 12.65,
    neck: 36.42,
    girth: 64.85,
    withers: 60.22,
    tailBase: 58.37,
    body: 57.68,
    tail: 34.42,
    foreCircumference: 10.13,
  },
};
