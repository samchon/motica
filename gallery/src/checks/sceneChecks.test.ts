import { nclose } from "@automovie/config";
import { AutoMovieEngineSpace } from "@automovie/engine";
import type { IAutoMovieError } from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { BakedTake } from "../baked/BakedTake";
import { PlaygroundAddress } from "../playground/PlaygroundAddress";
import { PlaygroundConstraintRefusal } from "../playground/package/PlaygroundConstraintRefusal";
import { PlaygroundPerformance } from "../playground/package/PlaygroundPerformance";
import type { IPlaygroundComposition } from "../playground/structures/IPlaygroundComposition";
import { SCENES } from "../scenes/SCENES";
import { SCENE_FPS } from "../scenes/SCENE_FPS";
import { SceneTrack } from "../scenes/SceneTrack";
import { SceneBuild } from "../scenes/data/SceneBuild";
import type { IScene } from "../scenes/structures/IScene";
import { TakeCompute } from "../takes/package/TakeCompute";
import type { ITake } from "../takes/structures/ITake";
import { checkSceneTakes } from "./checkSceneTakes";
import { sceneChecks } from "./sceneChecks";

/** A saved origin-to-wall route remains failed while the author can see the real prefix. */
test("a saved route previews a moving prefix with its blocking witness", (): void => {
  const { act, person, to } = SceneBuild;
  const mesh = {
    area: {
      outer: AutoMovieEngineSpace.footprintRing([to(-4, -2), to(4, -2), to(4, 8), to(-4, 8)]),
      holes: [],
    },
    obstacles: [{ footprint: [to(-1, 2), to(1, 2), to(1, 4), to(-1, 4)] }],
    radius: 0.5,
    height: 2,
  };
  const input: IPlaygroundComposition = {
    version: 3,
    seed: "blocked-navigation",
    performers: [person("walker", "m1", 0, 0, 0, [
      act("navigate", { mesh, from: to(0, 0), to: to(0, 3), seconds: 3, hold: 0.2 }, { anchor: "route" }),
    ])],
    mutuals: [],
  };
  const composition = PlaygroundAddress.decode(PlaygroundAddress.encode(input));
  assert(composition);
  const request = { kind: "take", id: 41, composition, fps: 12 } as const;
  const strict = TakeCompute.answer(request);
  assert(strict.response.kind === "refusal" && strict.response.value === null);
  assert.deepEqual(strict.transfer, []);

  const preview = TakeCompute.answer({ ...request, preview: true });
  const { response } = preview;
  assert(response.kind === "refusal" && response.value !== null);
  assert.deepEqual(response.refusal.errors, strict.response.refusal.errors);
  const [finding] = response.refusal.errors ?? [];
  assert(finding?.domain === "motion");
  assert.equal(response.refusal.performer, finding.performer);
  assert.equal(response.refusal.axis, finding.axis);
  assert.equal(response.refusal.feasible, finding.feasible === null ? null : finding.expected);
  assert(response.refusal.message.includes(finding.reason));
  assert(response.refusal.message.includes(finding.fix));
  assert(response.refusal.errors?.some(({ location }) => location?.subject === "walker" && location.point !== undefined));
  assert.equal(preview.transfer[0], response.value.track.values.buffer);
  const { track, duration } = response.value;
  assert(track.frames > 1 && duration > 0);
  const reader = SceneTrack.prepare(track);
  const hips = track.orders[0]!.indexOf("hips");
  assert(hips >= 0);
  const decoded: SceneTrack.ITransform = { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };
  reader.seek(0);
  reader.read(hips * SceneTrack.STRIDE, decoded);
  const start = decoded.position.z;
  reader.seek(duration);
  reader.read(hips * SceneTrack.STRIDE, decoded);
  const travel = Math.abs(decoded.position.z - start);
  assert(travel > 0.25 && travel < 3, `the displayed route travels only its feasible prefix (${travel} m)`);
  assert(!response.value.timeline.tracks.some(({ spans }) =>
    spans.some(({ events }) => events.some(({ name }) => name === "arrive")),
  ), "the blocked destination did not produce an arrival cue");
});

test("preview sampling retains the admitted prop track after an unrelated model refusal", (): void => {
  const { act, object, person } = SceneBuild;
  const composition: IPlaygroundComposition = {
    version: 3,
    seed: "refused-model-preview",
    performers: [person("actor", "m1", 0, 0, 0, [act("stand", { hold: 1 })])],
    mutuals: [],
    objects: [
      object("unknown-seat", "createSeat", "unpublished-seat-form", 0, 2),
      object("chair", "createSeat", "dining", 2, 0),
    ],
  };
  const { response } = TakeCompute.answer({ kind: "take", id: 45, composition, fps: 12, preview: true });
  assert(response.kind === "refusal" && response.value !== null);
  assert.deepEqual(response.value.props, ["chair"]);
  assert.equal(response.value.track.orders.length, 2);
  assert.equal(response.value.duration, 1);
  assert(response.refusal.errors?.some((error) =>
    error.domain === "archetype" && error.location?.subject === "unknown-seat"));

  const alone = TakeCompute.answer({
    kind: "take", id: 46, fps: 12, preview: true,
    composition: { ...composition, objects: [composition.objects![0]!] },
  }).response;
  assert(alone.kind === "refusal" && alone.value !== null);
  assert.deepEqual(alone.value.props, []);
  assert.equal(alone.value.track.orders.length, 1);
  assert.equal(alone.value.duration, 1);
  assert.deepEqual(alone.refusal.errors, response.refusal.errors);
});

test("verdict answers retain a partial report and the original preparation refusal", (): void => {
  const { act, person } = SceneBuild;
  const missing = person("missing", "uninstalled-test-body", 0, 0, 0, [act("stand", { hold: 0.5 })]);
  const admitted = person("actor", "m1", 2, 0, 0, [act("stand", { hold: 0.5 })]);
  const composition: IPlaygroundComposition = {
    version: 3,
    seed: "missing-body-verdicts",
    performers: [missing],
    mutuals: [],
  };
  const refused = TakeCompute.answer({ kind: "verdicts", id: 50, composition });
  assert(refused.response.kind === "verdicts" && !refused.response.verdicts.success);
  assert.equal(refused.response.verdicts.value, null);
  const error = refused.response.verdicts.errors[0];
  assert(error !== undefined);
  assert.equal(error.path, "performers.body");
  assert.equal(error.location?.subject, "missing");

  const partial = TakeCompute.answer({
    kind: "verdicts", id: 51,
    composition: { ...composition, performers: [missing, admitted] },
  });
  assert(partial.response.kind === "verdicts" && !partial.response.verdicts.success);
  assert(partial.response.verdicts.value !== null);
  assert.equal(partial.response.verdicts.value.clean, false);
  assert.deepEqual(partial.response.verdicts.errors[0], error);
  assert.deepEqual(partial.transfer, []);
});

test("an admitted take keeps its warning witness through baking", (): void => {
  const { act, person } = SceneBuild;
  const composition: IPlaygroundComposition = {
    version: 3,
    seed: "standing-warning",
    performers: [person("walker", "m1", 0, 0, 0, [act("stand", { hold: 0.5, sway: 0.4 })])],
    mutuals: [],
  };
  const { response } = TakeCompute.answer({ kind: "take", id: 42, composition, fps: 12 });
  assert(response.kind === "take");
  assert.equal(response.take.duration, 0.5);
  for (const take of [response.take, BakedTake.decode(BakedTake.encode(response.take))]) {
    const [warning] = take.warnings ?? [];
    assert(warning?.domain === "motion" && warning.severity === "warning");
    assert.equal(warning.axis, "sway");
    assert.equal(warning.value, 0.4);
    assert.equal(warning.location?.subject, "walker");
    assert(warning.location.point !== undefined);
  }
});

test("an earlier sampled warning does not hide a later error", (): void => {
  const errors: IAutoMovieError[] = [];
  const warnings: IAutoMovieError[] = [];
  const observe = PlaygroundConstraintRefusal.prepareSampleObserver(errors, warnings);
  const found = PlaygroundConstraintRefusal.finding(
    "carrier", "travel", 2,
    "The carrier exceeds its travel.", "Keep the carrier within its travel.",
  );
  const warning: IAutoMovieError = { ...found, severity: "warning" };
  const firstWarning = PlaygroundConstraintRefusal.sampled(warning, "carrier", 1, { x: 0, y: 0, z: 1 });
  const firstError = PlaygroundConstraintRefusal.sampled(found, "carrier", 3, { x: 0, y: 0, z: 3 });
  observe(firstWarning);
  observe(PlaygroundConstraintRefusal.sampled(warning, "carrier", 2, { x: 0, y: 0, z: 2 }));
  observe(firstError);
  observe(PlaygroundConstraintRefusal.sampled(found, "carrier", 4, { x: 0, y: 0, z: 4 }));
  assert.deepEqual(warnings, [firstWarning]);
  assert.deepEqual(errors, [firstError]);
});

const CUE_VEHICLE_ROUTE: NonNullable<IPlaygroundComposition.IObject["trajectory"]> = {
  cruise: 1,
  acceleration: 1,
  deceleration: 1,
  legs: [{ kind: "straight", length: 4 }],
};

test("an unavailable vehicle cue holds its prop and dependent action while other motion plays", (): void => {
  const { act, object, person } = SceneBuild;
  const composition: IPlaygroundComposition = {
    version: 3,
    seed: "independent-vehicle-cues",
    performers: [
      person("starter", "m1", 0, 0, 0, [
        act("stand", { hold: 0.5 }, { anchor: "ready" }),
        act("stand", { hold: 3 }),
      ]),
      person("observer", "m1", -2, 0, 0, [
        act("stand", { hold: 0.5 }, { anchor: "still" }),
        act("stand", { hold: 1 }, { anchor: "dependent", sync: { of: "held:trajectory", event: "depart" } }),
      ]),
    ],
    mutuals: [],
    objects: [
      {
        ...object("released", "createCar", "sedan", 4, 0),
        trajectory: { ...CUE_VEHICLE_ROUTE, at: [{ of: "ready", event: "end" }] },
      },
      {
        ...object("held", "createCar", "sedan", 7, 0),
        trajectory: { ...CUE_VEHICLE_ROUTE, at: [{ of: "ready", event: "unplayed" }] },
      },
    ],
  };
  const [releasedObject, heldObject] = composition.objects!;
  for (const unavailable of [
    { of: "ready", event: "unplayed" },
    { of: "missing", event: "end" },
    { of: "dependent", event: "end" },
  ]) {
    const prepared = PlaygroundPerformance.prepare({
      ...composition,
      objects: [releasedObject!, { ...heldObject!, trajectory: { ...CUE_VEHICLE_ROUTE, at: [unavailable] } }],
    });
    assert(!prepared.success && prepared.value !== null);
    if (unavailable.of === "ready")
      assert(prepared.errors.some((finding) => finding.domain === "motion" && finding.axis === "event" && finding.value === "unplayed"));
    else {
      const cause = prepared.errors.find((finding) => finding.domain === "constraint" && finding.path === "object.cue");
      assert.deepEqual(cause?.value, unavailable);
    }
    const film = prepared.value.performance;
    const released = film.prop("released");
    const held = film.prop("held");
    assert(released(2).position.z > released(0).position.z + 0.5);
    assert.deepEqual(held(2), held(0));
    assert.deepEqual(film.segments("observer").map(({ id }) => id), ["still"]);
    const departed = film.time({ of: "held:trajectory", event: "depart" });
    assert(!departed.success && departed.value === null);
  }
});

test("an unavailable overlay cue retains its base and the following action", (): void => {
  const { act, object, person } = SceneBuild;
  const prepared = PlaygroundPerformance.prepare({
    version: 3,
    seed: "unavailable-overlay-cue",
    performers: [person("actor", "m1", 0, 0, 0, [
      act("stand", { hold: 1 }, {
        anchor: "base",
        over: [act("stand", { hold: 1 }, {
          anchor: "overlay",
          sync: { of: "car:trajectory", event: "depart" },
        })],
      }),
      act("stand", { hold: 1 }, { anchor: "following" }),
    ])],
    mutuals: [],
    objects: [{
      ...object("car", "createCar", "sedan", 4, 0),
      trajectory: { ...CUE_VEHICLE_ROUTE, at: [{ of: "missing", event: "end" }] },
    }],
  });
  assert(!prepared.success && prepared.value !== null);
  const film = prepared.value.performance;
  assert.equal(film.time({ of: "base", event: "start" }).value, 0);
  assert.equal(film.time({ of: "following", event: "start" }).value, 1);
  assert.equal(film.time({ of: "overlay", event: "start" }).value, null);
  assert(prepared.errors.some(({ path }) => path === "object.cue"));
});

test("an unavailable joint key retains the same vehicle's drive and earlier joint keys", (): void => {
  const { act, object, person } = SceneBuild;
  const missing = { of: "missing-door-cue", event: "end" };
  const opened = { of: "door-open", event: "start" };
  const prepared = PlaygroundPerformance.prepare({
    version: 3,
    seed: "independent-door-and-drive",
    performers: [
      person("starter", "m1", -2, 0, 0, [
        act("stand", { hold: 0.5 }, { anchor: "ready" }),
        act("stand", { hold: 3 }, {
          anchor: "door-open", sync: { of: "car:trajectory", event: "depart", offset: 0.25 },
        }),
      ]),
    ],
    mutuals: [],
    objects: [{
      ...object("car", "createCar", "sedan", 4, 0),
      trajectory: { ...CUE_VEHICLE_ROUTE, at: [{ of: "ready", event: "end" }] },
      joints: { driverDoor: [
        { seconds: 0, value: 0 },
        { seconds: [opened], value: 25 },
        { seconds: [missing], value: 50 },
        { seconds: 2, value: 60 },
      ] },
    }],
  });
  assert(!prepared.success && prepared.value !== null);
  const cause = prepared.errors.find((finding) => finding.domain === "constraint" && finding.path === "object.cue");
  assert.deepEqual(cause?.value, missing);
  const film = prepared.value.performance;
  const depart = film.time({ of: "car:trajectory", event: "depart" });
  const door = film.time(opened);
  assert(depart.success && door.success);
  assert(nclose(door.value - depart.value, 0.25, 1e-9));
  assert(film.prop("car")(2).position.z > 0.5);
  const state = film.state("car");
  assert.equal(state(0).driverDoor, 0);
  assert.equal(state(door.value).driverDoor, 25);
  assert.equal(state(3).driverDoor, 25);
});

test("two vehicles cannot create each other's departure cues", (): void => {
  const { act, object, person } = SceneBuild;
  const links = [{ car: "east", cue: "west-ready" }, { car: "west", cue: "east-ready" }];
  const prepared = PlaygroundPerformance.prepare({
    version: 3,
    seed: "vehicle-departure-cycle",
    performers: links.map(({ car, cue }, index) => person(cue, "m1", index * -3, 0, 0, [
      act("stand", { hold: 0.5 }),
      act("stand", { hold: 2 }, { anchor: cue, sync: { of: `${car}:trajectory`, event: "depart" } }),
    ])),
    mutuals: [],
    objects: links.map(({ car }, index) => ({
      ...object(car, "createCar", "sedan", index * 3 + 4, 0),
      trajectory: {
        ...CUE_VEHICLE_ROUTE,
        at: [{ of: `${car}-ready`, event: "end" }],
      },
    })),
  });
  assert(!prepared.success && prepared.value !== null);
  const film = prepared.value.performance;
  for (const { car, cue } of links) {
    const cause: IAutoMovieError | undefined = prepared.errors.find(
      (finding: IAutoMovieError): boolean => finding.domain === "constraint" && finding.location?.subject === car,
    );
    assert.equal(cause?.path, "object.cue");
    assert(cause?.reason.includes("east:trajectory") && cause.reason.includes("west:trajectory"));
    const ride = film.prop(car);
    assert.deepEqual(ride(2), ride(0));
    assert.equal(film.time({ of: `${car}:trajectory`, event: "depart" }).value, null);
    assert.equal(film.time({ of: cue, event: "start" }).value, null);
  }
});

describe("sceneChecks.CHECKS", () => {
  /**
   * Each named check's reading names a scene with a composition and a take
   * that scene publishes.
   *
   * `scenes` plays every take of a scene that is not set aside and fails a
   * reading no job plays, but only once the bake and its export have run. A
   * reading of a renamed scene, a scene left without a composition, or a take
   * past the scene's last fails here, naming the check, scene and take.
   */
  test("reads only takes a composed scene publishes", () => {
    const offenders: string[] = [];
    let readings: number = 0;
    for (const { name, readers } of sceneChecks.CHECKS)
      for (const { scene, takes } of readers) {
        if (takes.length === 0) offenders.push(`${name}: ${scene} names no take`);
        const found: IScene | undefined = SCENES.find(
          (candidate: IScene): boolean => candidate.id === scene,
        );
        for (const index of takes) {
          ++readings;
          if (found === undefined || found.composition === null)
            offenders.push(`${name}: ${scene} has no composition`);
          else if (!Number.isInteger(index) || index < 0 || index >= found.takes.length)
            offenders.push(
              `${name}: ${scene} take ${index} outside its ${found.takes.length} takes`,
            );
        }
      }
    assert.notEqual(readings, 0, "the named checks read some take");
    assert.deepEqual(offenders, []);
  });
});

/** Reject a validly encoded multi-frame track that holds an authored motion still. */
test("the scene verdict rejects a baked aircraft that never moves", (): void => {
  const [job] = checkSceneTakes.list(["entity-aircraft-climb"]);
  assert.ok(job);
  const composition = checkSceneTakes.compose(job);
  const take = TakeCompute.take(composition, SCENE_FPS);
  assert.ok("track" in take);
  const admit = checkSceneTakes.prepareAdmission(composition, take, undefined);
  const first = admit(job);
  const second = admit(job);
  assert.ok(first.success && second.success);
  assert.equal(
    first.value.baked,
    second.value.baked,
    "scene readings share the same decoded take",
  );
  assert.equal(sceneChecks.judge(job, first), null);

  const values = take.track.values.slice();
  const { width } = SceneTrack.prepare(take.track);
  const initial = values.slice(0, width);
  for (let frame = 1; frame < take.track.frames; ++frame)
    values.set(initial, frame * width);
  const frozen = { ...take, track: { ...take.track, values } };
  const verdict = checkVerdict(job, composition, frozen);
  assert.match(verdict ?? "", /holds its initial pose throughout the take/);
});

/** Reject a baked take that lost an authored surface, even when it still decodes. */
test("the scene verdict rejects a missing baked water or cloth surface", (): void => {
  for (const { id, surface, reason } of [
    {
      id: "entity-ocean",
      surface: "water",
      reason: /water sheet is displayed/,
    },
    {
      id: "entity-cloth-capsule",
      surface: "cloth",
      reason: /cloth panel is displayed/,
    },
  ] as const) {
    const [job] = checkSceneTakes.list([id]);
    assert.ok(job, `${id} publishes a take`);
    const composition = checkSceneTakes.compose(job);
    const take = TakeCompute.take(composition, SCENE_FPS);
    assert.ok("track" in take, `${id} should play`);
    assert.ok(take[surface], `${id} produces its ${surface}`);
    assert.equal(checkVerdict(job, composition, take), null);

    const missing = { ...take };
    delete missing[surface];
    const bytes = BakedTake.encode(missing);
    const verdict = checkVerdict(job, composition, missing, bytes);
    assert.match(verdict ?? "", reason, id);
    const lostInBake = checkVerdict(job, composition, take, bytes);
    assert.match(lostInBake ?? "", new RegExp(`the baked ${surface} differs`), id);
  }
});

/** Read the named scene's verdict on its sampled data and baked bytes. */
function checkVerdict(
  job: checkSceneTakes.ITakeJob,
  composition: IPlaygroundComposition,
  take: ITake,
  bytes?: Uint8Array,
): string | null {
  return sceneChecks.judge(
    job,
    checkSceneTakes.prepareAdmission(composition, take, undefined, bytes)(job),
  );
}
