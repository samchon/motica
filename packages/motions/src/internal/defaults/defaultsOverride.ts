import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { valued } from "./valued";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import type { IHumanMotionFinding } from "../human-refusal-diagnostics/IHumanMotionFinding";

/**
 * Replace defaults for one occurrence of an act, each with the study or
 * measurement that justifies the new value.
 */
export function defaultsOverride(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanDefault.IOverrides,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const findings: IHumanMotionFinding[] = [];
  const seen: Set<IAutoMovieMotionHumanDefault.IOverride["key"]> = new Set();
  for (const [i, item] of props.overrides.entries()) {
    if ((item.key === "reach.recourse") !== (typeof item.value !== "number"))
      findings.push({
        kind: "parameter",
        axis: `overrides[${i}].value`,
        value: item.value,
        reason: `the override of ${item.key} changes the default's value kind`,
        fix: item.key === "reach.recourse"
          ? "give the ordered list of recourses"
          : "give a number in the default's unit",
      });
    else if (item.key === "clearance.armSwing" && typeof item.value === "number" && item.value < 0)
      findings.push({
        kind: "parameter",
        axis: item.key,
        value: item.value,
        feasible: { kind: "range", minimum: 0, maximum: null, unit: "degrees" },
        reason: "the arm swing clearance cap must be a nonnegative angle",
        fix: "give the maximum added shoulder abduction in degrees, at least zero",
      });
    if (item.citation.trim() === "")
      findings.push({
        kind: "parameter",
        axis: `overrides[${i}].citation`,
        value: item.citation,
        reason: `the override of ${item.key} cites nothing`,
        fix: "cite the study or measurement the overriding value comes from",
      });
    if (seen.has(item.key))
      findings.push({
        kind: "parameter",
        axis: `overrides[${i}].key`,
        value: item.key,
        reason: `${item.key} is overridden twice`,
        fix: "override each default once",
      });
    seen.add(item.key);
  }
  if (findings.length > 0) return humanValidationFailure(context, findings);
  const defaults: IAutoMovieMotionHumanDefault.IUse[] = props.overrides.map(
    (item: IAutoMovieMotionHumanDefault.IOverride): IAutoMovieMotionHumanDefault.IUse =>
      valued(AutoMovieMotionHumanDefaults.ENTRIES[item.key], item.value, true, {
        type: "cited",
        citation: item.citation,
      }).use,
  );
  return { success: true, value: prepareHumanPart({ defaults }) };
}
