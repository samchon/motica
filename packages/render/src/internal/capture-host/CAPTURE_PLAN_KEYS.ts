import { INSPECTION_KEYS } from "../inspection-identity/INSPECTION_KEYS";

/**
 * Every key `parseCapturePlanRequest` reads, in the order
 * `formatCapturePlanRequest` writes them: the capture's own keys, then the
 * inspection keys.
 *
 * A host maps its source of text onto these names and nothing else, so the
 * page's address, the command line and a component's props offer the same
 * options under the same names, and a test enumerates them against each host's
 * mapping.
 */
export const CAPTURE_PLAN_KEYS: readonly string[] = [
  "subject",
  "from",
  "to",
  "rate",
  "at",
  "events",
  "cue",
  "entry",
  "window",
  "threshold",
  "views",
  "passes",
  "sweep",
  "margin",
  "stages",
  "longest",
  "pixels",
  "smallest",
  "reduction",
  "round",
  "compare",
  "tolerance",
  ...INSPECTION_KEYS,
];
