import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeBandUnit } from "../../core/AutoMovieArchetypeBandUnit";
import type { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { rigQuadrupedBodyArchetype } from "../quadruped-anatomy/rigQuadrupedBodyArchetype";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import type { CreateCohortQuadrupedAddition } from "./CreateCohortQuadrupedAddition";
import { CREATE_COHORT_QUADRUPED_TEMPO } from "./CREATE_COHORT_QUADRUPED_TEMPO";
import type { CreateCohortQuadrupedAffordance } from "./CreateCohortQuadrupedAffordance";
import type { ICreateCohortQuadrupedPrepared } from "./ICreateCohortQuadrupedPrepared";
import type { ICreateCohortQuadrupedProps } from "./ICreateCohortQuadrupedProps";
import type { ICreateCohortQuadrupedReference } from "./ICreateCohortQuadrupedReference";
import type { IQuadrupedLeadPlan } from "./IQuadrupedLeadPlan";
import { QuadrupedAnimal } from "./QuadrupedAnimal";
import { emitQuadrupedLeadPlan } from "./emitQuadrupedLeadPlan";
import { prepareQuadrupedLeadPlan } from "./prepareQuadrupedLeadPlan";

/**
 * Select and build one whole non-equid reference without an equine mass law.
 * @param props Closed whole-reference data, authored selection palette, body
 * constructor and additions.
 * @returns The model with authored mass or its selected bare reference mass,
 * or the independent reference, mass, timing and equipment findings.
 */
export function createCohortQuadruped<Cohort extends string>(
  props: ICreateCohortQuadrupedProps<Cohort>,
): AutoMovieArchetype.IConstruction<
  CreateCohortQuadrupedAffordance,
  AutoMovieArchetypeQuadrupedBody.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [...(props.errors ?? [])];
  const warnings: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeQuadrupedBody.Dimension> =
    new AutoMovieArchetypeDrawSession(
      props.kind,
      { withersHeight: "m", girth: "m", mass: "kg", tempo: "" },
      props.seed,
      props.params,
      errors,
    );
  draw.dimensions({ tempo: CREATE_COHORT_QUADRUPED_TEMPO });
  if (props.params.mass !== undefined) positive("mass", props.params.mass, "kg");

  // An omitted cohort has one authored choice domain, independent of seed.
  const supplied: Cohort | undefined = props.cohort;
  const fixed: Cohort | undefined =
    supplied ?? (props.seed === undefined ? props.reference : undefined);
  const candidates: readonly Cohort[] =
    supplied === undefined
      ? [...new Set([props.reference, ...props.choices])]
      : [supplied];

  // Admit profiles and additions before the single whole-reference draw.
  const figures: Partial<
    Record<
      Cohort,
      Readonly<
        Partial<Record<AutoMovieArchetypeQuadrupedBody.Dimension, number>>
      >
    >
  > = {};
  const prepared: Map<Cohort, ICreateCohortQuadrupedPrepared> = new Map();
  for (const key of candidates) {
    const reference: ICreateCohortQuadrupedReference | undefined =
      props.references[key];
    if (reference === undefined) {
      errors.push(createArchetypeError({
        kind: "parameter",
        archetype: props.kind,
        axis: "cohort",
        value: key,
        feasible: { kind: "alternatives", values: props.names },
        reason: "the catalogue key has no complete reference record",
        fix: "supply the reference's complete source vector before selecting it",
      }));
      continue;
    }
    const height: boolean = positive("withersHeight", reference.withers, "m");
    const girth: boolean = positive("girth", reference.girth, "m");
    if (props.params.mass === undefined) positive("mass", reference.mass, "kg");
    if (!height || !girth) continue;
    figures[key] = {
      withersHeight: reference.withers,
      girth: reference.girth,
      ...(props.params.mass === undefined && reference.mass !== undefined
        ? { mass: reference.mass }
        : {}),
    };
    const body: AutoMovieArchetypeQuadrupedBody.IBody = props.body(key);
    const rig: AutoMovieArchetypeQuadrupedBody.IRig =
      rigQuadrupedBodyArchetype(body, {
        withersHeight: reference.withers,
        girth: reference.girth,
      });
    const equipment: IAutoMovieArchetypeError[] = [];
    const fitted: ReturnType<typeof prepareQuadrupedLeadPlan> | undefined =
      props.params.lead === undefined
        ? undefined
        : prepareQuadrupedLeadPlan(rig, props.params.lead, props.kind);
    warnings.push(...(fitted?.warnings ?? []));
    if (fitted?.success === false) equipment.push(...fitted.errors);
    const lead: IQuadrupedLeadPlan | undefined = fitted?.value ?? undefined;
    const addition: CreateCohortQuadrupedAddition | undefined = props.prepare?.(rig, key, equipment);
    for (const error of equipment)
      if (!errors.some((retained: IAutoMovieArchetypeError): boolean => retained.axis === error.axis))
        errors.push(
          supplied !== undefined || candidates.length === 1
            ? error
            : createArchetypeError({
                kind: error.kind,
                archetype: error.archetype,
                axis: error.axis,
                value: error.value,
                feasible: null,
                reason: `${error.reason}; equipment without a fixed reference must fit the complete catalogue, including ${key}`,
                fix: `${error.fix}; or select an explicit cohort and size equipment for it`,
              }),
        );
    prepared.set(key, { body, rig, lead, addition });
  }
  if (errors.length > 0)
    return { ...refusedArchetypeConstruction(errors, (path: string): string => {
      if (path.startsWith("collar.")) return `lead.${path.slice("collar.".length)}`;
      if (path.startsWith("yoke.") || path.startsWith("pack.")) return `equipment.${path}`;
      return path;
    }), warnings };

  const models: Partial<
    Record<
      Cohort,
      Readonly<
        Partial<Record<AutoMovieArchetypeQuadrupedBody.Dimension, number>>
      >
    >
  > = {};
  for (const key of fixed === undefined ? props.choices : [fixed]) {
    const row:
      | Readonly<
          Partial<Record<AutoMovieArchetypeQuadrupedBody.Dimension, number>>
        >
      | undefined = figures[key];
    if (row === undefined)
      throw new RangeError(`The reference ${key} was not prepared`);
    models[key] = row;
  }
  const selected: Cohort | undefined = draw.model("cohort", fixed, models).name;
  if (selected === undefined)
    return { ...refusedArchetypeConstruction([createArchetypeError({
      kind: "parameter",
      archetype: props.kind,
      axis: "cohort",
      value: null,
      feasible: { kind: "alternatives", values: props.names },
      reason: "a whole-reference catalogue must have an eligible choice",
      fix: "supply a supported reference or a nonempty authored catalogue palette",
    })]), warnings };
  const actual: ICreateCohortQuadrupedPrepared | undefined = prepared.get(
    selected,
  );
  if (actual === undefined)
    throw new RangeError(`The selected reference ${selected} was not prepared`);

  if (props.params.mass !== undefined) draw.derive("mass", props.params.mass);
  const data: AutoMovieArchetype<CreateCohortQuadrupedAffordance, AutoMovieArchetypeQuadrupedBody.Dimension> =
    QuadrupedAnimal<CreateCohortQuadrupedAffordance>({
    kind: props.kind,
    id: props.params.id,
    name: props.name(selected),
    draw,
    body: actual.body,
    rig: actual.rig,
    add: (
      builder: AutoMovieArchetypeBuilder<
        CreateCohortQuadrupedAffordance,
        AutoMovieArchetypeQuadrupedBody.Dimension
      >,
    ): void => {
      actual.addition?.(builder);
      if (actual.lead !== undefined)
        emitQuadrupedLeadPlan(actual.lead, builder, "lead");
    },
  });
  return { success: true, value: data, warnings };

  /**
   * Keep both source figures and complete authored mass inside their physical
   * numeric domain.
   */
  function positive(
    axis: string,
    value: number | undefined,
    unit: AutoMovieArchetypeBandUnit,
  ): boolean {
    if (value !== undefined && value > 0) return true;
    if (!errors.some((error) => error.axis === axis))
      errors.push(createArchetypeError({
        kind: "parameter",
        archetype: props.kind,
        axis,
        value,
        feasible: { kind: "range", minimum: 0, maximum: null, unit, open: "minimum" },
        reason:
          "the selected reference dimension or complete model mass must be positive",
        fix: "supply a positive physical value; an unknown source mass requires authored complete kilograms",
      }));
    return false;
  }
}
