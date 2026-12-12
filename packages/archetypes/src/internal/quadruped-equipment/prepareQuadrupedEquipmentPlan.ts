import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetypeQuadrupedEquipment } from "../../animals/AutoMovieArchetypeQuadrupedEquipment";
import type { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import type { IQuadrupedEquipmentPlan } from "./IQuadrupedEquipmentPlan";
import type { QuadrupedEquipmentPart } from "./QuadrupedEquipmentPart";
import { aboveQuadrupedEquipmentSpheres } from "./aboveQuadrupedEquipmentSpheres";
import { admitQuadrupedEquipmentBox } from "./admitQuadrupedEquipmentBox";
import { admitQuadrupedEquipmentRod } from "./admitQuadrupedEquipmentRod";
import { copyQuadrupedEquipmentSpheres } from "./copyQuadrupedEquipmentSpheres";

/**
 * Begin a preflight without retaining or changing an animal builder.
 *
 * @param archetype Producer identity used by equipment refusals.
 * @param input Emitted additional body spheres in neutral model metres;
 *   defaults to an empty list and is copied once.
 * @returns The empty plan, recording admitted parts and contacts.
 *   A bad additional radius is recorded alongside independent attachment findings.
 */
export function prepareQuadrupedEquipmentPlan(
  archetype: string,
  input: readonly AutoMovieArchetypeQuadrupedEquipment.ISphere[] = [],
): IQuadrupedEquipmentPlan {
  const copied: ReturnType<typeof copyQuadrupedEquipmentSpheres> =
    copyQuadrupedEquipmentSpheres(archetype, input);
  const spheres: readonly AutoMovieArchetypeQuadrupedEquipment.ISphere[] = copied.value;
  const parts: QuadrupedEquipmentPart[] = [];
  const contacts: (IAutoMovieAffordance & {
    id: AutoMovieArchetypeQuadrupedEquipment.Affordance;
  })[] = [];
  const errors: IAutoMovieArchetypeError[] = copied.success ? [] : [...copied.errors];
  const plan: IQuadrupedEquipmentPlan = {
    findings: errors,
    bridgeHeight,
    emit,
    rod,
    box,
    hook,
    admitHook,
    admitFields,
    positive,
    nonnegative,
    atMost,
    parameter,
  };
  return plan;

  function bridgeHeight(
    minimum: number,
    halfSpan: number,
    z: number,
    radius: number,
    clearance: number,
  ): number | null {
    if (!positive("pack.bridge.height", minimum) ||
        !positive("pack.bridge.halfSpan", halfSpan) ||
        !positive("pack.bridge.radius", radius) ||
        !nonnegative("pack.clearance", clearance)) return null;
    return aboveQuadrupedEquipmentSpheres(
      spheres,
      minimum,
      halfSpan,
      z,
      radius,
      clearance,
    );
  }

  function emit(
    builder: AutoMovieArchetypeBuilder<
      AutoMovieArchetypeQuadrupedEquipment.Affordance,
      AutoMovieArchetypeQuadrupedBody.Dimension
    >,
  ): void {
    for (const part of parts)
      if (part.kind === "rod")
        builder.rod(part.id, part.radius, part.from, part.to, {
          color: part.color,
        });
      else builder.box(part.id, part.size, part.at, { color: part.color });
    for (const contact of contacts)
      builder.affordance(structuredClone(contact));
  }

  function rod(
    id: string,
    radius: number,
    from: IAutoMovieVector3,
    to: IAutoMovieVector3,
    color: string,
    clearance: number = 0,
  ): boolean {
    if (!positive(`${id}.radius`, radius) ||
        !positive(`${id}.length`, AutoMovieEngineVector3.length(AutoMovieEngineVector3.subtract(to, from))) ||
        !nonnegative(`${id}.clearance`, clearance)) return false;
    const finding: IAutoMovieArchetypeError | null = admitQuadrupedEquipmentRod(
      spheres,
      archetype,
      id,
      radius,
      from,
      to,
      clearance,
    );
    if (finding !== null) {
      errors.push(finding);
      return false;
    }
    parts.push({ kind: "rod", id, radius, from, to, color });
    return true;
  }

  function box(
    id: string,
    size: IAutoMovieVector3,
    at: IAutoMovieVector3,
    color: string,
    clearance: number = 0,
  ): boolean {
    if (!nonnegative(`${id}.clearance`, clearance)) return false;
    const finding: IAutoMovieArchetypeError | null = admitQuadrupedEquipmentBox(spheres, archetype, id, size, at, clearance);
    if (finding !== null) {
      errors.push(finding);
      return false;
    }
    parts.push({ kind: "box", id, size, at, color });
    return true;
  }

  function hook(
    name: string,
    id: AutoMovieArchetypeQuadrupedEquipment.Affordance,
    base: IAutoMovieVector3,
    hook: AutoMovieArchetypeQuadrupedEquipment.IHook,
    color: string,
    clearance: number = 0,
  ): boolean {
    const half: number = hook.opening / 2 + hook.radius;
    const bearing: IAutoMovieVector3 = { ...base, y: base.y + hook.radius };

    const top: number = bearing.y + hook.depth;
    // An infinite top marks overflow of the rise above the bearing.
    if (top === Infinity)
      return parameter(
        id === "hitch" ? "yoke.hook.depth" : "pack.hook.depth",
        hook.depth,
        "the hook depth exceeds the remaining vertical range above its bearing",
        "reduce the hook depth or lower its bearing surface",
      );

    if (!rod(
      `${name}-base`,
      hook.radius,
      { ...base, z: base.z - half },
      { ...base, z: base.z + half },
      color,
      clearance,
    )) return false;
    for (const end of [-1, 1] as const)
      if (!rod(
        `${name}-upright-${end}`,
        hook.radius,
        { ...base, z: base.z + end * half },
        {
          ...base,
          y: top,
          z: base.z + end * half,
        },
        color,
        clearance,
      )) return false;
    contacts.push({
      id,
      kind: "hook",
      extent: null,
      frame: AutoMovieArchetypeFrame.upright(bearing),
    });
    return true;
  }

  function admitHook(
    name: string,
    hook: AutoMovieArchetypeQuadrupedEquipment.IHook,
  ): void {
    for (const key of ["radius", "opening", "depth"] as const)
      positive(`${name}.${key}`, hook[key]);
  }

  function admitFields(check: () => void): boolean {
    const initial: number = errors.length;
    check();
    return errors.length === initial;
  }

  function positive(axis: string, value: number): boolean {
    if (value <= 0)
      return parameter(
        axis,
        value,
        "the authored or actual length must be strictly positive",
        "supply a positive length in metres",
      );
    return true;
  }

  function nonnegative(axis: string, value: number): boolean {
    if (value < 0)
      return parameter(
        axis,
        value,
        "clearance must be nonnegative",
        "supply zero or a positive clearance in metres",
      );
    return true;
  }

  function atMost(axis: string, value: number, maximum: number): boolean {
    if (maximum <= 0 || value > maximum)
      return parameter(
        axis,
        value,
        `the complete occupied length must not exceed ${maximum} m`,
        "reduce the equipment dimensions to fit the actual rig",
      );
    return true;
  }

  function parameter(
    axis: string,
    value: unknown,
    reason: string,
    fix: string,
  ): false {
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype,
      axis,
      value,
      feasible: null,
      reason,
      fix,
    }));
    return false;
  }
}
