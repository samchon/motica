import type {
  IAutoMovieAffordance,
  IAutoMovieArchetypeError,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { readHumanObjectArticulation } from "../object-articulation/readHumanObjectArticulation";
import { admitPutDownRigidFrame } from "./preparePutDownTargetRequireRigid";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/** Read the articulated socket and carry the prop's original model findings. */
export function readPutDownTargetSocketFrame(
  reader: IAutoMovieMotionHumanPropReader,
  id: string,
): (t: number) => IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> {
  const { prop } = reader;
  const subject: string = prop.subject;
  // The contact's place in the prop's own list, which each posed list keeps
  // (`IAutoMovieMotionHumanProp.IPosed.affordances`).
  const place: number = (prop.affordances ?? []).findIndex(
    (a: IAutoMovieAffordance): boolean => a.id === id,
  );
  function framed(
    found: IAutoMovieAffordance | undefined,
    contacts: readonly IAutoMovieAffordance[],
    t: number,
  ): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> {
    if (found === undefined)
      return refuseHumanMotion({
        kind: "affordance",
        axis: "onto",
        value: `${subject}.${id}`,
        feasible: {
          kind: "alternatives",
          values: contacts.map((a: IAutoMovieAffordance): string => a.id),
        },
        reason: `${subject} has no socket named ${id}`,
        fix: "name a socket the prop declares",
      }, t);
    const frame: IAutoMovieRigidTransform = {
      position: found.frame.translation,
      rotation: found.frame.rotation,
    };
    return admitPutDownRigidFrame(`${subject}.${id}`, frame, t);
  }
  if (prop.articulate === undefined) {
    const contacts: readonly IAutoMovieAffordance[] = prop.affordances ?? [];
    const found: IAutoMovieAffordance | undefined = contacts[place];
    return (t) => framed(found, contacts, t);
  }
  return (t) => {
    const result: ReturnType<typeof readHumanObjectArticulation> =
      readHumanObjectArticulation(prop, reader.state?.(t) ?? {});
    function findings(source: IAutoMovieArchetypeError): IAutoMovieMotionError {
      return toHumanMotionError({
        kind: source.kind === "parameter" ? "parameter" : "affordance",
        axis: source.axis,
        value: source.value,
        feasible: source.feasible,
        reason: source.reason,
        fix: source.fix,
        source,
      }, source.location?.filmTime ?? t, source.location?.point, source.severity);
    }
    const warnings: IAutoMovieMotionError[] = (result.warnings ?? []).map(findings);
    if (!result.success) return { success: false, value: null, errors: result.errors.map(findings), warnings };
    const contacts: readonly IAutoMovieAffordance[] = result.value.affordances;
    const frame: ReturnType<typeof framed> = framed(contacts[place], contacts, t);
    return warnings.length === 0 ? frame : { ...frame, warnings: [...warnings, ...(frame.warnings ?? [])] };
  };
}
