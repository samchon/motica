import assert from "node:assert/strict";
import { test } from "vitest";
import * as motions from "@automovie/motions";
import { ArchetypeRegistry } from "../../archetypes/ArchetypeRegistry";
import { BakedTake } from "../../baked/BakedTake";
import { checkEntityTake } from "../../checks/checkEntityTake";
import { PlaygroundAddress } from "../../playground/PlaygroundAddress";
import { TakeCompute } from "../../takes/package/TakeCompute";
import type { IComputeTakeRequest } from "../../takes/structures/ITakeRequest";
import { SCENES } from "../SCENES";
import { SceneTrack } from "../SceneTrack";
import { SCENES_ENTITY } from "./SCENES_ENTITY";
import { UNSTAGED_ENTITY_LAWS } from "./UNSTAGED_ENTITY_LAWS";

/** The scene catalog covers each public law with a playable composition or a reason. */
test("each public entity and legged law has a composition or a reason", (): void => {
  const staged: Set<string> = new Set();
  for (const scene of SCENES) {
    const motion = scene.composition?.entityMotion;
    for (const law of [...(motion?.laws ?? []), ...(motion?.groups ?? []), ...(motion?.water ?? [])])
      staged.add(law.name);
    if (motion?.cloth !== undefined) staged.add(motion.cloth.name);
    for (const object of scene.composition?.objects ?? []) {
      if (object.trajectory !== undefined)
        staged.add(ArchetypeRegistry.trajectoryExpression(object.producer));
      if (object.sheath !== undefined) staged.add("AutoMovieMotionProp.sheathe");
      if (object.worn !== undefined && "hip" in object.worn && object.worn.hip !== undefined)
        staged.add("AutoMovieMotionProp.hang");
    }
  }
  const entityOwners = Object.entries(motions).filter(([name]) =>
    name.startsWith("AutoMovieMotion") &&
    !name.startsWith("AutoMovieMotionHuman") &&
    name !== "AutoMovieMotionEntityVerdicts",
  );
  const publicLaws: Set<string> = new Set(entityOwners.flatMap(
    ([owner, namespace]) => Object.entries(namespace).flatMap(([member, value]) =>
      typeof value === "function" ? [`${owner}.${member}`] : [],
    ),
  ));
  assert.ok(publicLaws.size > 0, "the SDK exported no entity law");
  const declared: Set<string> = new Set([...staged].filter((name) => name.startsWith("AutoMovieMotion")));
  for (const [name, reason] of Object.entries(UNSTAGED_ENTITY_LAWS)) {
    assert.ok(reason.trim().length > 0, name);
    assert.ok(!declared.has(name), `${name} both plays and has an omission`);
    declared.add(name);
  }
  assert.deepEqual([...declared].sort(), [...publicLaws].sort());
});

/** The compositions survive the share-link format without losing law data. */
test("entity studies stay intact across the playground address", (): void => {
  assert.ok(SCENES_ENTITY.length > 0);
  for (const scene of SCENES_ENTITY) {
    const composition = scene.composition!;
    assert.deepEqual(PlaygroundAddress.decode(PlaygroundAddress.encode(composition)), composition, scene.id);
  }
});

/** The take response carries a positioned SDK refusal through the worker. */
test("a refused stock pose names the placed animal and authored key", (): void => {
  const scene = SCENES_ENTITY.find(({ id }) => id === "entity-quadruped-pose");
  const composition = scene?.composition;
  const motion = composition?.entityMotion;
  const law = motion?.laws[0];
  assert.ok(composition && motion && law?.name === "AutoMovieMotionLegged.pose");
  const dog = composition.objects?.find(({ subject }) => subject === law.subject);
  const first = law.params.keys[0];
  assert.ok(dog && first);
  const subject = "named-dog";
  const response = structuredClone(TakeCompute.answer({
    kind: "take",
    id: 37,
    fps: 12,
    composition: {
      ...composition,
      objects: [{ ...dog, subject }],
      entityMotion: {
        ...motion,
        laws: [{ ...law, subject, params: { ...law.params, keys: [first, first] } }],
      },
    },
  }).response);
  assert.ok(response.kind === "refusal");
  assert.equal(response.id, 37);
  assert.equal(response.refusal.performer, subject);
  assert.equal(response.refusal.axis, "keys[1].time");
  assert.equal(response.refusal.value, 0);
  assert.equal(response.refusal.fix, "Order the posture keys by strictly increasing film seconds.");
  assert.deepEqual(response.refusal.errors?.map(({ domain, kind, location, path }) =>
    ({ domain, kind, location, path }),
  ), [{
    domain: "motion",
    kind: "parameter",
    location: { subject, act: "pose" },
    path: "keys[1].time",
  }]);
});

/** Preserve independent route constraints through the take worker. */
test("a malformed road names its car and both authored constraints", (): void => {
  const scene = SCENES_ENTITY.find(({ id }) => id === "entity-vehicle-drift");
  const composition = scene?.composition;
  const motion = composition?.entityMotion;
  const law = motion?.laws[0];
  assert.ok(composition && motion && law?.name === "AutoMovieMotionVehicle.drift");
  const { response } = TakeCompute.answer({
    kind: "take",
    id: 38,
    fps: 12,
    composition: {
      ...composition,
      entityMotion: {
        ...motion,
        laws: [{
          ...law,
          params: {
            ...law.params,
            trajectory: { ...law.params.trajectory, legs: [], cruise: 0 },
          },
        }],
      },
    },
  });
  assert.ok(response.kind === "refusal");
  assert.equal(response.refusal.performer, law.subject);
  assert.equal(response.refusal.axis, "$input.trajectory.legs");
  assert.deepEqual(
    response.refusal.errors?.map(({ domain, path, value }) => [domain, path, value]),
    [
      ["constraint", "$input.trajectory.legs", 0],
      ["constraint", "$input.trajectory.cruise", 0],
    ],
  );
});

test("a missing model and subject preserve an independent road take", (): void => {
  const composition = SCENES_ENTITY.find(({ id }) => id === "entity-vehicle-drift")?.composition;
  const motion = composition?.entityMotion;
  const law = motion?.laws[0];
  const car = composition?.objects?.find(({ subject }) => subject === law?.subject);
  assert(composition && motion && car && law?.name === "AutoMovieMotionVehicle.drift");
  const broken = "missing-producer-prop";
  const absent = "absent-car";
  const original = TakeCompute.answer({ kind: "take", id: 40, fps: 12, composition }).response;
  assert(original.kind === "take");
  const request: IComputeTakeRequest = {
    kind: "take",
    id: 41,
    fps: 12,
    composition: {
      ...composition,
      objects: [car, { ...car, subject: broken, producer: "unpublished-vehicle-producer" }],
      entityMotion: { ...motion, laws: [law, { ...law, subject: broken }, { ...law, subject: absent }] },
    },
  };
  const strict = TakeCompute.answer(request).response;
  const { response: preview, transfer } = TakeCompute.answer({ ...request, preview: true });
  assert(strict.kind === "refusal" && strict.value === null);
  assert(preview.kind === "refusal" && preview.value !== null);
  assert.deepEqual(preview.refusal, strict.refusal);
  assert.deepEqual(preview.refusal.errors?.map(({ path, location }) => [path, location?.subject]), [
    ["producer", broken],
    ["entityMotion.laws[2].subject", absent],
  ]);
  assert.deepEqual(preview.value.props, [car.subject]);
  assert.deepEqual(SceneTrack.sample(preview.value.track, 1)[0], SceneTrack.sample(original.take.track, 1)[0]);
  assert.deepEqual(preview.value.timeline, original.take.timeline);
  assert.deepEqual(transfer, [preview.value.track.values.buffer]);
});

/** Authoring still draws the certified first flight leg and reports its stop. */
test("a refused aircraft course plays its reachable prefix only in preview", (): void => {
  const composition = SCENES_ENTITY.find(({ id }) => id === "entity-aircraft-climb")?.composition;
  const law = composition?.entityMotion?.laws[0];
  assert(composition && law?.name === "AutoMovieMotionAircraft.flight");
  const request: IComputeTakeRequest = {
    kind: "take",
    id: 39,
    fps: 12,
    composition: {
      ...composition,
      entityMotion: {
        end: 3,
        laws: [{
          ...law,
          params: {
            ...law.params,
            course: {
              start: { time: 0, position: { x: 0, y: 2, z: 0 }, heading: 0, climb: 0, speed: 4 },
              legs: [
                { type: "climb", length: 8, angle: 0, speed: 4 },
                { type: "climb", length: 1, angle: 0, speed: 100 },
              ],
              acceleration: 2,
              deceleration: 2,
            },
          },
        }],
      },
    },
  };
  const strict = TakeCompute.answer(request).response;
  const { response: preview, transfer } = TakeCompute.answer({ ...request, preview: true });
  assert(strict.kind === "refusal" && strict.value === null);
  assert(preview.kind === "refusal" && preview.value !== null);
  assert.deepEqual(preview.refusal, strict.refusal);
  const [finding] = preview.refusal.errors ?? [];
  assert.equal(finding?.path, "$input.course.legs[1].speed");
  assert.deepEqual(finding?.location?.point, { x: 0, y: 2, z: 8 });
  const track = preview.value.track;
  assert.equal(SceneTrack.sample(track, 1)[0]![0]!.position.z, 4);
  assert.equal(SceneTrack.sample(track, 2.5)[0]![0]!.position.z, 8);
  assert.deepEqual(transfer, [track.values.buffer]);
});

test("a position beyond the track's storage range trims the displayed take", (): void => {
  const composition = SCENES_ENTITY.find(({ id }) => id === "entity-aircraft-climb")?.composition;
  const law = composition?.entityMotion?.laws[0];
  assert(composition && law?.name === "AutoMovieMotionAircraft.flight");
  const startZ = 2_147_483;
  const request: IComputeTakeRequest = {
    kind: "take",
    id: 42,
    fps: 12,
    composition: {
      ...composition,
      entityMotion: {
        end: 2,
        laws: [{
          ...law,
          params: {
            ...law.params,
            course: {
              start: { time: 0, position: { x: 0, y: 2, z: startZ }, heading: 0, climb: 0, speed: 4 },
              legs: [{ type: "climb", length: 8, angle: 0, speed: 4 }],
              acceleration: 2,
              deceleration: 2,
            },
          },
        }],
      },
    },
  };
  const strict = TakeCompute.answer(request).response;
  const { response: preview, transfer } = TakeCompute.answer({ ...request, preview: true });
  assert(strict.kind === "refusal" && strict.value === null);
  assert(preview.kind === "refusal" && preview.value !== null);
  assert.deepEqual(preview.refusal, strict.refusal);
  const [finding] = preview.refusal.errors ?? [];
  assert.equal(finding?.path, "track.frames[2].groups[0].frame.position.z");
  assert.equal(finding?.location?.subject, law.subject);
  assert.equal(finding?.location?.filmTime, 2 / 12);
  const { duration, track, timeline } = preview.value;
  assert.equal(duration, 1 / 12);
  assert.equal(timeline.duration, duration);
  assert.equal(timeline.tracks[0]?.spans[0]?.to, duration);
  assert.equal(track.duration, duration);
  assert.equal(track.frames, 2);
  assert.equal(SceneTrack.sample(track, duration)[0]?.[0]?.position.z, startZ + 0.333);
  assert.deepEqual(transfer, [track.values.buffer]);
});

/** Each prepared composition can be sampled through the actual take entry point. */
test("the stock entity studies produce moving prop tracks", (): void => {
  const failures: string[] = [];
  for (const scene of SCENES_ENTITY) {
    const composition = scene.composition!;
    try {
      const motion = composition.entityMotion;
      assert.ok(motion, "the study declares its entity motion");
      const take = TakeCompute.take(composition, 12);
      if (!("track" in take)) {
        failures.push(`${scene.id}: ${JSON.stringify(take)}`);
        continue;
      }
      assert.equal(take.track.fps, 12);
      const baked = BakedTake.decode(BakedTake.encode(take));
      assert.deepEqual(baked.figures, [], "an entity take has no human figure group");
      checkEntityTake(motion, take, baked);
    } catch (error: unknown) {
      failures.push(`${scene.id}: ${String(error)}`);
    }
  }
  assert.deepEqual(failures, []);
}, 60_000);
