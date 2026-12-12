import type { IAutoMoviePoses } from "@automovie/interface";

import { qualifyPlanPhysicalCoupledTargets } from "./qualifyPlanPhysicalCoupledTargets";

/**
 * Read one body's local bone view of the qualified world poses.
 */
export function localPlanPhysicalCoupledTargetsView(
  body: string,
  names: readonly string[],
): (poses: IAutoMoviePoses) => IAutoMoviePoses {
  const keys: string[] = names.map((bone: string): string =>
    qualifyPlanPhysicalCoupledTargets(body, bone),
  );
  return (poses: IAutoMoviePoses): IAutoMoviePoses => {
    const local: Record<string, IAutoMoviePoses[string]> = Object.create(null);
    for (const [index, bone] of names.entries())
      local[bone] = poses[keys[index]!]!;
    return local;
  };
}
