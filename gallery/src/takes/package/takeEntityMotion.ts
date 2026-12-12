import type { IAutoMovieModelPart, IAutoMovieError, IAutoMovieRenderSoftPropFrame, IAutoMovieResult, IAutoMovieRigidTransform, IAutoMovieVector3 } from "@automovie/interface";
import { AutoMovieHumanCanonicalBody } from "@automovie/human";
import { AutoMovieRenderFrameGrid } from "@automovie/render";
import { playgroundClothExchange } from "../../playground/package/playgroundClothExchange";
import { PlaygroundConstraintRefusal } from "../../playground/package/PlaygroundConstraintRefusal";
import { playgroundEntityGroupLaw } from "../../playground/package/playgroundEntityGroupLaw";
import { playgroundEntityLaw } from "../../playground/package/playgroundEntityLaw";
import { playgroundFracture } from "../../playground/package/playgroundFracture";
import { playgroundWaterLaw } from "../../playground/package/playgroundWaterLaw";
import type { IPlaygroundComposition } from "../../playground/structures/IPlaygroundComposition";
import type { IPlaygroundTimeline } from "../../playground/structures/IPlaygroundTimeline";
import { SceneTrack } from "../../scenes/SceneTrack";
import { SceneArchetype } from "../../scenes/package/SceneArchetype";
import type { ITake } from "../structures/ITake";

/** Sample the entity plans on the same clock and track format as a human take. */
export function takeEntityMotion(
  composition: IPlaygroundComposition,
  motion: IPlaygroundComposition.IEntityMotion,
  fps: number,
  rootId: string,
  preview: boolean,
  observe?: (prepared: number, sampled: number, packed: number) => void,
): IAutoMovieResult<ITake, IAutoMovieError, ITake | null> {
  const started: number = observe === undefined ? 0 : performance.now();
  const errors: IAutoMovieError[] = [];
  const warnings: IAutoMovieError[] = [];
  if (composition.performers.length > 0 || composition.mutuals.length > 0)
    errors.push(PlaygroundConstraintRefusal.finding(
      "composition", "performers", composition.performers.map(({ subject }) => subject),
      "An entity study cannot contain a human chain.",
      "Place human chains in a separate composition.",
    ));
  if (composition.water !== undefined)
    errors.push(PlaygroundConstraintRefusal.finding(
      "composition", "water", composition.water,
      "An entity study declares its water with its entity laws.",
      "Move the water law into entityMotion.water.",
    ));
  if (!(motion.end > 0 && motion.end < Infinity))
    return { success: false, value: null, errors: [...errors, PlaygroundConstraintRefusal.finding(
      "composition", "entityMotion.end", motion.end,
      "An entity study needs a finite positive end.",
      "Set a finite positive study duration in seconds.",
    )] };
  if (motion.laws.length === 0 && (motion.groups?.length ?? 0) === 0 &&
      (motion.water?.length ?? 0) === 0 && motion.cloth === undefined)
    errors.push(PlaygroundConstraintRefusal.finding(
      "composition", "entityMotion.laws", motion.laws,
      "An entity study needs at least one law.",
      "Supply an entity, group, water or cloth law.",
    ));

  const placed = new Map<string, IPlaygroundComposition.IObject>();
  const duplicates = new Set<string>();
  for (const object of composition.objects ?? []) {
    if (!placed.has(object.subject)) placed.set(object.subject, object);
    else if (!duplicates.has(object.subject)) {
      duplicates.add(object.subject);
      errors.push(PlaygroundConstraintRefusal.finding(
        object.subject, "objects.subject", object.subject,
        "Each entity study object needs a unique subject.",
        "Give each object a distinct subject.",
      ));
    }
  }
  const plans: Map<string, playgroundEntityLaw.IPlan> = new Map();
  const admitted = new Map<string, IPlacedEntity>();
  for (const [subject, object] of placed) {
    if (duplicates.has(subject)) continue;
    const built = PlaygroundConstraintRefusal.located(SceneArchetype.prepare(object), subject);
    warnings.push(...(built.warnings ?? []));
    if (built.success) admitted.set(subject, { object, model: built.value });
    else errors.push(...built.errors);
  }
  const objects = [...admitted.values()].map(({ object }) => object);
  const objectIndices = new Map(objects.map(({ subject }, index) => [subject, index]));
  const tracks: IPlaygroundTimeline.ITrack[] = [];
  const fractures: ITake.IFracture[] = [];
  const displayed = new Set<string>();
  function entityFor(subject: string, path: string): IPlacedEntity | undefined {
    if (!placed.has(subject))
      errors.push(PlaygroundConstraintRefusal.finding(
        subject, path, subject, `No placed entity is named ${subject}.`,
        "Name a placed object in the entity study.",
      ));
    return admitted.get(subject);
  }
  function available(subject: string, path: string): boolean {
    if (!displayed.has(subject)) return true;
    errors.push(PlaygroundConstraintRefusal.finding(
      subject, path, subject, `Entity ${subject} has more than one displayed law.`,
      "Keep one displayed law per subject.",
    ));
    return false;
  }
  function withinStudy(name: string, subject: string, plan: playgroundEntityLaw.IPlan): boolean {
    errors.push(...(plan.errors ?? []));
    warnings.push(...(plan.warnings ?? []));
    if (plan.start < motion.end) return true;
    errors.push(PlaygroundConstraintRefusal.finding(
      subject, "entityMotion.end", plan.start, `${name} starts at or after the end of its study.`,
      "Extend the study or start the law earlier.",
    ));
    return false;
  }
  function register(name: string, subject: string, plan: playgroundEntityLaw.IPlan): void {
    displayed.add(subject);
    plans.set(subject, plan);
    if (plan.unrealized !== true) addTrack(name, subject, plan.start, plan.end, plan.instants);
  }
  function addTrack(
    name: string,
    subject: string,
    start: number,
    end: number,
    instants: playgroundEntityLaw.IPlan["instants"] = [],
  ): void {
    tracks.push({
      subject,
      spans: [{
        name,
        id: name,
        from: start,
        to: Math.min(end, motion.end),
        overlay: false,
        events: instants
          .filter(({ time }): boolean => time >= 0 && time <= motion.end)
          .map(({ name, time }): IPlaygroundTimeline.IEvent => ({ name, seconds: time })),
      }],
    });
  }
  for (const [index, law] of motion.laws.entries()) {
    const path = `entityMotion.laws[${index}].subject`;
    const entity = entityFor(law.subject, path);
    if (entity === undefined || !available(law.subject, path)) continue;
    const { object, model } = entity;
    if (law.name === "AutoMovieMotionProp.fracture") {
      const { plan, fracture } = playgroundFracture(law, object, model, motion.end, composition.seed);
      if (!withinStudy(law.name, law.subject, plan)) continue;
      register(law.name, law.subject, plan);
      if (fracture !== undefined) fractures.push(fracture);
    } else {
      const plan = playgroundEntityLaw(law, object, model, motion.end);
      if (withinStudy(law.name, law.subject, plan)) register(law.name, law.subject, plan);
    }
  }
  for (const [index, law] of (motion.groups ?? []).entries()) {
    const inputs: SceneArchetype.Model[] = [];
    const subjects = new Set<string>();
    for (const [member, subject] of law.subjects.entries()) {
      const path = `entityMotion.groups[${index}].subjects[${member}]`;
      const entity = entityFor(subject, path);
      if (subjects.has(subject)) {
        errors.push(PlaygroundConstraintRefusal.finding(
          subject, path, subject,
          `The group names ${subject} more than once.`,
          "Name each member exactly once.",
        ));
        continue;
      }
      subjects.add(subject);
      if (entity !== undefined && available(subject, path)) inputs.push(entity.model);
    }
    if (inputs.length !== law.subjects.length) continue;
    const preparedGroup = playgroundEntityGroupLaw(law, inputs);
    warnings.push(...(preparedGroup.warnings ?? []));
    if (!preparedGroup.success) errors.push(...preparedGroup.errors);
    if (preparedGroup.value === null) continue;
    const group = preparedGroup.value;
    if (group.length !== law.subjects.length)
      throw new Error(`${law.name} did not prepare one plan per admitted subject`);
    const usable = group.map((plan, member) => plan === null || withinStudy(law.name, law.subjects[member]!, plan));
    if (usable.every(Boolean))
      group.forEach((plan, member) => {
        if (plan !== null) register(law.name, law.subjects[member]!, plan);
      });
  }
  let cloth: NonNullable<ReturnType<typeof playgroundClothExchange>["value"]> | undefined;
  if (motion.cloth !== undefined) {
    const { subject, capsule, name, velocity } = motion.cloth;
    const textile = entityFor(subject, "entityMotion.cloth.subject");
    const tip = entityFor(capsule, "entityMotion.cloth.capsule");
    const clothFree = available(subject, "entityMotion.cloth.subject");
    const capsuleFree = available(capsule, "entityMotion.cloth.capsule");
    if (textile !== undefined && tip !== undefined && clothFree && capsuleFree) {
      const setup = playgroundClothExchange(textile, tip, velocity, motion.end);
      warnings.push(...(setup.warnings ?? []));
      if (!setup.success) errors.push(...setup.errors);
      if (setup.value !== null && withinStudy(name, capsule, setup.value.prop)) {
        cloth = setup.value;
        displayed.add(subject);
        register(name, capsule, cloth.prop);
        addTrack(name, subject, cloth.prop.start, cloth.prop.end);
      }
    }
  }
  const waterReaders: IWaterReader[] = [];
  for (const [index, law] of (motion.water ?? []).entries()) {
    const path = `entityMotion.water[${index}]`;
    const pool = entityFor(law.subject, `${path}.subject`);
    if (pool === undefined || !available(law.subject, `${path}.subject`)) continue;
    if (law.name !== "AutoMovieMotionSail.prepareWake") {
      const water = playgroundWaterLaw(law, pool.object, motion.end, undefined, undefined, pool.model);
      warnings.push(...(water.warnings ?? []));
      if (water.success) {
        waterReaders.push({ read: water.value, name: law.name });
        displayed.add(law.subject);
      } else errors.push(...water.errors);
      continue;
    }
    const member = entityFor(law.params.hull, `${path}.params.hull`);
    if (member === undefined) continue;
    const hull = member.object;
    const length: number | undefined = member.model.dimensions.length;
    const plane = motion.laws.find((candidate) => candidate.subject === hull.subject);
    const hullPlan = plans.get(hull.subject);
    if (plane?.name !== "AutoMovieMotionSail.plane" || plane.params.speed !== law.params.speed ||
        hull.rotation !== undefined || length === undefined || hullPlan === undefined) {
      errors.push(PlaygroundConstraintRefusal.finding(
        law.subject, "water.wake", law.params,
        "A straight-run wake needs a planing hull at the declared speed and heading.",
        "Use the placed hull and speed of an admitted straight planing law.",
      ));
      continue;
    }

    if ((hullPlan.errors?.length ?? 0) > 0) continue;
    const water = playgroundWaterLaw(law, pool.object, motion.end, { length, heading: hull.yaw }, undefined, pool.model);
    warnings.push(...(water.warnings ?? []));
    if (water.success) {
      waterReaders.push({ read: water.value, name: law.name, hull: objectIndices.get(hull.subject)! });
      displayed.add(law.subject);
    } else errors.push(...water.errors);
  }
  if (errors.length > 0 && (!preview || objects.length === 0))
    return { success: false, value: null, errors, warnings };

  const readers: ((seconds: number) => SceneTrack.IPlacement[])[] = objects.map((object) => {
    const plan: playgroundEntityLaw.IPlan | undefined = plans.get(object.subject);
    if (plan === undefined) {
      const frame: SceneTrack.IPlacement = place(rootId, playgroundEntityLaw.placement(object));
      return (): SceneTrack.IPlacement[] => [frame];
    }
    return (seconds: number): SceneTrack.IPlacement[] => {
      const state: playgroundEntityLaw.ISample = plan.at(seconds);
      return [
        place(rootId, state.root),
        ...state.parts.map((part: IAutoMovieModelPart): SceneTrack.IPlacement =>
          place(SceneTrack.PROP_PART + part.id, part.transform === null ? IDENTITY : {
            position: part.transform.translation,
            rotation: part.transform.rotation,
          }),
        ),
      ];
    };
  });
  const count: number = AutoMovieRenderFrameGrid.last(motion.end, fps) + 1;
  const prepared: number = observe === undefined ? 0 : performance.now();
  const seconds: number[] = Array.from({ length: count }, (_, index) =>
    AutoMovieRenderFrameGrid.time(index, motion.end, fps),
  );
  const frames: SceneTrack.IPlacement[][][] = seconds.map((time) =>
    readers.map((read) => read(time)),
  );
  const props = objects.map(({ subject }) => subject);
  const orders: string[][] = frames[0]!.map((group) => group.map(({ bone }) => bone));
  const packStarted = observe === undefined ? 0 : performance.now();
  const packed = SceneTrack.encode(frames, orders, { subjects: props, time: (frame) => seconds[frame]! });
  const packedMs = observe === undefined ? 0 : performance.now() - packStarted;
  if (!packed.success) errors.push(...packed.errors);
  if (packed.value === null || (!preview && !packed.success))
    return { success: false, value: null, errors, warnings };
  const end = seconds[packed.value.frames - 1]!;
  const visibleTimes = packed.success ? seconds : seconds.slice(0, packed.value.frames);
  const visibleFrames = packed.success ? frames : frames.slice(0, packed.value.frames);
  const water: ITake.IWater[] = [];
  for (const { read, name, hull } of waterReaders) {
    const sampled = read(
      visibleTimes,
      hull === undefined ? undefined : visibleFrames.map((frame): IAutoMovieVector3 => frame[hull]![0]!.position),
    );
    warnings.push(...(sampled.warnings ?? []));
    if (sampled.success) addTrack(name, sampled.value.subject, 0, end);
    else errors.push(...sampled.errors);
    water.push(sampled.value);
  }
  if (errors.length > 0 && !preview)
    return { success: false, value: null, errors, warnings };
  let fabric: ITake.ICloth | undefined;
  if (cloth !== undefined) {
    const first: IAutoMovieRenderSoftPropFrame = cloth.at(visibleTimes[0]!);
    const { indices, uvs } = first.surface.mesh;
    fabric = {
      subject: first.subject,
      status: first.status,
      topology: { indices, uvs },
      frames: visibleTimes.map((time, frame) => {
        const { mesh, ...surface } = frame === 0 ? first.surface : cloth.at(time).surface;
        return { ...surface, mesh: { positions: mesh.positions, normals: mesh.normals } };
      }),
    };
  }
  const sampled: number = observe === undefined ? 0 : performance.now();
  const displayedFractures = fractures.filter((fracture) =>
    "partition" in fracture || ("impact" in fracture ? fracture.impact : fracture.from) <= end,
  );
  const displayedTracks = packed.success ? tracks : tracks.flatMap((track) => {
    const spans = track.spans.filter(({ from }) => from <= end).map((span) => ({
      ...span,
      to: Math.min(span.to, end),
      events: span.events.filter(({ seconds }) => seconds <= end),
    }));
    return spans.length === 0 ? [] : [{ ...track, spans }];
  });
  const take: ITake = {
    duration: end,
    track: {
      fps,
      frames: packed.value.frames,
      duration: end,
      orders,
      values: packed.value.values,
    },
    reflection: [...AutoMovieHumanCanonicalBody.REFLECTION],
    figures: [],
    props,
    ...(water.length === 0 ? {} : { water }),
    ...(fabric === undefined ? {} : { cloth: fabric }),
    ...(displayedFractures.length === 0 ? {} : { fractures: displayedFractures }),
    timeline: { duration: end, tracks: displayedTracks },
    ...(warnings.length === 0 ? {} : { warnings }),
  };
  observe?.(prepared - started, sampled - prepared - packedMs, performance.now() - sampled + packedMs);
  return errors.length === 0
    ? { success: true, value: take, warnings }
    : { success: false, value: take, errors, warnings };
}

/** A placed object paired with the model its producer admitted. */
interface IPlacedEntity {
  object: IPlaygroundComposition.IObject;
  model: SceneArchetype.Model;
}

/** A displayed water reader and the hull sample it may follow. */
interface IWaterReader {
  read: playgroundWaterLaw.Reader;
  name: string;
  hull?: number;
}

const IDENTITY: IAutoMovieRigidTransform = {
  position: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
};

function place(bone: string, frame: IAutoMovieRigidTransform): SceneTrack.IPlacement {
  const { position, rotation } = frame;
  return {
    bone,
    position: { ...position },
    rotation: { ...rotation },
  };
}
