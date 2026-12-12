import { AutoMovieEngineFilmTolerance, AutoMovieEngineVector3 } from "@automovie/engine";
import assert from "node:assert/strict";
import { test } from "vitest";

import { BakedTake } from "../../baked/BakedTake";
import { checkEntityTake } from "../../checks/checkEntityTake";
import { PlaygroundAddress } from "../../playground/PlaygroundAddress";
import { TakeCompute } from "../../takes/package/TakeCompute";
import { SceneTake } from "../SceneTake";
import { SceneTrack } from "../SceneTrack";
import { SceneArchetype } from "../package/SceneArchetype";
import { SCENE_BREAKAWAY } from "./SCENE_BREAKAWAY";

/** The seeded take replaces the intact drop on contact and retains every visible shard. */
test("the intact carton lands, separates and rests on the padded surface", (): void => {
  const composition = SCENE_BREAKAWAY.composition!;
  const motion = composition.entityMotion!;
  const mat = SceneArchetype.model(composition.objects![1]!);
  const surface = mat.affordance("surface").frame.translation.y;
  const width = mat.dimensions.width!;
  const length = mat.dimensions.length!;
  assert.deepEqual(PlaygroundAddress.decode(PlaygroundAddress.encode(composition)), composition);
  const take = TakeCompute.take(composition, 24);
  assert("track" in take);
  const bytes = BakedTake.encode(take);
  const repeated = TakeCompute.take(composition, 24);
  assert("track" in repeated);
  assert.deepEqual(BakedTake.encode(repeated), bytes);
  const baked = BakedTake.decode(bytes);
  checkEntityTake(motion, take, baked);
  const alternate = TakeCompute.take(SceneTake.apply(composition, SCENE_BREAKAWAY.takes[1]!), 24);
  assert("track" in alternate);
  assert.deepEqual(alternate.fractures, take.fractures);
  assert.notDeepEqual(alternate.track.values, take.track.values);

  const [fracture] = baked.fractures!;
  assert(fracture && "impact" in fracture && fracture.parts.length === 4);
  const track = baked.timeline.tracks.find(({ subject }) => subject === fracture.subject);
  const events = track?.spans[0]?.events ?? [];
  assert.equal(events.find(({ name }) => name === "fracture")?.seconds, fracture.impact);
  const release = events.find(({ name }) => name === "release")?.seconds;
  assert(release !== undefined && fracture.impact > release);
  const group = baked.props.indexOf(fracture.subject);
  const start = SceneTrack.sample(baked.track, release)[group]!;
  const stop = SceneTrack.sample(baked.track, baked.duration)[group]!;
  assert(start[0]!.position.y - stop[0]!.position.y > 0.45);
  assert(Math.abs(stop[0]!.position.y - surface) <= AutoMovieEngineFilmTolerance.SITE);
  for (const [index, { id, geometry }] of fracture.parts.entries()) {
    assert(
      geometry?.type === "mesh" && geometry.mesh.indices !== null && geometry.mesh.indices.length > 0,
      `${id} has a nonempty indexed fracture mesh`,
    );
    const posed = stop.find(({ bone }) => bone === SceneTrack.PROP_PART + id);
    assert(posed);
    const { position } = posed;
    assert(AutoMovieEngineVector3.length(position) > AutoMovieEngineFilmTolerance.SITE);
    const rest = events.find(({ name }) => name === `shardRest${index + 1}`)?.seconds;
    assert(rest !== undefined && rest > fracture.impact && rest < baked.duration - 0.1);
    const settled = SceneTrack.sample(baked.track, baked.duration - 0.1)[group]!;
    assert.deepEqual(settled.find(({ bone }) => bone === posed.bone), posed);
    const points = geometry.mesh.positions;
    for (let at = 0; at < points.length; at += 3) {
      assert(Math.abs(position.x + points[at]!) <= width / 2);
      assert(Math.abs(position.z + points[at + 2]!) <= length / 2);
    }
  }
});

/** A bad partition keeps its available intact frame and its original finding. */
test("unusable fracture sites preserve the intact prop only in preview", (): void => {
  const composition = SCENE_BREAKAWAY.composition!;
  const motion = composition.entityMotion!;
  const [law] = motion.laws;
  assert(law?.name === "AutoMovieMotionProp.fracture");
  const site = law.params.geometry.sites[0]!;
  const { response } = TakeCompute.answer({
    kind: "take",
    id: 8,
    fps: 24,
    preview: true,
    composition: {
      ...composition,
      entityMotion: {
        ...motion,
        laws: [{ ...law, params: {
          ...law.params,
          geometry: { ...law.params.geometry, sites: [site, site] },
        } }],
      },
    },
  });
  assert(response.kind === "refusal" && response.value !== null);
  assert(response.value.fractures === undefined);
  assert.equal(response.refusal.performer, law.subject);
  assert.equal(response.refusal.errors?.[0]?.location?.subject, law.subject);
  assert.deepEqual(
    SceneTrack.sample(response.value.track, 0),
    SceneTrack.sample(response.value.track, response.value.duration),
  );
});

test("a refused partition can show its closed shard without a fracture cue", (): void => {
  const composition = SCENE_BREAKAWAY.composition!;
  const motion = composition.entityMotion!;
  const [law] = motion.laws;
  assert(law?.name === "AutoMovieMotionProp.fracture");
  const corners = [0, 1].flatMap((x) =>
    [0, 1].flatMap((y) => [0, 1].map((z) => ({ x, y, z }))),
  );
  const { response } = TakeCompute.answer({
    kind: "take",
    id: 10,
    fps: 24,
    preview: true,
    composition: {
      ...composition,
      entityMotion: {
        ...motion,
        laws: [{ ...law, params: {
          ...law.params,
          geometry: { corners, sites: [
            { x: 0.25, y: 0.125, z: 0.5 },
            { x: 0.5, y: 0.875, z: 0.5 },
          ] },
        } }],
      },
    },
  });
  assert(response.kind === "refusal" && response.value !== null);
  const take = response.value;
  const [fracture] = take.fractures ?? [];
  assert(fracture && "partition" in fracture);
  assert.deepEqual(fracture.parts.map(({ id }) => id), ["fracture-1"]);
  assert.deepEqual(response.refusal.errors?.map(({ domain, path, location }) => [
    domain, path, location?.subject, location?.filmTime,
  ]), [["geometry", "$input.sites[0]", law.subject, law.params.release]]);
  assert(take.timeline.tracks.every(({ subject }) => subject !== law.subject));
  assert.deepEqual(SceneTrack.sample(take.track, 0), SceneTrack.sample(take.track, take.duration));
});

test("a drop that ends before contact keeps its fragment poses without a false impact", (): void => {
  const composition = SCENE_BREAKAWAY.composition!;
  const motion = composition.entityMotion!;
  const [law] = motion.laws;
  assert(law?.name === "AutoMovieMotionProp.fracture");
  const end: number = law.params.release + 0.1;
  const { response } = TakeCompute.answer({
    kind: "take", id: 9, fps: 24, preview: true,
    composition: { ...composition, entityMotion: { ...motion, end } },
  });
  assert(response.kind === "refusal" && response.value !== null);
  const take = response.value;
  const [fracture] = take.fractures ?? [];
  assert(fracture && "from" in fracture && fracture.parts.length === 4);
  assert.equal(fracture.from, law.params.release);
  assert(response.refusal.errors?.some((error) => error.location?.filmTime === end));
  assert.deepEqual(take.timeline.tracks.find(({ subject }) => subject === law.subject)?.spans[0]?.events, []);
  const group: number = take.props.indexOf(law.subject);
  const start = SceneTrack.sample(take.track, law.params.release)[group]!;
  const stop = SceneTrack.sample(take.track, end)[group]!;
  for (const part of fracture.parts) {
    const before = start.find(({ bone }) => bone === SceneTrack.PROP_PART + part.id);
    const after = stop.find(({ bone }) => bone === SceneTrack.PROP_PART + part.id);
    assert(before && after && after.position.y < before.position.y);
  }
});
