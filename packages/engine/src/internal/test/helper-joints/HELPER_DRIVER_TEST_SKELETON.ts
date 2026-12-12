import type {
  IAutoMovieHelperBone,
  IAutoMovieSkeleton,
} from "@automovie/interface";

/**
 * A synthetic hip and left upper arm, every frame at identity rest rotation on
 * the default axes, the arm's twist axis Y along the arm, with three helpers:
 * a twist joint along the arm that unwinds half the arm's twist, a corrective
 * root on the hips that holds half the arm's swing, and a corrective joint on
 * the arm that a pose-space driver turns, slides and scales over the arm's
 * swing. The ranges and examples are test inputs.
 */
export const HELPER_DRIVER_TEST_SKELETON: IAutoMovieSkeleton = {
  id: "helper-driver-test",
  bones: [
    {
      bone: "hips",
      parent: null,
      rest: { translation: { x: 0, y: 1, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } },
      constraint: null,
    },
    {
      bone: "leftUpperArm",
      parent: "hips",
      rest: { translation: { x: 0.2, y: 0.4, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } },
      constraint: null,
    },
  ],
  helpers: [
    {
      bone: "leftUpperArmTwist",
      parent: "leftUpperArm",
      rest: { translation: { x: 0, y: 0.15, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } },
      constraint: { flexion: null, abduction: null, twist: null },
      twistSwing: { source: "leftUpperArm", twist: -0.5, swing: 0 },
    },
    {
      bone: "rightUpperArmTwist",
      parent: "hips",
      rest: { translation: { x: 0.2, y: 0.4, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } },
      constraint: { flexion: null, abduction: null, twist: null },
      twistSwing: { source: "leftUpperArm", twist: 0, swing: 0.5 },
    },
    {
      bone: "leftLowerArmTwist",
      parent: "leftUpperArm",
      rest: { translation: { x: 0, y: 0.1, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } },
      constraint: { flexion: { min: -40, max: 40 }, abduction: null, twist: null },
      slide: { min: { x: -0.02, y: 0, z: 0 }, max: { x: 0.02, y: 0, z: 0 } },
    },
  ] satisfies IAutoMovieHelperBone[],
  drivers: [
    {
      name: "leftUpperArm.swing",
      source: "leftUpperArm",
      distance: "swing",
      kernel: "gaussian",
      radius: 60,
      normalize: false,
      threshold: 1e-6,
      poses: [
        { name: "rest", flexion: 0, abduction: 0, twist: 0, helpers: [] },
        {
          name: "abduction90",
          flexion: 0,
          abduction: 90,
          twist: 0,
          helpers: [
            {
              bone: "leftLowerArmTwist",
              flexion: 20,
              abduction: null,
              twist: null,
              translation: { x: 0.01, y: 0, z: 0 },
              scale: { x: 1.2, y: 1, z: 1 },
            },
          ],
        },
        {
          name: "flexion90",
          flexion: 90,
          abduction: 0,
          twist: 0,
          helpers: [
            {
              bone: "leftLowerArmTwist",
              flexion: -10,
              abduction: null,
              twist: null,
            },
          ],
        },
      ],
    },
  ],
};
