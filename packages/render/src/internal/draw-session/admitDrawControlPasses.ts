import type { AutoMovieGuidePass, IAutoMovieResult, IAutoMovieVideoEncodingError } from "@automovie/interface";

import { isGuidePass } from "../capture-guides/isGuidePass";
import { refuseVideoEncoding } from "../video-rendering/refuseVideoEncoding";

/**
 * Admit the control passes drawn beside a film, preserving their requested
 * order.
 */
export function admitDrawControlPasses(
  passes: readonly string[],
): IAutoMovieResult<Exclude<AutoMovieGuidePass, "beauty">[], IAutoMovieVideoEncodingError, null> {
  const admitted: Exclude<AutoMovieGuidePass, "beauty">[] = [];
  for (const [index, pass] of passes.entries()) {
    let reason: string;
    if (!isGuidePass(pass)) reason = `Control pass "${pass}" is not a guide pass`;
    else if (pass === "beauty") reason = 'Control pass "beauty" is the film itself; name only the guide passes drawn beside it';
    else if (admitted.includes(pass)) reason = `Control pass "${pass}" is named twice`;
    else {
      admitted.push(pass);
      continue;
    }
    return refuseVideoEncoding(
      "controls", `$input.controls.passes[${index}]`, pass,
      "A distinct guide pass beside the film.", reason,
      "Name each required guide pass once.",
    );
  }
  return { success: true, value: admitted };
}
