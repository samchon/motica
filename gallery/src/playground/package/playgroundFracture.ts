import {
  AutoMovieEngineEntity,
  AutoMovieEngineRandom,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  IAutoMovieError,
  IAutoMovieModelPart,
  IAutoMovieMotionEntityPlan,
  IAutoMovieRigidTransform,
} from "@automovie/interface";
import { AutoMovieMotionProp } from "@automovie/motions";

import type { SceneArchetype } from "../../scenes/package/SceneArchetype";
import type { ITake } from "../../takes/structures/ITake";
import type { IPlaygroundComposition } from "../structures/IPlaygroundComposition";
import type { IPlaygroundEntityLaw } from "../structures/IPlaygroundEntityLaw";
import { playgroundEntityLaw } from "./playgroundEntityLaw";

type Law = Extract<IPlaygroundEntityLaw, IFractureName>;

/** Prepare a scenic drop, switching to the native fracture at its level support. */
export function playgroundFracture(
  law: Law,
  object: IPlaygroundComposition.IObject,
  model: SceneArchetype.Model,
  end: number,
  seed: string,
): IPreparedFracture {
  const { geometry, release, floor, friction, velocities, variation } = law.params;
  const initial = playgroundEntityLaw.placement(object);
  const entity = { ...AutoMovieEngineEntity.fromModel(model), id: object.subject };
  const errors: IAutoMovieError[] = [];
  const warnings: IAutoMovieError[] = [];
  function context<Finding extends IAutoMovieError>(error: Finding): Finding {
    const location = { point: initial.position, ...error.location, subject: error.location?.subject ?? object.subject };
    return error.domain === "motion"
      ? { ...error, performer: object.subject, location }
      : { ...error, location };
  }
  const source: IAutoMovieMotionEntityPlan = {
    entity, start: 0, end, cycles: [], instants: [],
    pose: () => ({ root: initial, links: {}, travels: {} }),
    rate: () => null,
  };
  const split = AutoMovieMotionProp.fracture({ source, time: release, geometry });
  for (const warning of split.warnings ?? []) warnings.push(context(warning));
  if (!split.success) {
    errors.push(...split.errors.map(context));
    const partition = split.value;
    if (partition === null) return { plan: intact(() => initial) };
    return {
      plan: intact(() => partition.frame),
      fracture: {
        subject: object.subject,
        partition: true,
        parts: partition.shards.map(displayPart),
      },
    };
  }
  const fall = AutoMovieMotionProp.fractureSettle({ source: split.value, end, floor });
  for (const warning of fall.warnings ?? []) warnings.push(context(warning));
  const intactFrame = (time: number): IAutoMovieRigidTransform =>
    fall.value?.at(time)?.[0]?.frame ?? initial;
  if (!fall.success) errors.push(...fall.errors.map(context));
  if (fall.value === null) return { plan: intact(intactFrame) };
  if (!fall.success) return preview(fall.value);
  const landed: AutoMovieMotionProp.IFractureSettlePlan = fall.value;
  const impact: number = landed.contacts[0]!.time;
  const pieces: readonly AutoMovieMotionProp.IFracturePiecePlacement[] = landed.at(impact)!;
  if (
    velocities.length !== pieces.length ||
    !landed.contacts.every(({ time }) => time === impact) ||
    !(release < impact && impact < end) || variation < 0 || variation >= 1
  ) {
    errors.push({
      domain: "motion",
      kind: "parameter",
      severity: "error",
      performer: object.subject,
      act: law.name,
      instance: 0,
      axis: "geometry",
      path: "$input.geometry",
      value: pieces.length,
      feasible: null,
      expected: "one level contact and one surface slide per shard",
      reason: "The staged shell requires a common landing before the separate slides.",
      fix: "Use a level carton with full-height shards, one velocity per site, and variation below one.",
      location: { point: intactFrame(impact).position, filmTime: impact, subject: object.subject },
    });
    return preview(landed);
  }
  const root = intactFrame(impact);
  const relative = AutoMovieEngineRigidTransform.prepareRelative(root);
  const random = AutoMovieEngineRandom.createRandom(
    AutoMovieEngineRandom.deriveSeed(seed, object.subject, law.name),
  );
  const surface = {
    point: { x: root.position.x, y: floor, z: root.position.z },
    normal: { x: 0, y: 1, z: 0 },
    friction,
    resistance: 0,
  };
  const shards = pieces.map(({ shard, frame }, index) => {
    const { x, z } = velocities[index]!;
    const speed = 1 + (2 * random.float(shard.site) - 1) * variation;
    const slide = AutoMovieMotionProp.slide({
      entity,
      motion: {
        from: frame, velocity: { x: x * speed, y: 0, z: z * speed },
        surface, start: impact, end,
      },
    });
    for (const warning of slide.warnings ?? []) warnings.push(context(warning));
    if (!slide.success) errors.push(...slide.errors.map(context));
    return {
      part: displayPart(shard),
      read: (time: number) => relative(slide.value?.pose(time).root ?? frame),
      instants: slide.value?.instants ?? [],
    };
  });
  const parts = shards.map(({ part }) => part);
  return {
    fracture: { subject: object.subject, impact, parts },
    plan: {
      start: 0,
      end,
      instants: [
        { name: "release", time: release },
        { name: "fracture", time: impact },
        ...shards.flatMap(({ instants }, index) =>
          instants.filter(({ name }) => name === "rest")
            .map(({ time }) => ({ name: `shardRest${index + 1}`, time }))),
      ].sort((a, b) => a.time - b.time),
      errors, warnings,
      at: (time) => ({
        root: time < impact ? intactFrame(time) : root,
        parts: shards.map(({ part, read }): IAutoMovieModelPart => {
          if (time < impact) return part;
          const { position: translation, rotation } = read(time);
          return { ...part, transform: { translation, rotation, scale: { x: 1, y: 1, z: 1 } } };
        }),
      }),
    },
  };

  /** Show native fragment poses without claiming that the common impact occurred. */
  function preview(landed: AutoMovieMotionProp.IFractureSettlePlan): IPreparedFracture {
    const from: number = landed.instant.time;
    const fragments: readonly AutoMovieMotionProp.IFracturePiecePlacement[] | null = landed.at(from);
    if (fragments === null || fragments.length === 0) return { plan: intact(intactFrame) };
    const parts: IAutoMovieModelPart[] = fragments.map(({ shard }) => displayPart(shard));
    const relative = AutoMovieEngineRigidTransform.prepareRelative(initial);
    return {
      fracture: { subject: object.subject, from, parts },
      plan: {
        start: 0,
        end,
        instants: landed.contacts,
        errors,
        warnings,
        at: (time: number): playgroundEntityLaw.ISample => {
          const sample: readonly AutoMovieMotionProp.IFracturePiecePlacement[] | null = landed.at(time);
          return {
            root: initial,
            parts: sample === null ? parts : parts.map((part, index): IAutoMovieModelPart => {
              const { position: translation, rotation } = relative(sample[index]!.frame);
              return { ...part, transform: { translation, rotation, scale: { x: 1, y: 1, z: 1 } } };
            }),
          };
        },
      },
    };
  }

  function displayPart(shard: AutoMovieMotionProp.IFracturePiecePlacement["shard"]): IAutoMovieModelPart {
    return {
      id: `fracture-${shard.site}`,
      name: null,
      geometry: { type: "mesh", mesh: shard.mesh },
      material: model.parts[0]?.material ?? null,
      attachedBone: null,
      transform: null,
    };
  }

  /** Keep the available intact drop and its authored failure diagnostics. */
  function intact(at: (time: number) => IAutoMovieRigidTransform): playgroundEntityLaw.IPlan {
    return { start: 0, end, instants: [], unrealized: true, errors, warnings, at: (time) => ({ root: at(time), parts: [] }) };
  }
}

interface IFractureName {
  name: "AutoMovieMotionProp.fracture";
}

interface IPreparedFracture {
  plan: playgroundEntityLaw.IPlan;
  fracture?: ITake.IFracture;
}
