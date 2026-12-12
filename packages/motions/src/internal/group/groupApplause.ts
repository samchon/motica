import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanEnsemble,
  IAutoMovieMotionHumanGroup,
  IAutoMovieRandom,
  IAutoMovieResult,
} from "@automovie/interface";

import { applauseDraw } from "./applauseDraw";
import { clapTimes } from "./clapTimes";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/**
 * Time every member's claps, alone or falling into step.
 */
export function groupApplause(
  props: IAutoMovieMotionHumanGroup.IApplause,
): IAutoMovieResult<
  readonly IAutoMovieMotionHumanGroup.IClaps[],
  IAutoMovieMotionError,
  readonly IAutoMovieMotionHumanGroup.IClaps[] | null
> {
  const { ensemble, start, end }: IAutoMovieMotionHumanGroup.IApplause = props;
  const admittedSync = admitHumanNumericRange("sync", props.sync ?? 0, {
    kind: "range", minimum: 0, maximum: 1, unit: "",
  });
  if (!admittedSync.success) return admittedSync;
  const sync: number = admittedSync.value;
  const admittedEnd = admitHumanNumericRange("end", end, {
    kind: "range", minimum: start, maximum: null, open: "minimum", unit: "s",
  });
  if (!admittedEnd.success) return admittedEnd;
  const locked: boolean[] = ensemble.members.map(
    (member: IAutoMovieMotionHumanEnsemble.IMember): boolean =>
      sync === 1 ||
      (sync > 0 && applauseDraw(ensemble, member, "join").float(0) < sync),
  );
  const beat = locked.includes(true)
    ? clapTimes(start, end, 2)
    : undefined;
  const errors: IAutoMovieMotionError[] = beat?.success === false ? [...beat.errors] : [];
  const warnings: IAutoMovieMotionError[] = [...(beat?.warnings ?? [])];
  const claps: IAutoMovieMotionHumanGroup.IClaps[] = [];
  for (const [index, member] of ensemble.members.entries()) {
    if (locked[index]) {
      if (beat?.success) claps.push({ member: member.index, claps: beat.value });
    } else {
      const draw: IAutoMovieRandom = applauseDraw(ensemble, member, "solo");
      // Neda et al., Fig. 3, centre near 4 Hz. The spread is provisional.
      const rate: number = 3.6 + 0.8 * draw.float(0);
      const first: number =
        member.index === 0 ? start : start + draw.float(1) / rate;
      const solo = clapTimes(first, end, rate);
      warnings.push(...(solo.warnings ?? []));
      if (solo.success) claps.push({ member: member.index, claps: solo.value });
      else errors.push(...solo.errors);
    }
  }
  const notes = warnings.length === 0 ? {} : { warnings };
  return errors.length === 0
    ? { success: true, value: claps, ...notes }
    : { success: false, value: claps.length === 0 ? null : claps, errors, ...notes };
}
