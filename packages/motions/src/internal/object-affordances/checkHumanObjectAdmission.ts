import type {
  IAutoMovieResult,
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanObject,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
} from "@automovie/interface";

import { isHumanMissing } from "../human-performance-reading/refuseHumanMissing";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { HUMAN_OBJECT_TRAVEL_TOLERANCES } from "./check-human-object-admission/HUMAN_OBJECT_TRAVEL_TOLERANCES";
import type { IHumanObjectTravelTolerance } from "./check-human-object-admission/IHumanObjectTravelTolerance";
import { readHumanObjectPropKind } from "./check-human-object-admission/readHumanObjectPropKind";
import type { IHumanMotionAbortProps } from "../human-refusal-diagnostics/IHumanMotionAbortProps";

/** Check required object kind, sites, travel, and custody at the requested film second. */
export function checkHumanObjectAdmission(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanObject.ICheck,
): IAutoMovieResult<null, IAutoMovieMotionError, null> {
  const t: number = context.offset + (props.time ?? 0);
  let prepared: ReturnType<typeof readHumanValidation<IAutoMovieMotionHumanPropReader>>;
  try {
    prepared = readHumanValidation(context, () => context.prop(props.prop), props.time);
  } catch (error: unknown) {
    if (!isHumanMissing(error, "prop", props.prop)) throw error;
    return { success: false, value: null, errors: [toHumanMotionError({ ...error, axis: "prop" }, t)] };
  }
  if (!prepared.success) return prepared;
  const reader: IAutoMovieMotionHumanPropReader = prepared.value;
  const prop: IAutoMovieMotionHumanProp = reader.prop;
  const findings: Omit<IHumanMotionAbortProps, "kind">[] = [];
  if (props.kind !== undefined) {
    const kind: "ball" | "portable" | "fixture" = readHumanObjectPropKind(prop);
    if (props.kind !== kind && !(props.kind === "portable" && kind === "ball"))
      findings.push({
        axis: "kind",
        value: kind,
        feasible: { kind: "alternatives", values: [props.kind] },
        reason: `"${props.prop}" is a ${kind}, not a ${props.kind}`,
        fix: `give the act a ${props.kind}, or declare "${props.prop}" as one`,
      });
  }
  const affordances: readonly IAutoMovieAffordance[] = prop.affordances ?? [];
  if (props.sites !== undefined) {
    const sites: string[] = [...Object.keys(prop.points), ...affordances.map(({ id }) => id)];
    const declared = new Set(sites);
    for (const [i, site] of props.sites.entries())
      if (!declared.has(site)) findings.push({
        axis: `sites[${i}]`,
        value: site,
        feasible: { kind: "alternatives", values: sites },
        reason: `"${props.prop}" declares no site "${site}"`,
        fix: "name one of the prop's sites, or declare the site on it",
      });
  }
  let articulations: Map<string, IAutoMovieAffordance> | undefined;
  let travels: Readonly<Record<string, number>> | undefined;
  for (const [i, joint] of (props.joints ?? []).entries()) {
    articulations ??= new Map(affordances
      .filter(({ kind }) => HUMAN_OBJECT_TRAVEL_TOLERANCES[kind] !== undefined)
      .map((affordance) => [affordance.id, affordance] as const));
    const articulation: IAutoMovieAffordance | undefined = articulations.get(joint.articulation);
    if (articulation === undefined) {
      findings.push({
        axis: `joints[${i}].articulation`,
        value: joint.articulation,
        feasible: {
          kind: "alternatives",
          values: [...articulations.keys()],
        },
        reason: `"${props.prop}" has no articulation "${joint.articulation}"`,
        fix: "name one of the prop's articulations",
      });
      continue;
    }
    const tolerance: IHumanObjectTravelTolerance = HUMAN_OBJECT_TRAVEL_TOLERANCES[articulation.kind]!;
    travels ??= reader.state?.(t) ?? {};
    const travel: number = travels[joint.articulation] ?? 0;
    if (Math.abs(travel - joint.travel) > tolerance.within)
      findings.push({
        axis: `joints[${i}].travel`,
        value: travel,
        feasible: {
          kind: "range",
          minimum: joint.travel - tolerance.within,
          maximum: joint.travel + tolerance.within,
          unit: tolerance.unit,
        },
        reason: `"${props.prop}"'s ${joint.articulation} stands at ${travel} ${tolerance.unit}, beyond ${tolerance.within} ${tolerance.unit} of ${joint.travel} ${tolerance.unit}`,
        fix: "move the articulation to the travel first, or check the travel it stands at",
      });
  }
  if (props.held !== undefined) {
    const holder: IAutoMovieMotionHumanPropReader.IHolder | undefined =
      reader.holderAt?.(t);
    const held: AutoMovieHumanSide | "none" | undefined =
      holder === undefined
        ? "none"
        : holder.subject === context.subject
          ? holder.side
          : undefined;
    if (held !== props.held)
      findings.push({
        axis: "held",
        value: held ?? holder!.subject,
        feasible:
          held === undefined
            ? null
            : { kind: "alternatives", values: [held] },
        reason:
          held === undefined
            ? `"${props.prop}" is held by ${holder!.subject}`
            : held === "none"
              ? `no hand holds "${props.prop}"`
              : `the ${held} hand holds "${props.prop}"`,
        fix: "take the prop in the hand the act needs first, or check the hand that holds it",
      });
  }
  if (findings.length === 0) return { success: true, value: null };
  return humanValidationFailure(context, findings.map((finding): IHumanMotionAbortProps => ({
    ...finding, kind: "affordance",
  })), props.time, prop.fixed === true ? prop.frame.position : undefined);
}
