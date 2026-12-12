import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieInspectionTrail,
  IAutoMovieVector3,
} from "@automovie/interface";
import * as THREE from "three";

import {
  AutoMovieRenderDraw,
  AutoMovieRenderDrawPlacement,
  AutoMovieRenderInspection,
  type IAutoMovieRenderDrawScene,
} from "../../index";
import { InspectionScene } from "../test/render/InspectionScene";
import { createRecordedFilmSubject } from "../test/render/createRecordedFilmSubject";
import { nrows } from "../test/render/nrows";

/**
 * A hard cut separates even a persistent object from its previous placement.
 * The two selected paths use one placement per grid time. The draw host
 * restores the exact present frame after sampling and uses its selected marks
 * for the same world bounds. An empty request needs only that final placement.
 *
 */
test("separates a hard cut, restores the present frame and shares one placement per grid time", async (): Promise<void> => {
  const { subject, calls } = createRecordedFilmSubject({
    transition: null,
    seekShot: true,
    optics: false,
  });
  const sensor: THREE.Group = new THREE.Group();
  sensor.name = "sensor";
  subject.scene.add(sensor);
  const seek = subject.seek;
  subject.seek = async (seconds: number): Promise<void> => {
    await seek(seconds);
    sensor.position.set(seconds * 2, 0, -5);
  };
  const request = InspectionScene.ask({
    trail: ["hero", "sensor", "hero"],
    reach: 0.5,
    ticks: 2,
    marks: ["trail", "trail/now"],
  });
  const draw = new AutoMovieRenderDrawPlacement("two shots", subject, {
    localClippingEnabled: false,
  });
  const segments = await AutoMovieRenderDraw.samplePlayedTrails(
    "two shots",
    subject,
    request,
    2,
  );
  expectSeeks(calls, [2, 1.5, 2, 2.5]);
  assert.deepEqual(segments.map(({ path, stationary }) => [path, stationary]),
    [
      ["hero", true],
      ["hero", true],
      ["sensor", true],
      ["sensor", false],
    ],
  );
  assert.ok(nrows(
      segments.map(({ times }) => times),
      [[1.5], [2, 2.5], [1.5], [2, 2.5]],
    ),
  );
  assert.ok(nrows(
      segments.map(({ positions }) => positions),
      [
        [-1, 0, -5],
        [1, 0, -5, 1, 0, -5],
        [3, 0, -5],
        [4, 0, -5, 5, 0, -5],
      ],
    ),
  );
  assert.deepEqual(
    AutoMovieRenderInspection.markTrails(segments, 2)
      .filter(({ kind }) => kind === "trail/now")
      .map(({ shape }) => shape),
    [
      { type: "points", points: [1, 0, -5] },
      { type: "points", points: [4, 0, -5] },
    ],
  );
  calls.length = 0;
  const handle = await draw.inspect(request, 2);
  expectSeeks(calls, [2, 1.5, 2, 2.5, 2]);
  assert.equal(sensor.position.x, 4);
  assert.equal(handle.bounds(null)?.max.x, 5);
  draw.restore();

  calls.length = 0;
  const empty = InspectionScene.ask({ trail: [], marks: [] });
  assert.deepEqual(
    await AutoMovieRenderDraw.samplePlayedTrails(
      "two shots",
      subject,
      empty,
      2,
    ),
    [],
  );
  await assert.rejects(
    AutoMovieRenderDraw.samplePlayedTrails(
      "two shots",
      subject,
      { ...request, reach: 0 },
      2,
    ),
    /not positive/u,
  );
  await assert.rejects(
    AutoMovieRenderDraw.samplePlayedTrails(
      "two shots",
      subject,
      { ...request, trail: new Array<string>(17).fill("hero") },
      2,
    ),
    /16 path patterns/u,
  );
  assert.deepEqual(calls, []);
  await draw.inspect(empty, 2);
  expectSeeks(calls, [2]);
  draw.restore();
});

/** Every call is a seek, at the expected seconds within rounding. */
function expectSeeks(
  calls: readonly { name: string; numbers: readonly number[] }[],
  seconds: readonly number[],
): void {
  assert.deepEqual(calls.map(({ name, numbers }) => [name, numbers.length]),
    seconds.map(() => ["seek", 1]),
  );
  assert.ok(nrows(
      calls.map(({ numbers }) => [...numbers]),
      seconds.map((value: number) => [value]),
    ),
  );
}

/**
 * Both draw hosts use the authoritative motion-trail sampler. It records the
 * real played clock, author baseline and actual placed forward separately. A
 * changed support ends a segment. An ordinary sample keeps its original shape
 * without an opted-in source. Authored breaks split played samples and explicit
 * same-entry continuity can preserve a measured supported origin across a
 * remount.
 *
 */
test("records the played clock, author baseline and placed forward of an authored trail", async (): Promise<void> => {
  const { subject: stock, calls } = createRecordedFilmSubject({
    transition: null,
    seekShot: true,
    optics: false,
  });
  const hero = stock.scene.getObjectByName("hero")!;
  const deck = new THREE.Group();
  deck.name = "deck";
  const socket = new THREE.Object3D();
  const anchor: IAutoMovieVector3 = { x: 0.2, y: 0, z: 0.15 };
  socket.position.set(anchor.x, anchor.y, anchor.z);
  deck.add(socket);
  stock.scene.add(deck);
  const detached = new THREE.Group();
  detached.name = "detached";
  function point(x: number, y: number, z: number): IAutoMovieVector3 {
    return {
      x,
      y,
      z,
    };
  }
  const route: IAutoMovieInspectionTrail.IAuthoredRoute = {
    id: "walk",
    points: [point(0, 0, -5), point(3, 0, -5)],
    requestedSpeed: 1.2,
    effectiveSpeed: 1,
  };
  const seek = stock.seek;
  let reads: number = 0;
  const subject: IAutoMovieRenderDrawScene<never> = {
    ...stock,
    seek: async (seconds: number): Promise<void> => {
      await seek(seconds);
      hero.position.set(seconds, 0.2, -5);
      hero.rotation.y = Math.PI / 6;
      deck.position.set(-1 + seconds / 4, 0, 0.2);
      deck.rotation.y = seconds / 4;
      stock.camera.position.copy(hero.position).add(new THREE.Vector3(0, 2, 4));
      stock.camera.lookAt(hero.position);
    },
    inspectMotionTrail: {
      read(sample) {
        reads++;
        assert.strictEqual(sample.object, hero);
        return {
          route,
          baseline: {
            time: sample.time.shot!.time,
            position: point(sample.time.filmTime, 0, -5),
            yawDeg: 90,
            tangent: point(1, 0, 0),
          },
          phase: 0.25,
          forwardAxis: point(0, 0, 1),
          support: {
            socket,
            support: sample.time.filmTime <= 2 ? deck : detached,
            anchor,
          },
        };
      },
    },
  };
  const request = InspectionScene.ask({
    trail: ["hero"],
    marks: ["trail"],
    reach: 0.5,
    ticks: 2,
  });
  const trails = await AutoMovieRenderDraw.samplePlayedTrails(
    "two shots",
    subject,
    request,
    2,
  );
  assert.equal(reads, 3);
  assert.deepEqual(
    trails.map(({ times }) => times),
    [[1.5], [2], [2.5]],
  );
  assert.deepEqual(
    trails.map(({ positions }) => positions),
    [
      [1.5, 0.2, -5],
      [2, 0.2, -5],
      [2.5, 0.2, -5],
    ],
  );
  const sampled = trails.flatMap(({ motion }) => motion!.samples);
  assert.deepEqual(
    sampled.map(({ time, entry }) => [time.outputFrame, entry, time.shot]),
    [
      [36, 0, { path: "shot:a", time: 2.5 }],
      [48, 1, { path: "shot:b", time: 0 }],
      [60, 1, { path: "shot:b", time: 0.5 }],
    ],
  );
  for (const element of sampled) {
    assert.equal(element.baseline?.yawDeg, 90);
    assert.equal(element.baseline?.position.y, 0);
    assert.equal(element.phase, 0.25);
    assertNear(element.forward?.x, 0.5);
    assertNear(element.forward?.z, Math.sqrt(3) / 2);
    assert.equal(element.projection.status, "in-frame");
    if (element.projection.status === "in-frame") {
      assertNear(element.projection.ndc.x, 0);
      assertNear(element.projection.ndc.y, 0);
    }
  }
  assert.strictEqual(trails[1]?.motion?.route, route);
  const contact = sampled[1]?.support;
  assert.equal(contact?.success, true);
  assert.equal(contact.path, "deck");
  assertNear(contact.local.x, anchor.x);
  assertNear(contact.local.z, anchor.z);
  assertNear(contact.gap, 0);
  assertNear(contact.slip, 0);
  assert.deepEqual(sampled[2]?.support, { success: false });
  const authored = AutoMovieRenderInspection.markTrails(trails, 2).filter(
    ({ kind }) => kind === "trail/route",
  );
  assert.deepEqual(
    authored.map(({ shape }) => shape),
    [
      {
        type: "polyline",
        points: [0, 0, -5, 3, 0, -5],
        closed: false,
      },
    ],
  );

  calls.length = 0;
  assert.deepEqual(
    await AutoMovieRenderDraw.samplePlayedTrails(
      "two shots",
      subject,
      { ...request, trail: [] },
      2,
    ),
    [],
  );
  assert.equal(reads, 3);
  assert.equal(calls.length, 0);
  const sourceless: IAutoMovieRenderDrawScene<never> = {
    ...stock,
    seek: subject.seek,
  };
  const earlier = await AutoMovieRenderDraw.samplePlayedTrails(
    "two shots",
    sourceless,
    request,
    2,
  );
  assert(earlier.every((trail) => !("motion" in trail)));
  assert(
    AutoMovieRenderInspection.markTrails(earlier, 2).every(
      ({ kind }) => kind !== "trail/route",
    ),
  );
  await checkAuthoredBoundaries();
});

function assertNear(actual: number | undefined, expected: number): void {
  assert(actual !== undefined && Math.abs(actual - expected) < 1e-10);
}

/** Check break and remount on the same admitted clock without further seeks. */
async function checkAuthoredBoundaries(): Promise<void> {
  type ICase =
    | "permitted"
    | "unproven"
    | "different-token"
    | "unsupported-anchor"
    | "different-support"
    | "missing"
    | "teleport"
    | "cut";
  const grid = [0, 0.25, 0.5, 0.75, 1];
  const ordinaryGap = [
    [0, 0.25],
    [0.5, 0.75, 1],
  ];
  assert.ok(nrows(await observe("permitted"), [grid]),
  );
  assert.ok(nrows(await observe("unproven"), ordinaryGap),
  );
  assert.ok(nrows(await observe("different-token"), ordinaryGap),
  );
  assert.ok(nrows(await observe("unsupported-anchor"), ordinaryGap),
  );
  assert.ok(nrows(await observe("different-support"), ordinaryGap),
  );
  assert.ok(nrows(await observe("missing"), [[0], [0.5, 0.75, 1]]),
  );
  assert.ok(nrows(await observe("teleport"), [
      [0, 0.25, 0.5],
      [0.75, 1],
    ]),
  );
  assert.ok(nrows(await observe("cut"), [[1.75], [2, 2.25]]),
  );

  async function observe(fixture: ICase): Promise<number[][]> {
    const { subject: stock, calls } = createRecordedFilmSubject({
      transition: null,
      seekShot: true,
      optics: false,
    });
    const prior = stock.scene.getObjectByName("hero")!;
    const replacement = prior.clone();
    const deck = new THREE.Group();
    const otherDeck = new THREE.Group();
    deck.name = "deck";
    otherDeck.name = "other-deck";
    deck.position.set(0, 0, -5);
    otherDeck.position.set(0, 0, -5);
    const socket = new THREE.Object3D();
    deck.add(socket);
    stock.scene.add(deck, otherDeck);
    const token = Object.freeze({ role: "hero" });
    const otherToken = Object.freeze({ role: "hero" });
    const anchor = { x: 0, y: 0, z: 0 };
    const originChanged = { x: 0.5, y: 0, z: 0 };
    const cut = fixture === "cut";
    const request = InspectionScene.ask({
      trail: ["hero"],
      reach: cut ? 0.25 : 0.5,
      ticks: 4,
    });
    const subject: IAutoMovieRenderDrawScene<never> = {
      ...stock,
      ...(fixture === "teleport"
        ? { trailDiscontinuities: [{ shot: "shot:a", seconds: 1.625 }] }
        : {}),
      async seek(seconds): Promise<void> {
        await stock.seek(seconds);
        stock.scene.remove(prior, replacement);
        if (fixture === "missing" && seconds === 0.25) return;
        const actor =
          fixture === "teleport" || seconds < (cut ? 2 : 0.5)
            ? prior
            : replacement;
        actor.position.set(
          fixture === "teleport" && seconds >= 0.75 ? 3 : 0,
          0,
          -5,
        );
        stock.scene.add(actor);
      },
      inspectMotionTrail: {
        read({ object }) {
          return {
            ...(fixture === "unproven"
              ? {}
              : {
                  compatibleRemount:
                    fixture === "different-token" && object === replacement
                      ? otherToken
                      : token,
                }),
            support: {
              socket,
              support:
                fixture === "different-support" && object === replacement
                  ? otherDeck
                  : deck,
              anchor:
                fixture === "unsupported-anchor" && object === replacement
                  ? originChanged
                  : anchor,
            },
          };
        },
      },
    };
    const at = cut ? 2 : 0.5;
    const trails = await AutoMovieRenderDraw.samplePlayedTrails(
      "two shots",
      subject,
      request,
      at,
    );
    assert.deepEqual(
      calls
        .filter(({ name }) => name === "seek")
        .map(({ numbers }) => numbers[0]),
      cut ? [2, 1.75, 2, 2.25] : [0.5, ...grid],
    );
    assert(
      trails.every(
        (trail) => trail.times.length === trail.motion?.samples.length,
      ),
    );
    return trails.map((trail) => trail.times);
  }
}
