import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanAidWalk,
  IAutoMovieResult,
} from "@automovie/interface";

import { admitHumanNumericRange } from "../../../human-refusal-diagnostics/admitHumanNumericRange";
import type { IBracedAdvance } from "./IBracedAdvance";

/** Admit a braced station's clock from aid touchdown through the second footfall. */
export function prepareBracedAdvance(
  station: IAutoMovieMotionHumanAidWalk.IBrace,
  axis: string,
  start: number,
  end: number,
): IAutoMovieResult<IBracedAdvance, IAutoMovieMotionError, null> {
  const settled = admitHumanNumericRange(`${axis}.settle`, station.settle, {
    kind: "range", minimum: 0, maximum: end - start, unit: "s", open: "both",
  });
  if (!settled.success) return settled;
  const brace: number = start + settled.value;
  const lead = admitHumanNumericRange(`${axis}.lead`, station.lead, {
    kind: "range", minimum: 0, maximum: end - brace, unit: "s", open: "both",
  });
  if (!lead.success) return lead;
  const load = admitHumanNumericRange(`${axis}.load`, station.load, {
    kind: "range", minimum: 0, maximum: 1, unit: "", open: "both",
  });
  if (!load.success) return load;
  return { success: true, value: { start: brace, end, lead: lead.value, load: load.value } };
}
