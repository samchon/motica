import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanVariationProfile,
  IAutoMovieResult,
} from "@automovie/interface";

import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { HUMAN_VARIATION_ABOVE_KNEE } from "./HUMAN_VARIATION_ABOVE_KNEE";
import { HUMAN_VARIATION_BELOW_KNEE } from "./HUMAN_VARIATION_BELOW_KNEE";
import { HUMAN_VARIATION_CHILD } from "./HUMAN_VARIATION_CHILD";
import { HUMAN_VARIATION_ELDERLY } from "./HUMAN_VARIATION_ELDERLY";
import { HUMAN_VARIATION_OBESE } from "./HUMAN_VARIATION_OBESE";
import { HUMAN_VARIATION_PREGNANCY } from "./HUMAN_VARIATION_PREGNANCY";
import { HUMAN_VARIATION_TODDLER } from "./HUMAN_VARIATION_TODDLER";
import type { IHumanVariationProfileRow } from "./IHumanVariationProfileRow";

/** Read the declared age, gestational week, or BMI class without fitting between cohorts. */
export function humanVariationProfileRow(
  props: IAutoMovieMotionHumanVariationProfile,
): IAutoMovieResult<IHumanVariationProfileRow, IAutoMovieMotionError, null> {
  function admitAge(age: number, minimum: number, maximum: number): ReturnType<typeof admitHumanNumericRange> {
    return admitHumanNumericRange("age", age, {
      kind: "range", minimum, maximum, unit: "years", open: "maximum",
    });
  }
  switch (props.kind) {
    case "toddler": {
      const age: ReturnType<typeof admitAge> = admitAge(props.age ?? 2.5, 2, 3);
      return age.success ? { success: true, value: HUMAN_VARIATION_TODDLER } : age;
    }
    case "child": {
      const age: ReturnType<typeof admitAge> = admitAge(props.age ?? 8, 3, 13);
      return age.success
        ? { success: true, value: HUMAN_VARIATION_CHILD[Math.floor(age.value) - 3]! }
        : age;
    }
    case "elderly": {
      const age: ReturnType<typeof admitAge> = admitAge(props.age ?? 75, 60, 90);
      return age.success
        ? { success: true, value: HUMAN_VARIATION_ELDERLY[Math.floor(age.value / 10) - 6]! }
        : age;
    }
    case "prosthetic":
      return {
        success: true,
        value: props.level === "aboveKnee" ? HUMAN_VARIATION_ABOVE_KNEE : HUMAN_VARIATION_BELOW_KNEE,
      };
    case "pregnant": {
      const week: number = props.week ?? 36;
      if (week === 12) return { success: true, value: HUMAN_VARIATION_PREGNANCY[0]! };
      if (week >= 25 && week <= 29.1)
        return { success: true, value: HUMAN_VARIATION_PREGNANCY[1]! };
      if (week >= 34.6 && week <= 38.4)
        return { success: true, value: HUMAN_VARIATION_PREGNANCY[2]! };
      return refuseHumanMotion({
        kind: "parameter",
        axis: "week",
        value: week,
        feasible: {
          kind: "alternatives",
          values: ["12", "25–29.1", "34.6–38.4"],
        },
        reason: "no measured pregnancy cohort covers the requested week",
        fix: "give week 12 or a week in one of the two measured ranges",
      });
    }
    case "obese": {
      const bmi: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("bmi", props.bmi ?? 35, {
        kind: "range", minimum: 30, maximum: null, unit: "kg/m²",
      });
      return bmi.success
        ? { success: true, value: HUMAN_VARIATION_OBESE[bmi.value < 35 ? 0 : bmi.value < 40 ? 1 : 2]! }
        : bmi;
    }
  }
}
