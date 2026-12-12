import type { IAutoMovieComposition, IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import { refuse } from "./refuse";

/**
 * Count walk-order leaves and admit ordinary sequence and parallel groups in
 * the replacement.
 */
export function count(
  node: IAutoMovieComposition,
  replacement: boolean,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  switch (node.type) {
    case "intent":
      if (replacement && node.intent.until !== undefined)
        return { success: false, value: null, errors: [refuse("suffix.intent.until", node.intent.until,
          "the replacement cannot cut an action", "remove the replacement cut")] };
      return { success: true, value: 1 };
    case "sequence":
    case "parallel": {
      let value: number = 0;
      for (const part of node.parts) {
        const found = count(part, replacement);
        if (!found.success) return found;
        value += found.value;
      }
      return { success: true, value };
    }
    case "at":
      if (replacement)
        return { success: false, value: null, errors: [refuse("suffix", node,
          "the replacement cannot use anchor-relative placement", "use an untimed replacement group")] };
      return count(node.part, replacement);
  }
}
