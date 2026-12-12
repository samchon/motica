import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose } from "@automovie/config";
import { AutoMovieEngineEditorial, AutoMovieEngineEffect } from "@automovie/engine";
import type {
  IAutoMovieClassifyPlaybackBoundary,
  IAutoMovieCompiledEffect,
  IAutoMovieCompiledShotSource,
  IAutoMovieCut,
  IAutoMovieFilmOptics,
  IAutoMovieFluidDomain,
  IAutoMovieInteractionEvent,
  IAutoMovieMixFilmSound,
  IAutoMovieProductionSoundEvent,
  IAutoMovieShot,
  IAutoMovieShotEventContract,
  IAutoMovieWaterFeature,
} from "@automovie/interface";
import * as THREE from "three";

import type { IAutoMovieRenderDrawScene } from "../../draw/IAutoMovieRenderDrawScene";
import type { IAutoMovieRenderFilm } from "../../film/IAutoMovieRenderFilm";
import type { IAutoMovieRenderFilmProduction } from "../../film/IAutoMovieRenderFilmProduction";
import { mixFilmSound } from "../dialogue-audio/mixFilmSound";
import { requireVideoValue } from "../test/requireVideoValue";
import { stockDrawInspectors } from "../draw-session/stockDrawInspectors";
import { createCompiledShotSourceFixture } from "../test/render/createCompiledShotSourceFixture";
import { filmEffectWorld } from "../test/engine/filmEffectWorld";
import { selectFilmSubject } from "./selectFilmSubject";

interface IRecord {
  seeks: number[];
  shotSeeks: [string, number, number][];
  optics: number[];
  disposed: number;
}

function film(
  extra: Partial<IAutoMovieRenderFilmProduction> = {},
  size: Pick<IAutoMovieRenderFilm, "width" | "height"> = {},
): { film: IAutoMovieRenderFilm; record: IRecord } {
  const record: IRecord = { seeks: [], shotSeeks: [], optics: [], disposed: 0 };
  return {
    record,
    film: {
      durationSeconds: 4,
      fps: 24,
      ...size,
      create: async (): Promise<IAutoMovieRenderFilmProduction> => ({
        scene: new THREE.Scene(),
        camera: new THREE.PerspectiveCamera(),
        seek: (seconds: number): void => void record.seeks.push(seconds),
        seekShot: (shot: string, time: number, seconds: number): void =>
          void record.shotSeeks.push([shot, time, seconds]),
        optics: (seconds: number): IAutoMovieFilmOptics => {
          record.optics.push(seconds);
          return { ev100: 12, toneMapping: "none" };
        },
        dispose: (): void => void record.disposed++,
        ...extra,
      }),
    },
  };
}

describe("selectFilmSubject", (): void => {
  test("clamps every film-time reader into the film's closed interval and keeps the shot-local second", async (): Promise<void> => {
    const { film: source, record } = film();
    const mounted: IAutoMovieRenderDrawScene = await selectFilmSubject("f", source).create();
    await mounted.seek(-1);
    mounted.place?.(9);
    await mounted.seek(2.5);
    await mounted.seekShot?.("s", 7, 6);
    mounted.optics?.(-3);
    assert.deepEqual(record.seeks, [0, 4, 2.5]);
    assert.deepEqual(record.shotSeeks, [["s", 7, 4]]);
    assert.deepEqual(record.optics, [0]);
  });

  test("mounts the film's timing, a 1280x720 default raster and only the hooks the production supplies", async (): Promise<void> => {
    const bare: IAutoMovieRenderDrawScene = await selectFilmSubject("f", film().film).create();
    assert.deepEqual(
      [bare.durationSeconds, bare.fps, bare.width, bare.height],
      [4, 24, 1280, 720],
    );
    for (const key of ["delivery", "sound", "speak", "cut", "sequence", "playedCues", "views", "shading", "beforeDraw"] as const)
      assert.equal(key in bare, false, key);
    const sized: IAutoMovieRenderDrawScene = await selectFilmSubject("f", film({}, { width: 640, height: 360 }).film).create();
    assert.deepEqual([sized.width, sized.height], [640, 360]);
  });

  test("adds the mark kinds a physical performance implies after the production's own", async (): Promise<void> => {
    const performance: NonNullable<IAutoMovieRenderFilmProduction["performance"]> = {
      bodies: [],
      frame: () => {
        throw new Error("never read");
      },
      contacts: [],
      metresPerNewton: 0.01,
    };
    const plain: IAutoMovieRenderDrawScene = await selectFilmSubject("f", film({ markKinds: ["prop"] }).film).create();
    assert.deepEqual(plain.markKinds, ["prop"]);
    const full: IAutoMovieRenderDrawScene = await selectFilmSubject(
      "f",
      film({
        markKinds: ["prop"],
        performance: { ...performance, maximumArrowLength: 1, supports: { wrenches: [], interval: 1 } },
      }).film,
    ).create();
    assert.deepEqual(full.markKinds, [
      "prop",
      "joint",
      "bone",
      "contact",
      "contact/clamped",
      "support/allocated",
      "support/shortfall",
    ]);
  });

  test("gives each mount its own production and forwards dispose", async (): Promise<void> => {
    const { film: source, record } = film();
    const subject = selectFilmSubject("f", source);
    const [a, b] = await Promise.all([subject.create(), subject.create()]);
    assert.notEqual(a.scene, b.scene);
    a.dispose();
    assert.equal(record.disposed, 1);
  });

  test("lets the stock observer serve a second draw only without custom inspection", async (): Promise<void> => {
    const stock: IAutoMovieRenderDrawScene = await selectFilmSubject("f", film().film).create();
    assert.equal(stockDrawInspectors.get(stock), stock.inspectPlaced);
    for (const extra of [
      { inspectPlaced: stock.inspectPlaced },
      { inspectionLayers: () => [] },
      { inspectionChecks: () => [] },
    ] satisfies Partial<IAutoMovieRenderFilmProduction>[]) {
      const custom: IAutoMovieRenderDrawScene = await selectFilmSubject("f", film(extra).film).create();
      assert.equal(stockDrawInspectors.has(custom), false, Object.keys(extra)[0]);
    }
  });

  test("leaves refused cues absent and reports their source while the production remains playable", async (): Promise<void> => {
    const playback: NonNullable<IAutoMovieRenderFilmProduction["playback"]> = {
      sequence: { id: "q", name: null, shots: [], fps: 24 },
      timeline: { entries: [], runtime: 0 },
      shots: [],
    };
    const { film: source, record } = film({ playback });
    const mounted: IAutoMovieRenderDrawScene = await selectFilmSubject("f", source).create();
    assert.equal(record.disposed, 0);
    assert.equal(mounted.playedCues, undefined);
    await mounted.seek(1);
    assert.deepEqual(record.seeks, [1]);
    const diagnostics = mounted.inspectPlaced?.({
      time: { filmTime: 1 }, scene: mounted.scene, camera: mounted.camera,
      width: mounted.width, height: mounted.height, mode: "viewer",
    });
    const finding = diagnostics?.findings.find((entry): boolean => entry.check === "playback-cue-admission");
    assert.equal(finding?.source?.path, "$input.sequence.shots");
    assert.equal(finding?.source?.reason, 'sequence "q" must contain at least one shot');
    mounted.dispose();
    assert.equal(record.disposed, 1);
  });

  test("preserves a projection execution error alongside a disposal error", async (): Promise<void> => {
    const failing = film({
      playback: {
        get sequence(): NonNullable<IAutoMovieRenderFilmProduction["playback"]>["sequence"] {
          throw new Error("projection failed");
        },
        timeline: { entries: [], runtime: 0 },
        shots: [],
      },
      dispose: (): void => { throw new Error("dispose failed"); },
    });
    await assert.rejects(selectFilmSubject("f", failing.film).create(), (error: unknown): boolean => {
      assert.ok(error instanceof AggregateError);
      assert.equal(error.message, "Played cue projection and film disposal both failed");
      assert.deepEqual(error.errors.map((entry: Error): string => entry.message), ["projection failed", "dispose failed"]);
      return true;
    });
  });

  test("projects played cues through a trim and 2x playback only when playback carries its shots", async (): Promise<void> => {
    const cue: IAutoMovieInteractionEvent = {
      id: "offer",
      kind: "attach",
      source: "scriptedCue",
      time: 2,
      actor: "giver",
      target: "giver",
      object: "bottle",
      point: null,
      actionIndex: 0,
      reaction: null,
    };
    const shot: IAutoMovieShot = {
      id: "handoff",
      name: null,
      scene: "table",
      camera: "main",
      cameraMotion: null,
      performances: [],
      objectMotions: [],
      duration: 4,
      events: [{ ...cue, id: "before-trim", time: 0.5 }, cue],
    };
    const cut: IAutoMovieCut = AutoMovieEngineEditorial.cutSequence(
      {
        sequence: { id: "cut", name: "Handoff" },
        fps: 24,
        entries: [
          {
            shot: shot.id,
            trim: { start: 1, duration: 2 },
            playbackRate: 2,
            transition: null,
          },
        ],
        requiredEvents: [{ entry: 0, event: cue.id }],
        pacing: "Lead with the offer.",
        continuity: "Keep the same object in view.",
      },
      [shot],
    );
    if (!cut.success) throw new Error("Expected the cue cut to be admitted");
    const discontinuities: readonly IAutoMovieClassifyPlaybackBoundary.IDiscontinuity[] =
      [{ shot: shot.id, seconds: 1.625 }];
    const playback: IAutoMovieRenderFilmProduction["playback"] = {
      sequence: cut.value.sequence,
      timeline: AutoMovieEngineEditorial.sequenceTimeline(cut.value.sequence, [shot]),
      discontinuities,
    };
    const withShots: IAutoMovieRenderDrawScene =
      await selectFilmSubject(
        "film",
        film({ playback: { ...playback, shots: [shot] } }).film,
      ).create();
    try {
      assert.deepEqual(withShots.playedCues, [
        { ...cue, entry: 0, shot: "handoff", shotTime: 2, globalTime: 0.5 },
      ]);
    } finally {
      withShots.dispose();
    }
    const prefix: IAutoMovieRenderDrawScene = await selectFilmSubject("film", film({
      playback: {
        ...playback,
        sequence: {
          ...playback.sequence,
          shots: [
            ...playback.sequence.shots,
            { ...playback.sequence.shots[0]!, shot: "missing" },
            { ...playback.sequence.shots[0]! },
          ],
        },
        shots: [shot],
      },
    }).film).create();
    try {
      assert.deepEqual(prefix.playedCues, [
        { ...cue, entry: 0, shot: "handoff", shotTime: 2, globalTime: 0.5 },
      ]);
      const diagnostics = prefix.inspectPlaced?.({
        time: { filmTime: 0.5 }, scene: prefix.scene, camera: prefix.camera,
        width: prefix.width, height: prefix.height, mode: "viewer",
      });
      assert.equal(diagnostics?.findings.find(({ check }) => check === "playback-cue-admission")?.source?.path,
        "$input.sequence.shots[1].shot");
    } finally {
      prefix.dispose();
    }
    const withoutShots: IAutoMovieRenderDrawScene =
      await selectFilmSubject("film", film({ playback }).film).create();
    try {
      assert.deepEqual(withoutShots.cut,
        playback.timeline,
      );
      assert.deepEqual(withoutShots.playedCues,
        undefined,
      );
      assert.ok(withoutShots.trailDiscontinuities === discontinuities,
      );
    } finally {
      withoutShots.dispose();
    }
  });

  test("draws each declared shot's effects and water at its shot second, bit-exactly again at that second", async (): Promise<void> => {
    const effects: IAutoMovieCompiledEffect[] = AutoMovieEngineEffect.materializeCompiledEffects({
      type: "shot",
      contract: {
        id: "pond",
        beat: "beat",
        source: { module: "test", export: "pond" },
        durationSeconds: 2,
        participants: [],
        opening: [],
        closing: [],
        camera: { intent: "frame", requiredSubjects: [], maxOcclusionRatio: 1 },
        events: [],
        reviewFrames: [],
      },
      world: filmEffectWorld(),
      fixedStepSeconds: 1 / 24,
      cues: [{ id: "mist", zone: "yard", start: 0, end: 2, intensity: { from: 1, to: 1 } }],
    });
    // A walled two-cell dam with one upward jet, flowing from step zero.
    const dam: IAutoMovieFluidDomain = {
      version: 1,
      id: "dam",
      units: "meter",
      grid: { columns: 2, rows: 1, cellX: 1, cellZ: 1, origin: { x: 0, y: 0, z: 0 } },
      solver: { fixedStepDuration: 0.1, gravity: 10, drag: 0, dryDepth: 0, referenceDepth: 1, maxSteps: 20 },
      boundaries: { xMin: "wall", xMax: "wall", zMin: "wall", zMax: "wall" },
      bed: [0, 0],
      depth: [1, 0],
      solid: [false, false],
      sources: [],
      drains: [],
      sprays: [
        {
          id: "jet",
          column: 0,
          row: 0,
          rate: 10,
          lifetime: 1,
          speed: 1,
          direction: { x: 0, y: 1, z: 0 },
          spread: 0,
          size: 0.02,
          seed: 7,
          maxParticles: 4,
          lodDistance: 1,
        },
      ],
    };
    const pool: IAutoMovieWaterFeature = {
      id: "pool",
      environment: "house",
      space: "court",
      domain: "dam",
      kind: "pond",
      mode: "flowing",
      boundaries: [],
      material: null,
    };
    // Film second s shows shot second 0.25 + 2 s.
    const playback: IAutoMovieRenderFilmProduction["playback"] = {
      sequence: { id: "q", name: null, shots: [], fps: 24 },
      timeline: {
        entries: [{ entry: 0, shot: "pond", start: 0, played: 0.875, offset: 0.25, playbackRate: 2 }],
        runtime: 0.875,
      },
    };
    const mounted: IAutoMovieRenderDrawScene = await selectFilmSubject(
      "f",
      film({ playback, shotEffects: { pond: { effects, fluidDomains: [dam], waterFeatures: [pool] } } }).film,
    ).create();
    const group: THREE.Object3D | undefined = mounted.scene.getObjectByName("shot-effects");
    assert.ok(group !== undefined);
    const drawn = (): { name: string; visible: boolean; values: number[] }[] =>
      group.children.map((object: THREE.Object3D) => {
        const values: number[] = [];
        if (object instanceof THREE.InstancedMesh) {
          values.push(...object.instanceMatrix.array.slice(0, object.count * 16));
          values.push(...object.geometry.getAttribute("automovieOpacity").array.slice(0, object.count));
        } else if (object instanceof THREE.Mesh || object instanceof THREE.Points)
          values.push(...object.geometry.getAttribute("position").array);
        return { name: object.name, visible: object.visible, values };
      });
    try {
      assert.deepEqual(
        group.children.map((object: THREE.Object3D): string => object.name),
        ["effect:yard:mist", "water:dam", "water-spray"],
      );
      await mounted.seekShot!("pond", 0.5, 0.125);
      const early = drawn();
      assert.deepEqual(
        early.filter((object) => !object.visible || object.values.length === 0).map((object) => object.name),
        [],
      );
      const water: THREE.Object3D | undefined = group.getObjectByName("water:dam");
      assert.ok(water instanceof THREE.Mesh);
      const bounds: THREE.Box3 | null = water.geometry.boundingBox;
      assert.ok(bounds !== null);
      assert.deepEqual([bounds.min.x, bounds.max.x, bounds.min.z, bounds.max.z], [0, 2, 0, 1]);
      await mounted.seekShot!("pond", 1, 0.375);
      assert.notDeepStrictEqual(drawn(), early);
      // The film second 0.125 shows the same shot second, replayed from zero.
      await mounted.seek(0.125);
      assert.deepStrictEqual(drawn(), early);
      await mounted.seekShot!("other", 0.5, 0.125);
      assert.ok(group.children.every((object: THREE.Object3D): boolean => !object.visible));
    } finally {
      mounted.dispose();
    }
    assert.equal(mounted.scene.getObjectByName("shot-effects"), undefined);
  });

  test("lowers the contact its played shot realizes onto the film's frames, and the mix plays it with no cue", async (): Promise<void> => {
    // A wooden door 3 m in front of the shot camera is knocked at shot second
    // 2; an earlier contact at shot second 0.5 falls before the trim.
    const base: IAutoMovieCompiledShotSource = createCompiledShotSourceFixture();
    const identity = {
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    };
    const compiled: IAutoMovieCompiledShotSource = {
      ...base,
      eventSamples: [
        { id: "early", time: 0.5 },
        { id: "knock", time: 2 },
      ],
      scene: {
        ...base.scene,
        nodes: [
          {
            id: "door",
            model: "door-model",
            transform: { ...identity, translation: { x: 0, y: 0, z: -3 } },
            motion: null,
            pose: null,
          },
        ],
        cameras: [
          {
            id: "cam",
            transform: { ...identity, translation: { x: 0, y: 0, z: 0 } },
            fovY: 50,
            near: 0.1,
            far: 100,
            depthPrecision: { minimumDepthBits: 24, maximumStepMeters: 100 },
          },
        ],
      },
      models: [
        {
          id: "door-model",
          name: null,
          origin: "generated",
          parts: [
            {
              id: "leaf",
              name: null,
              geometry: {
                type: "primitive",
                shape: { type: "box", width: 0.9, height: 2, depth: 0.04 },
              },
              material: "surface",
              attachedBone: null,
              transform: null,
            },
          ],
          skeleton: null,
          body: null,
          materials: [],
          asset: null,
          acoustic: "wood",
        },
      ],
      shot: { ...base.shot, duration: 4 },
    };
    const contact = (id: string): IAutoMovieShotEventContract => ({
      id,
      kind: "contact",
      window: { from: 0, to: 4 },
      subjects: ["door"],
      predicates: [],
    });
    const eventSound: IAutoMovieRenderFilmProduction.IEventSound = {
      shots: {
        [compiled.shot.id]: {
          contract: { events: [contact("early"), contact("knock")] },
          compiled,
        },
      },
    };
    const shot: IAutoMovieShot = {
      id: compiled.shot.id,
      name: null,
      scene: "scene",
      camera: "cam",
      cameraMotion: null,
      performances: [],
      objectMotions: [],
      duration: 4,
    };
    const cut: IAutoMovieCut = AutoMovieEngineEditorial.cutSequence(
      {
        sequence: { id: "cut", name: "Knock" },
        fps: 24,
        entries: [
          {
            shot: shot.id,
            trim: { start: 1, duration: 2 },
            playbackRate: 2,
            transition: null,
          },
        ],
        requiredEvents: [],
        pacing: "Hold on the door.",
        continuity: "Keep the door in view.",
      },
      [shot],
    );
    if (!cut.success) throw new Error("Expected the knock cut to be admitted");
    const subject: IAutoMovieRenderDrawScene = await selectFilmSubject(
      "film",
      film({
        eventSound,
        playback: {
          sequence: cut.value.sequence,
          timeline: AutoMovieEngineEditorial.sequenceTimeline(cut.value.sequence, [
            shot,
          ]),
        },
      }).film,
    ).create();
    let lowered: IAutoMovieMixFilmSound.IEvents;
    try {
      const prepared: IAutoMovieMixFilmSound.IEventPreparation = subject.prepareSoundEvents!();
      assert.ok(prepared.success);
      lowered = prepared.value;
    } finally {
      subject.dispose();
    }
    // The trimmed entry plays shot second 1 onward at twice the rate from
    // film second zero, so shot second 2 sounds at film second 0.5: frame 12.
    assert.deepEqual(lowered.events.map(
        (event: IAutoMovieProductionSoundEvent): [string, number, string[]] => [
          event.id,
          event.frame,
          event.contact!.participants.map(
            (
              participant: IAutoMovieProductionSoundEvent.IContactParticipant,
            ): string => participant.material,
          ),
        ],
      ), [["0:shot:fixture:knock", 12, ["wood"]]]);
    assert.ok(nclose(lowered.events[0]!.distanceMeters, 3, 1e-12));

    // Without playback, the shot plays from film second zero: both contacts.
    const whole: IAutoMovieRenderDrawScene = await selectFilmSubject(
      "film",
      film({ eventSound }).film,
    ).create();
    try {
      const prepared: IAutoMovieMixFilmSound.IEventPreparation = whole.prepareSoundEvents!();
      assert.ok(prepared.success);
      assert.deepEqual(prepared.value.events.map(
          (event: IAutoMovieProductionSoundEvent): number => event.frame,
        ), [12, 48]);
    } finally {
      whole.dispose();
    }

    const mixed: IAutoMovieMixFilmSound.IResult = requireVideoValue(await mixFilmSound({
      sound: { lines: [], cues: [], speakers: [] },
      frameRate: { numerator: 24, denominator: 1 },
      totalFrames: 96,
      read: async (path: string): Promise<Uint8Array> => {
        throw new Error(`unexpected read of ${path}`);
      },
      events: lowered,
    }));
    assert.deepEqual(mixed.plan.events, lowered.events);
    assert.ok(mixed.analysis.samplePeak > 0, "the knock is audible in the mix");
  });
});
