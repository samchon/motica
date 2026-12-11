import { AutoMovieEngineMath } from "@automovie/engine";
import type { IAutoMovieMotionHumanContactWindow, IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import type { IHumanMaterialContactArrivalResult } from "./IHumanMaterialContactArrivalResult";

/**
 * Find a finite face's first downward crossing in a prepared flight. Brackets
 * are at most 1/120 s wide and refined to a microsecond after a sign change.
 * Entry through the side with an already embedded exterior gives no top-face
 * contact there.
 *
 * Every sample is read: the clearance comes from a posed body's exterior,
 * which has no closed form or derivative bound that could prove a skipped
 * bracket free of a brief contact. A caller can still read a face proven at
 * rest once (`still`).
 */
export function prepareHumanMaterialContactArrival(
  duration: number,
): (
  read: (t: number) => IAutoMovieResult<IAutoMovieMotionHumanContactWindow.IMaterial | undefined, IAutoMovieMotionError, null>,
) => IAutoMovieResult<IHumanMaterialContactArrivalResult | undefined, IAutoMovieMotionError, null> {
  type Reading = IAutoMovieResult<IAutoMovieMotionHumanContactWindow.IMaterial | undefined, IAutoMovieMotionError, null>;
  type Arrival = IAutoMovieResult<IHumanMaterialContactArrivalResult | undefined, IAutoMovieMotionError, null>;
  const count: number = Math.max(1, Math.ceil(duration * 120));
  return (read: (t: number) => Reading): Arrival => {
    const warnings: IAutoMovieMotionError[] = [];
    function finish(result: Arrival): Arrival {
      return warnings.length ? { ...result, warnings } : result;
    }
    let low: number = 0;
    const first: Reading = read(low);
    warnings.push(...(first.warnings ?? []));
    if (!first.success) return finish(first);
    let before: number = first.value?.clearance ?? 1;
    if (before <= 0) return finish({ success: true, value: undefined });
    for (let i: number = 1; i <= count; ++i) {
      const high: number = duration * (i / count);
      const sampled: Reading = read(high);
      warnings.push(...(sampled.warnings ?? []));
      if (!sampled.success) return finish(sampled);
      const after: number = sampled.value?.clearance ?? 1;
      if (before > 0 && after <= 0) {
        let material: IAutoMovieMotionHumanContactWindow.IMaterial | undefined = sampled.value;
        const bracket: ReturnType<typeof AutoMovieEngineMath.checkedCrossing<IAutoMovieMotionError>> =
          AutoMovieEngineMath.checkedCrossing({
            f: (time: number): IAutoMovieResult<number, IAutoMovieMotionError, null> => {
              const observed: Reading = read(time);
              if (!observed.success) return observed;
              const value: number = observed.value?.clearance ?? 1;
              if (value <= 0) material = observed.value;
              return { ...observed, value };
            },
            low,
            high,
            known: { low: before, high: after },
            past: (clearance: number): boolean => clearance <= 0,
            tolerance: 1e-6,
          });
        warnings.push(...(bracket.warnings ?? []));
        if (!bracket.success) return finish(bracket);
        if (material !== undefined && material.clearance >= -1e-4)
          return finish({ success: true, value: { time: bracket.value.high, material } });
      }
      low = high;
      before = after;
    }
    return finish({ success: true, value: undefined });
  };
}
