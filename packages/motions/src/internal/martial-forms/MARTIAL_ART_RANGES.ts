import type { IAutoMovieMotionHumanVariation } from "@automovie/interface";

/**
 * The martial-art forms' own quantities, each a novice-to-elite range read
 * through `AutoMovieMotionHumanVariation.quantity`, so two practitioners, two
 * skills and two takes perform the same form differently within its bands:
 *
 * - `punch`: a choku-zuki's extension and its stay, seconds; the whole
 *   technique inside 400 ms for experts, novices slower (VencesBrito et al.
 *   2011).
 * - `horseWidth`, `horseSink`: the horse stance's width in shoulder widths
 *   and its sink as a share of the thigh; a novice's narrower and higher.
 * - `taiChiStep`, `taiChiPush`, `taiChiStride`: the tai chi push's step and
 *   shift seconds and its stride as a share of stature (Wu and Hitt 2005: a
 *   slow, continuous form; the spread provisional).
 * - `frontStride`, `frontWeight`: the front stance's length as a share of
 *   stature and the share of it the hips stand forward; a novice's shorter
 *   and more even.
 * - `depth`: the stance forms' knee flexion and stride as a share of their
 *   blocking; a novice stands taller and shorter.
 * - `tempo`: the stance forms' step and transfer seconds as a share of their
 *   blocking; a novice slower.
 *
 * Every novice end and scatter is provisional (missing: measured form
 * geometry and timing by skill); the scatter narrows with practice as a
 * repeated movement's does (Schmidt et al. 1979).
 */
export const MARTIAL_ART_RANGES = {
  punch: {
    key: "martialArt.punch",
    novice: 0.24,
    elite: 0.2,
    unit: "s",
    scatter: [0.07, 0.025],
    axis: "speed",
    source: {
      type: "cited",
      citation:
        "VencesBrito et al. 2011: a choku-zuki inside 400 ms for karateka, slower for novices; the novice end provisional",
    },
  },
  horseWidth: {
    key: "martialArt.horse.width",
    novice: 1.7,
    elite: 2,
    unit: "",
    scatter: [0.08, 0.04],
    axis: "path",
    source: {
      type: "provisional",
      missing: "a measured kiba-dachi width by skill",
    },
  },
  horseSink: {
    key: "martialArt.horse.sink",
    novice: 0.12,
    elite: 0.2,
    unit: "",
    scatter: [0.15, 0.06],
    axis: "path",
    source: {
      type: "provisional",
      missing: "a measured kiba-dachi sink by skill",
    },
  },
  taiChiStep: {
    key: "martialArt.taiChi.step",
    novice: 3.3,
    elite: 3.3,
    unit: "s",
    scatter: [0.12, 0.05],
    axis: "timing",
    source: {
      type: "provisional",
      missing: "a measured tai chi push step time by skill",
    },
  },
  taiChiPush: {
    key: "martialArt.taiChi.push",
    novice: 3,
    elite: 3,
    unit: "s",
    scatter: [0.12, 0.05],
    axis: "timing",
    source: {
      type: "provisional",
      missing: "a measured tai chi push shift time by skill",
    },
  },
  taiChiStride: {
    key: "martialArt.taiChi.stride",
    novice: 0.3,
    elite: 0.35,
    unit: "",
    scatter: [0.1, 0.04],
    axis: "path",
    source: {
      type: "provisional",
      missing: "a measured bow stance stride by skill",
    },
  },
  depth: {
    key: "martialArt.form.depth",
    novice: 0.8,
    elite: 1,
    unit: "",
    scatter: [0.1, 0.04],
    axis: "path",
    source: {
      type: "provisional",
      missing: "measured stance depth of each form by skill",
    },
  },
  tempo: {
    key: "martialArt.form.tempo",
    novice: 1.15,
    elite: 1,
    unit: "",
    scatter: [0.1, 0.04],
    axis: "timing",
    source: {
      type: "provisional",
      missing: "measured step and transfer times of each form by skill",
    },
  },
  frontStride: {
    key: "martialArt.front.stride",
    novice: 0.34,
    elite: 0.4,
    unit: "",
    scatter: [0.1, 0.04],
    axis: "path",
    source: {
      type: "provisional",
      missing: "a measured zenkutsu-dachi length by skill",
    },
  },
  frontWeight: {
    key: "martialArt.front.weight",
    novice: 0.55,
    elite: 0.6,
    unit: "",
    scatter: [0.06, 0.03],
    axis: "path",
    source: {
      type: "provisional",
      missing: "a measured zenkutsu-dachi weight share by skill",
    },
  },
} as const satisfies Record<string, IAutoMovieMotionHumanVariation.IRange>;
