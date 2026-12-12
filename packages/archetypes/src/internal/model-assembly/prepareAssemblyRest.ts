import type {
  AutoMovieAcousticMaterial,
  IAutoMovieAffordance,
  IAutoMovieArchetypeError,
  IAutoMovieMaterial,
  IAutoMovieModelPart,
  IAutoMovieResult,
  IAutoMovieTransform,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeAssembly } from "../../core/AutoMovieArchetypeAssembly";
import type { AutoMovieArchetypeConvexCell } from "../../core/AutoMovieArchetypeConvexCell";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeFriction } from "../../core/AutoMovieArchetypeFriction";
import { AutoMovieArchetypeMass } from "../../core/AutoMovieArchetypeMass";
import type { AutoMovieArchetypeMaterial } from "../../core/AutoMovieArchetypeMaterial";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import { AutoMovieArchetypeSpan } from "../../core/AutoMovieArchetypeSpan";
import { meanArchetypeMassArithmetic } from "../physical-properties/meanArchetypeMassArithmetic";
import { ownArchetypeRecordKeys } from "../seeded-parameters/ownArchetypeRecordKeys";

/** Combine placed member parts, affordances and physical properties into assembly rest data. */
export function prepareAssemblyRest<M extends Readonly<Record<string, AutoMovieArchetypeAssembly.IMember>>>(
  archetype: string,
  id: string,
  name: string,
  members: M,
): AutoMovieArchetype.IAdmission<[
  AutoMovieArchetype.IProps<AutoMovieArchetypeAssembly.Ids<M>, never>,
  Partial<Record<AutoMovieArchetypeAssembly.Ids<M>, number>>,
]> {
  const keys: (keyof M & string)[] = ownArchetypeRecordKeys(members);
  function refuse(
    axis: string,
    value: unknown,
    reason: string,
    fix: string,
  ): IAutoMovieResult.IFailure<null, IAutoMovieArchetypeError> {
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype: archetype,
      axis,
      value,
      feasible: null,
      reason,
      fix,
    });
  }
  if (keys.length === 0)
    return refuse("members", 0, "an assembly needs a member", "give it a member");

  const parts: IAutoMovieModelPart[] = [];
  const cells: Map<string, AutoMovieArchetypeConvexCell.ICell> = new Map();
  const affordances: (IAutoMovieAffordance & {
    id: AutoMovieArchetypeAssembly.Ids<M>;
  })[] = [];
  const materials: Map<string, IAutoMovieMaterial> = new Map();
  const spans: AutoMovieArchetypeSpan.ISpan[] = [];
  const placed: AutoMovieArchetypeMass.IPlaced[] = [];
  const state: Partial<Record<AutoMovieArchetypeAssembly.Ids<M>, number>> =
    {};
  let friction: number[] | null = [];
  let kinetic: number[] | null = [];
  let material: AutoMovieArchetypeMaterial.Kind | null | undefined;
  let restitution: number | null | undefined;
  const heaviest: IAssemblyAcoustic = {
    mass: -Infinity,
    acoustic: undefined,
  };
  const surfaces: Record<string, AutoMovieArchetypeFriction.Material> = {};
  // One member at a time, through its own key, so the key and its ids stay
  // correlated in `Ids<M>`.
  function absorb<K extends keyof M & string>(key: K): AutoMovieArchetype.IAdmission<null> {
    const member: M[K] = members[key];
    const placement: IAutoMovieTransform = member.placement;
    if (key.length === 0 || key.includes("/"))
      return refuse(
        `members.${key}`,
        key,
        "a member's key names it before a `/` in every id it gives",
        "give the member a nonempty key without `/`",
      );
    if (
      [placement.scale.x, placement.scale.y, placement.scale.z].some(
        (s: number): boolean => s !== 1,
      )
    )
      return refuse(
        `members.${key}.placement.scale`,
        placement.scale,
        "a member is placed rigidly",
        "place the member with unit scale",
      );

    // The member at rest, every id prefixed and every frame placed.
    const posed: ReturnType<typeof member.archetype.articulate> = member.archetype.articulate({});
    if (!posed.success) return { ...posed, value: null };
    const rest: AutoMovieArchetype = posed.value;
    const memberCells: AutoMovieArchetypeConvexCell.Table = rest.convexCells;
    function prefix<Own extends string>(own: Own): `${K}/${Own}` {
      return `${key}/${own}`;
    }
    function end(
      e: AutoMovieArchetypeSpan.IEnd,
    ): AutoMovieArchetypeSpan.IEnd {
      return e.affordance !== undefined
        ? { type: "affordance", affordance: prefix(e.affordance) }
        : { type: "part", part: prefix(e.part), at: e.at };
    }
    for (const part of rest.parts) {
      const cell: AutoMovieArchetypeConvexCell.ICell | undefined =
        memberCells.get(part.id);
      if (cell !== undefined) cells.set(prefix(part.id), cell);
      const surface: AutoMovieArchetypeFriction.Material | null =
        rest.surface(part.id);
      if (surface !== null) surfaces[prefix(part.id)] = surface;
      parts.push({
        ...part,
        id: prefix(part.id),
        transform: AutoMovieArchetypeFrame.compose(
          placement,
          part.transform ??
            AutoMovieArchetypeFrame.upright({ x: 0, y: 0, z: 0 }),
        ),
      });
    }
    for (const [at, affordance] of rest.affordances.entries())
      affordances.push({
        ...affordance,
        id: prefix(member.archetype.affordances[at]!.id),
        frame: AutoMovieArchetypeFrame.compose(placement, affordance.frame),
        ...(affordance.materialPart === undefined
          ? {}
          : { materialPart: prefix(affordance.materialPart) }),
        ...(affordance.parts === undefined
          ? {}
          : {
              parts: affordance.parts.map((p: string): string => prefix(p)),
            }),
        ...(affordance.rides === undefined
          ? {}
          : { rides: prefix(affordance.rides) }),
        ...(affordance.follows === undefined
          ? {}
          : {
              follows: {
                ...affordance.follows,
                id: prefix(affordance.follows.id),
              },
            }),
      });
    for (const material of rest.materials)
      if (!materials.has(material.id)) materials.set(material.id, material);
    for (const span of rest.spans)
      spans.push({
        ...span,
        id: prefix(span.id),
        from: end(span.from),
        to: end(span.to),
      });
    placed.push({ properties: rest.properties, placement });
    if (rest.body.friction === undefined) friction = null;
    else friction?.push(rest.body.friction);
    if (rest.body.kineticFriction === undefined) kinetic = null;
    else kinetic?.push(rest.body.kineticFriction);
    // The heaviest member is what a contact against the whole mostly
    // strikes and what rings longest, so its class speaks for the assembly.
    if (rest.acoustic !== undefined && rest.properties.mass > heaviest.mass) {
      heaviest.mass = rest.properties.mass;
      heaviest.acoustic = rest.acoustic;
    }
    if (material === undefined) {
      material = rest.physicalMaterial;
      restitution = rest.body.restitution ?? null;
    } else {
      if (material !== rest.physicalMaterial) material = null;
      if (
        material === null ||
        restitution === null ||
        rest.body.restitution === undefined ||
        restitution !== rest.body.restitution
      )
        restitution = null;
    }
    // A member's state record is keyed by the archetype's own affordance id,
    // the same `Id` its `affordances` carry, so every configured entry is
    // found by walking the affordances.
    for (const named of member.archetype.affordances) {
      const travel: number | undefined = member.archetype.state[named.id];
      if (travel !== undefined) state[prefix(named.id)] = travel;
    }
    return { success: true, value: null, ...(posed.warnings === undefined ? {} : { warnings: posed.warnings }) };
  }
  const warnings: IAutoMovieArchetypeError[] = [];
  for (const key of keys) {
    const result: ReturnType<typeof absorb> = absorb(key);
    warnings.push(...(result.warnings ?? []));
    if (!result.success) return { ...result, warnings };
  }
  const properties: AutoMovieArchetypeMass.IProperties =
    AutoMovieArchetypeMass.combine(placed);
  const weights: number[] = placed.map(
    (member: AutoMovieArchetypeMass.IPlaced): number =>
      member.properties.mass,
  );
  let frictionValue: number | null =
    friction === null ? null : meanArchetypeMassArithmetic(friction, weights);
  let kineticValue: number | null =
    kinetic === null ? null : meanArchetypeMassArithmetic(kinetic, weights);
  if (
    friction !== null &&
    kinetic !== null &&
    frictionValue !== null &&
    kineticValue !== null &&
    kineticValue > frictionValue
  ) {
    frictionValue = meanArchetypeMassArithmetic(friction, weights, true);
    kineticValue = meanArchetypeMassArithmetic(kinetic, weights, true);
  }
  return { success: true, ...(warnings.length === 0 ? {} : { warnings }), value: [
    {
      archetype: archetype,
      id,
      name,
      parts,
      cells,
      affordances,
      materials: [...materials.values()],
      properties,
      friction: frictionValue,
      kineticFriction: kineticValue,
      surfaces,
      material: material ?? null,
      ...(heaviest.acoustic === undefined
        ? {}
        : { acoustic: heaviest.acoustic }),
      restitution: restitution ?? null,
      // An assembly is no launched body: no member's flight data speaks for the whole.
      drag: null,
      contact: null,
      // An assembly does not break as one: a member that breaks is broken on its own.
      fractures: [],
      masses: {},
      dimensions: {},
      provenance: { bands: {}, models: {}, figures: {}, units: {} },
      spans,
    },
    state,
  ] };
}

/**
 * The heaviest member that declares an acoustic class, found while absorbing.
 */
interface IAssemblyAcoustic {
  /**
   * Its rest mass in kilograms; -Infinity before any member declares a class.
   */
  mass: number;

  /**
   * Its class, undefined before any member declares one.
   */
  acoustic: AutoMovieAcousticMaterial | undefined;
}
