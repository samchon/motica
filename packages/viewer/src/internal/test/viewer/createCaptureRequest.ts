import type {
  IAutoMovieCapturePlanRequest,
  IAutoMovieInspectionRequest,
} from "@automovie/interface";

/**
 * Build a capture plan request from the Inspector's empty-address defaults.
 *
 * Every member is written out, so a suite's expectation never reads the
 * defaults from the code under test.
 */
export function createCaptureRequest(
  overrides: Partial<Omit<IAutoMovieCapturePlanRequest, "inspection">> = {},
  inspection: Partial<IAutoMovieInspectionRequest> = {},
): IAutoMovieCapturePlanRequest {
  return {
    subject: null,
    sampling: { kind: "even", from: 0, to: null, rate: 5 },
    events: [],
    window: 3,
    threshold: 10,
    views: ["film"],
    passes: ["beauty"],
    sweep: null,
    margin: 0,
    budget: { longest: 1568, pixels: 1176000, smallest: 200, reduction: "area" },
    round: null,
    compare: null,
    tolerance: 0,
    ...overrides,
    inspection: {
      parts: [],
      hide: [],
      shade: "beauty",
      depth: "linear",
      pose: "coco18",
      surface: true,
      marks: [],
      sliver: null,
      section: null,
      xray: false,
      stroke: 3,
      label: [],
      color: [],
      trail: [],
      reach: 1,
      ticks: 5,
      grid: null,
      underlay: null,
      pick: [],
      ...inspection,
    },
  };
}
