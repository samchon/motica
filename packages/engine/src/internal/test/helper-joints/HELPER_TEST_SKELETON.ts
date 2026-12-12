import type {
  AutoMovieHumanoidBone,
  IAutoMovieBone,
  IAutoMovieHelperBone,
  IAutoMovieSkeleton,
  IAutoMovieVector3,
} from "@automovie/interface";

const IDENTITY = { x: 0, y: 0, z: 0, w: 1 } as const;
const UNIT = { x: 1, y: 1, z: 1 } as const;

function bone(
  name: AutoMovieHumanoidBone,
  parent: AutoMovieHumanoidBone | null,
  translation: IAutoMovieVector3,
  constraint: IAutoMovieBone["constraint"],
): IAutoMovieBone {
  return {
    bone: name,
    parent,
    rest: { translation, rotation: IDENTITY, scale: UNIT },
    constraint,
  };
}

/**
 * A synthetic head with a jaw, a left eye, a left upper lid that follows the
 * eye's flexion and a two-segment tongue whose root slides forward, every
 * frame at identity rest rotation on the default axes. The ranges are test
 * inputs.
 */
export const HELPER_TEST_SKELETON: IAutoMovieSkeleton = {
  id: "helper-test",
  bones: [
    bone("hips", null, { x: 0, y: 1, z: 0 }, null),
    bone("head", "hips", { x: 0, y: 0.6, z: 0 }, null),
    bone("jaw", "head", { x: 0, y: -0.02, z: 0.01 }, {
      flexion: { min: 0, max: 30 },
      abduction: null,
      twist: null,
    }),
    bone("leftEye", "head", { x: 0.03, y: 0.1, z: 0.05 }, null),
  ],
  helpers: [
    {
      bone: "leftUpperLid",
      parent: "head",
      rest: {
        translation: { x: 0.03, y: 0.1, z: 0.05 },
        rotation: IDENTITY,
        scale: UNIT,
      },
      constraint: { flexion: { min: -30, max: 50 }, abduction: null, twist: null },
      follow: {
        source: "leftEye",
        terms: [{ from: "flexion", to: "flexion", positive: 0.5, negative: 0.25 }],
      },
    },
    {
      bone: "tongueRoot",
      parent: "jaw",
      rest: {
        translation: { x: 0, y: 0, z: 0.02 },
        rotation: IDENTITY,
        scale: UNIT,
      },
      constraint: { flexion: null, abduction: null, twist: null },
      slide: { min: { x: 0, y: 0, z: 0 }, max: { x: 0, y: 0, z: 0.01 } },
    },
    {
      bone: "tongueTip",
      parent: "tongueRoot",
      rest: {
        translation: { x: 0, y: 0, z: 0.05 },
        rotation: IDENTITY,
        scale: UNIT,
      },
      constraint: { flexion: { min: -60, max: 60 }, abduction: null, twist: null },
    },
  ] satisfies IAutoMovieHelperBone[],
};
