import type { IFixtureFinding } from "./IFixtureFinding";

import { admitFixtureRange } from "./admitFixtureRange";

/**
 * A landing index outside the landings.
 */
export function admitFixtureLanding(
  axis: string,
  index: number,
  count: number,
): IFixtureFinding | null {
  return admitFixtureRange(
    axis,
    index,
    0,
    count - 1,
    "",
    Number.isInteger(index) && index >= 0 && index < count,
  );
}
