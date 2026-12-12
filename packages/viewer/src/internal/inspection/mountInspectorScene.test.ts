import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieCapturePlanRequest,
  IAutoMovieInspectionDiagnostics,
  IAutoMovieInspectionLegendEntry,
  IAutoMovieInspectionPick,
  IAutoMovieInspectionTrail,
  IAutoMovieMark,
  IAutoMovieMotionError,
  IAutoMoviePlaybackEvent,
  IAutoMovieResult,
} from "@automovie/interface";
import {
  AutoMovieRenderFilm,
  type IAutoMovieRenderDrawScene,
  type IAutoMovieRenderFilmProduction,
} from "@automovie/render";
import {
  AutoMovieViewerInspectorPlayhead,
  type IAutoMovieViewerInspectorScene,
  type IAutoMovieViewerInspectorSceneHost,
} from "../../index";
import * as THREE from "three";

import { createRecordedFilmSubject } from "../test/render/createRecordedFilmSubject";
import { filmResponseRendererFields } from "../test/viewer/filmResponseRendererFields";
import { InspectorMountRecording } from "../test/viewer/InspectorMountRecording";
import { nrows } from "../test/render/nrows";

import { describeInspectorPicks } from "./describeInspectorPicks";
import { mountInspectorScene } from "./mountInspectorScene";
import { readInspectorAddress } from "./readInspectorAddress";

describe("scene mount lifecycle", () => {
  // The recorded instance marks its axis and a contact on [1, 1.25) seconds.
  const request: IAutoMovieCapturePlanRequest = readInspectorAddress("marks=contact&at=0.25");

  test("disposes an instance that arrives after its mount and reports only the surviving mount", async (): Promise<void> => {
    const host = new InspectorMountRecording.Host();
    const playhead = new AutoMovieViewerInspectorPlayhead();
    const first = new InspectorMountRecording.Subject(2);
    const firstReport = new InspectorMountRecording.Report();
    mountInspectorScene({
      name: "recorded", subject: first, request, playhead, host, report: firstReport,
    }).dispose();
    const second = new InspectorMountRecording.Subject(2);
    const report = new InspectorMountRecording.Report();
    const mounted = mountInspectorScene({
      name: "recorded", subject: second, request, playhead, host, report,
    });
    try {
      await first.arrive();
      await second.arrive();
      assert.equal(first.disposed, 1);
      assert.deepEqual([host.renderers.length, host.frames.size], [1, 1]);
      assert.equal(firstReport.facts.length, 0);
      assert.equal(report.facts.length, 1);
      // A declared kind is admitted before any contact mark appears.
      assert.deepEqual(report.refusals, []);
      const facts: IAutoMovieViewerInspectorScene.IFacts = report.facts[0]!;
      assert.deepEqual(facts.markKinds, ["contact"]);
      assert.deepEqual(facts.paths, ["hero", "prop", "hero/axis"]);
      assert.equal(facts.marks.length, 1);
      assert.equal(facts.marks[0]!.kind, "curve/axis");
      assert.ok(facts.views.includes("front"));
      assert.deepEqual(
        [playhead.getSnapshot().durationSeconds, playhead.getSnapshot().seconds],
        [2, 0.25],
      );
    } finally {
      mounted.dispose();
    }
  });

  test("draws only on change and renders again for a new canvas size", async (): Promise<void> => {
    const { host, subject, mounted } = await mountRecorded(request);
    try {
      const renderer = host.renderers[0]!;
      await host.run(0);
      assert.equal(renderer.renders, 1);
      assert.equal(subject.instance!.seeks.at(-1), 0.25);
      await host.run(16);
      assert.equal(renderer.renders, 1);
      host.width = 800;
      await host.run(32);
      assert.deepEqual([renderer.sizes.at(-1), renderer.renders], [[800, 360], 2]);
    } finally {
      mounted.dispose();
    }
  });

  test("advances playback by elapsed frame time and stops at the duration", async (): Promise<void> => {
    const { host, playhead, subject, mounted } = await mountRecorded(request);
    try {
      await host.run(32);
      playhead.play();
      await host.run(532);
      assert.equal(subject.instance!.seeks.at(-1), 0.75);
      await host.run(10_000);
      assert.deepEqual([playhead.getSnapshot().seconds, playhead.getSnapshot().playing], [2, false]);
    } finally {
      mounted.dispose();
    }
  });

  test("refuses an unmatched mark pattern with the drawn request and draws an accepted one", async (): Promise<void> => {
    const { host, playhead, report, mounted } = await mountRecorded(request);
    try {
      const renderer = host.renderers[0]!;
      await host.run(0);
      mounted.apply(readInspectorAddress("marks=nothing"));
      assert.equal(report.refusals.length, 1);
      assert.equal(report.refusals[0]![0], request);
      mounted.apply(readInspectorAddress("marks=contact*&at=1"));
      assert.equal(report.refusals.length, 1);
      assert.deepEqual(report.legends.at(-1), []);
      assert.equal(playhead.getSnapshot().seconds, 1);
      const drawn: number = renderer.renders;
      await host.run(100);
      assert.equal(renderer.renders, drawn + 1);
      assert.ok(
        report.legends.at(-1)!.some(
          (entry: IAutoMovieInspectionLegendEntry): boolean => entry.label === "contact" && entry.count === 1,
        ),
      );
    } finally {
      mounted.dispose();
    }
  });

  test("holds other seeks and drawing while a seek is pending, then seeks the newest second", async (): Promise<void> => {
    const { host, playhead, report, subject, mounted } = await mountRecorded(
      readInspectorAddress("marks=contact*&at=1"),
    );
    try {
      const renderer = host.renderers[0]!;
      await host.run(0);
      const drawn: number = renderer.renders;
      const instance = subject.instance!;
      instance.hold = true;
      playhead.seek(1.5);
      await host.run(16);
      assert.equal(instance.seeks.at(-1), 1.5);
      assert.equal(renderer.renders, drawn);
      playhead.seek(1.75);
      const started: number = instance.seeks.length;
      await host.run(32);
      assert.equal(instance.seeks.length, started);
      instance.hold = false;
      await instance.settle();
      // The completed seek draws its expired contact second with no contact.
      assert.deepEqual(report.legends.at(-1), []);
      assert.equal(renderer.renders, drawn + 1);
      await host.run(48);
      assert.deepEqual([instance.seeks.at(-1), renderer.renders], [1.75, drawn + 2]);
    } finally {
      mounted.dispose();
    }
  });

  test("cancels a pending seek on dispose, releases once and leaves one renderer to a later mount", async (): Promise<void> => {
    const { host, playhead, subject, mounted } = await mountRecorded(request);
    const renderer = host.renderers[0]!;
    await host.run(0);
    const drawn: number = renderer.renders;
    const instance = subject.instance!;
    instance.hold = true;
    playhead.seek(0.5);
    await host.run(16);
    mounted.dispose();
    await instance.settle();
    assert.equal(renderer.renders, drawn);
    assert.equal(host.frames.size, 0);
    assert.deepEqual(instance.scene.children.map((child: THREE.Object3D): string => child.name), ["hero", "prop"]);
    assert.deepEqual([renderer.disposed, subject.disposed], [1, 1]);
    mounted.dispose();
    assert.deepEqual([renderer.disposed, subject.disposed], [1, 1]);

    const third = new InspectorMountRecording.Subject(2);
    const again = mountInspectorScene({
      name: "recorded", subject: third, request, playhead, host, report: new InspectorMountRecording.Report(),
    });
    await third.arrive();
    assert.equal(alive(host), 1);
    assert.equal(host.frames.size, 1);
    again.dispose();
  });

  test("reports a failed creation and a zero duration without a live renderer", async (): Promise<void> => {
    const host = new InspectorMountRecording.Host();
    const playhead = new AutoMovieViewerInspectorPlayhead();
    const failing = new InspectorMountRecording.Subject(2);
    const failed = new InspectorMountRecording.Report();
    mountInspectorScene({ name: "recorded", subject: failing, request, playhead, host, report: failed });
    await failing.fail(new Error("no such film"));
    assert.deepEqual(failed.errors, ["no such film"]);

    const empty = new InspectorMountRecording.Subject(0);
    const invalid = new InspectorMountRecording.Report();
    mountInspectorScene({ name: "recorded", subject: empty, request, playhead, host, report: invalid });
    await empty.arrive();
    assert.equal(invalid.errors.length, 1);
    assert.ok(invalid.errors[0]!.includes("duration"), invalid.errors[0]);
    assert.equal(empty.disposed, 1);
    assert.equal(alive(host), 0);
  });
});

describe("scene mount cameras", () => {
  /**
   * A five-metre eye distance and a 2:1 raster give the origin a horizontal
   * NDC of -seconds / (10 tan(fov / 2)) on the track view.
   */
  function mountTrack(): {
    host: InspectorMountRecording.Host;
    playhead: AutoMovieViewerInspectorPlayhead;
    report: InspectorMountRecording.Report;
    film: THREE.PerspectiveCamera;
    track: IAutoMovieCapturePlanRequest;
    mounted: IAutoMovieViewerInspectorScene;
  } {
    const host = new InspectorMountRecording.Host();
    const playhead = new AutoMovieViewerInspectorPlayhead();
    const report = new InspectorMountRecording.Report();
    const film = new THREE.PerspectiveCamera();
    film.position.z = 5;
    const instance: IAutoMovieRenderDrawScene = {
      scene: new THREE.Scene(),
      camera: film,
      width: 100,
      height: 50,
      durationSeconds: 2,
      fps: 30,
      views: {
        track: (seconds: number) => ({
          position: { x: seconds, y: 0, z: 5 },
          target: { x: seconds, y: 0, z: 0 },
        }),
      },
      seek: async (seconds: number): Promise<void> => {
        film.fov = seconds < 1 ? 90 : 60;
        film.updateProjectionMatrix();
      },
      dispose: (): void => {},
    };
    const track: IAutoMovieCapturePlanRequest = readInspectorAddress("views=track");
    const mounted = mountInspectorScene({
      name: "recorded",
      subject: { create: async (): Promise<IAutoMovieRenderDrawScene> => instance },
      request: track,
      playhead,
      host,
      report,
    });
    return { host, playhead, report, film, track, mounted };
  }

  test("draws every placement of a moving named view through one camera that takes the placed lens", async (): Promise<void> => {
    const { host, playhead, report, mounted } = mountTrack();
    try {
      await settle();
      const renderer = host.renderers[0]!;
      const origin = new THREE.Vector3();
      for (let index: number = 0; index < 8; ++index) {
        const seconds: number = index / 8;
        playhead.seek(seconds);
        await host.run(index * 16);
        const x: number = origin.clone().project(renderer.cameras.at(-1)!).x;
        assert.ok(nclose(x, -seconds / 10, 1e-9), `placement ${seconds}: ${x}`);
      }
      assert.equal(renderer.cameras.length, 8);
      assert.equal(new Set(renderer.cameras.map((camera: THREE.Camera): number => camera.id)).size, 1);
      const perspective: THREE.Camera = renderer.cameras[0]!;
      playhead.seek(1);
      await host.run(128);
      assert.equal(renderer.cameras.at(-1), perspective);
      // A 60 degree field has tan(fov / 2) = 1 / sqrt 3.
      assert.ok(nclose(origin.clone().project(perspective).x, -Math.sqrt(3) / 10, 1e-9));
      assert.deepEqual(report.errors, []);
    } finally {
      mounted.dispose();
    }
  });

  test("gives fixed orthographic views their own camera and returns to the named and film cameras", async (): Promise<void> => {
    const { host, report, film, track, mounted } = mountTrack();
    try {
      await settle();
      const renderer = host.renderers[0]!;
      await host.run(0);
      const perspective: THREE.Camera = renderer.cameras.at(-1)!;
      mounted.apply(readInspectorAddress("views=0,0,5:0,0,0@ortho=0.1"));
      await host.run(16);
      const ortho: THREE.Camera = renderer.cameras.at(-1)!;
      assert.notEqual(ortho.id, perspective.id);
      // At 0.1 m per pixel a 100 by 50 raster spans 10 by 5 m.
      const point = new THREE.Vector3(2, 1, 0);
      const first = point.clone().project(ortho);
      assert.ok(nclose(first.x, 0.4, 1e-9) && nclose(first.y, 0.4, 1e-9), `${first.x}, ${first.y}`);
      mounted.apply(readInspectorAddress("views=0,0,6:0,0,0@ortho=0.2@up=1,0,0"));
      await host.run(32);
      assert.equal(renderer.cameras.at(-1), ortho);
      // Up along +x rolls the picture a quarter turn at twice the scale.
      const rolled = point.clone().project(ortho);
      assert.ok(nclose(rolled.x, -0.1, 1e-9) && nclose(rolled.y, 0.4, 1e-9), `${rolled.x}, ${rolled.y}`);
      mounted.apply(track);
      await host.run(48);
      assert.equal(renderer.cameras.at(-1), perspective);
      mounted.apply(readInspectorAddress("views=film"));
      await host.run(64);
      assert.equal(renderer.cameras.at(-1), film);
      assert.deepEqual(report.errors, []);
    } finally {
      mounted.dispose();
    }
  });
});

describe("scene mount picks", () => {
  /**
   * The camera stands 8 m back on +Z with a 40 degree vertical field at 16:9,
   * so u = 0.3 meets the quads' plane at x = -0.4 * 8 tan 20 deg * 16 / 9,
   * inside the hero's [-3, -1]; u = 0.5 passes between the quads.
   */
  const x: number = -0.4 * 8 * Math.tan(Math.PI / 9) * (16 / 9);
  const address: string = "at=0&shade=clay&pick=0.3:0.5,0.5:0.5,0.7:0.5";

  async function mountPicks(): Promise<{
    host: InspectorMountRecording.Host;
    playhead: AutoMovieViewerInspectorPlayhead;
    subject: InspectorMountRecording.Subject;
    report: PickReport;
    request: IAutoMovieCapturePlanRequest;
    mounted: IAutoMovieViewerInspectorScene;
  }> {
    const subject = new InspectorMountRecording.Subject(4);
    const host = new InspectorMountRecording.Host();
    const report = new PickReport();
    const playhead = new AutoMovieViewerInspectorPlayhead();
    const request = readInspectorAddress(address);
    const mounted = mountInspectorScene({ subject, name: "quads", request, playhead, host, report });
    await subject.arrive();
    await host.run(0);
    return { host, playhead, subject, report, request, mounted };
  }

  test("reports each point's ordered hits with the delivered material under the clay shade", async (): Promise<void> => {
    const { subject, report, mounted } = await mountPicks();
    try {
      assert.deepEqual(report.errors, []);
      assert.equal(report.picked.length, 1);
      const { picks, seconds } = report.picked[0]!;
      assert.equal(seconds, 0);
      assert.deepEqual(picks.map((pick: IAutoMovieInspectionPick) => pick.point), [
        { u: 0.3, v: 0.5 }, { u: 0.5, v: 0.5 }, { u: 0.7, v: 0.5 },
      ]);
      assert.deepEqual(
        picks.map((pick: IAutoMovieInspectionPick) =>
          pick.hits.map((hit) => [hit.path, hit.node, hit.material, hit.materialType, hit.opaque]),
        ),
        [
          [["hero", "hero", null, "MeshBasicMaterial", true]],
          [],
          [["prop", "prop", null, "MeshBasicMaterial", true]],
        ],
      );
      const hit = picks[0]!.hits[0]!;
      assert.ok(nclose(hit.depth, 8, 1e-9), `depth ${hit.depth}`);
      assert.ok(nclose(hit.point.x, x, 1e-9) && nclose(hit.point.y, 0, 1e-9) && nclose(hit.point.z, 0, 1e-9));
      const hero = subject.instance!.scene.getObjectByName("hero") as THREE.Mesh;
      assert.equal((hero.material as THREE.Material).type, "MeshLambertMaterial");
    } finally {
      mounted.dispose();
    }
  });

  test("describes each pick at its picture fractions and leaves an unreported pick unanswered", async (): Promise<void> => {
    const { report, request, mounted } = await mountPicks();
    try {
      const { picks } = report.picked[0]!;
      const at = (value: number): number => Number(value.toFixed(3));
      assert.deepEqual(describeInspectorPicks(request.inspection.pick, picks), [
        {
          label: "1", left: "30%", top: "50%", point: "u 0.3, v 0.5",
          hits: [`hero · node hero · material (unnamed) MeshBasicMaterial · opaque · depth 8 m · at ${at(x)}, 0, 0`],
          skipped: [],
        },
        { label: "2", left: "50%", top: "50%", point: "u 0.5, v 0.5", hits: [], skipped: [] },
        {
          label: "3", left: "70%", top: "50%", point: "u 0.7, v 0.5",
          hits: [`prop · node prop · material (unnamed) MeshBasicMaterial · opaque · depth 8 m · at ${at(-x)}, 0, 0`],
          skipped: [],
        },
      ]);
      assert.deepEqual(describeInspectorPicks(request.inspection.pick, []).map((entry) => entry.hits), [null, null, null]);
    } finally {
      mounted.dispose();
    }
  });

  test("clears the report once when playing", async (): Promise<void> => {
    const { host, playhead, report, mounted } = await mountPicks();
    try {
      playhead.play();
      await host.run(100);
      await host.run(200);
      assert.deepEqual(report.picked.slice(1).map((entry: IPicked) => entry.picks), [[]]);
    } finally {
      mounted.dispose();
    }
  });
});

describe("scene mount motion trails", () => {
  /*
   * The two-shot subject cuts at output 2 s. The trail grid at 2 is 1.5, 2 and
   * 2.5; output frames 36, 48 and 60 and shot clocks 2.5, 0 and 0.5 tell the
   * entries apart. A newer unselected request seeks to 3 and a later playing
   * tick to 3.25.
   */
  test("reads a selected trail across the cut, discards it for a late request and plays only the pose", async (): Promise<void> => {
    const { subject, calls } = createRecordedFilmSubject({ transition: null, seekShot: true, optics: false });
    const reads: number[] = [];
    subject.inspectMotionTrail = {
      read(query) {
        reads.push(query.time.filmTime);
        return { forwardAxis: { x: 0, y: 0, z: 1 } };
      },
    };
    const seek = subject.seek;
    let hold: Promise<void> | undefined;
    subject.seek = async (seconds: number): Promise<void> => {
      await seek(seconds);
      if (seconds === 1.5) await hold;
    };
    let release: () => void = (): void => {};
    const held: Promise<void> = new Promise<void>((resolve: () => void): void => {
      release = resolve;
    });
    const playhead = new AutoMovieViewerInspectorPlayhead();
    let frame: ((now: number) => void) | undefined;
    let paints: number = 0;
    let legend: readonly IAutoMovieInspectionLegendEntry[] = [];
    const errors: string[] = [];
    const reports: { trails: readonly IAutoMovieInspectionTrail[]; seconds: number; paints: number }[] = [];
    const mounted = mountInspectorScene({
      name: "two shots",
      subject: { create: async () => subject },
      request: readInspectorAddress("at=2&trail=hero&reach=.5&ticks=2&marks=trail,trail/now"),
      playhead,
      host: {
        size: () => ({ width: 64, height: 36, pixelRatio: 1 }),
        requestFrame: (callback) => {
          frame = callback;
          return 1;
        },
        cancelFrame: () => {
          frame = undefined;
        },
        createRenderer: () => ({
          compositor: null,
          renderer: {
            ...filmResponseRendererFields(),
            localClippingEnabled: false,
            setPixelRatio: () => {},
            setSize: () => {},
            dispose: () => {},
            render: () => {
              paints++;
            },
          },
        }),
      },
      report: {
        ready: () => {},
        legend: (entries) => {
          legend = entries;
        },
        labels: () => {},
        motionTrails: (trails, seconds) => {
          reports.push({ trails, seconds, paints });
        },
        error: (message) => {
          if (message !== null) errors.push(message);
        },
        refused: (_request, error) => {
          errors.push(error);
        },
      },
    });
    const positions = (): number[][] =>
      calls.splice(0).filter(({ name }) => name === "seek" || name === "seekShot").map(({ numbers }) => numbers);
    try {
      await settle();
      assert.ok(nrows(positions(), [[2]]), "present origin");
      frame!(0);
      await settle();
      assert.ok(nrows(positions(), [[2], [1.5], [2], [2.5], [2]]), "sampled origins");
      assert.equal(playhead.getSnapshot().seconds, 2);
      assert.equal(paints, 1);
      assert.deepEqual(legend.map(({ label, count }) => [label, count]), [
        ["trail", 2],
        ["trail at the drawn second", 1],
      ]);
      assert.ok(nrows([reads], [[1.5, 2, 2.5]]), "source reads");
      assert.equal(reports.length, 1);
      assert.equal(reports[0]!.seconds, 2);
      assert.equal(reports[0]!.paints, 1);
      assert.deepEqual(
        reports[0]!.trails.map(({ motion, positions }) => ({
          positions,
          samples: motion?.samples.map(({ time, entry, forward, support }) => ({ time, entry, forward, support })),
        })),
        [
          {
            positions: [-1, 0, -5],
            samples: [
              {
                time: { filmTime: 1.5, outputFrame: 36, shot: { path: "shot:a", time: 2.5 } },
                entry: 0, forward: { x: 0, y: 0, z: 1 }, support: undefined,
              },
            ],
          },
          {
            positions: [1, 0, -5, 1, 0, -5],
            samples: [
              {
                time: { filmTime: 2, outputFrame: 48, shot: { path: "shot:b", time: 0 } },
                entry: 1, forward: { x: 0, y: 0, z: 1 }, support: undefined,
              },
              {
                time: { filmTime: 2.5, outputFrame: 60, shot: { path: "shot:b", time: 0.5 } },
                entry: 1, forward: { x: 0, y: 0, z: 1 }, support: undefined,
              },
            ],
          },
        ],
      );

      hold = held;
      mounted.apply(readInspectorAddress("at=2&trail=hero&reach=1&ticks=2&marks=trail,trail/now"));
      frame!(100);
      await settle();
      assert.ok(nrows(positions(), [[2], [1], [1.5]]), "late origins");
      mounted.apply(readInspectorAddress("at=3"));
      release();
      await settle();
      // The held trail is discarded without a paint.
      assert.equal(paints, 1);
      assert.ok(nrows(positions(), []), "no origins");
      assert.equal(playhead.getSnapshot().seconds, 3);
      frame!(200);
      await settle();
      assert.equal(paints, 2);
      assert.ok(nrows(positions(), [[3]]), "settled origin");
      assert.deepEqual(legend, []);

      playhead.play();
      frame!(450);
      await settle();
      assert.equal(paints, 3);
      assert.ok(nrows(positions(), [[3.25]]), "played origin");
      assert.deepEqual(reports.slice(1), [{ trails: [], seconds: 2, paints: 1 }]);
      assert.ok(nrows([reads], [[1.5, 2, 2.5, 1]]), "all source reads");
      assert.deepEqual(errors, []);
    } finally {
      release();
      mounted.dispose();
    }
  });
});

describe("scene mount cross dissolve", () => {
  /*
   * Shot A runs from 0 to 2 s on its clock 1 + t; shot B enters at 1 s through
   * a one-second cross dissolve. At 1.25 the outgoing A dominates, at 1.75 the
   * incoming B.
   */
  test("places the dominant shot last, observes its sample and reads marks only when requested", async (): Promise<void> => {
    const recorded = createRecordedFilmSubject({
      transition: { kind: "crossDissolve", duration: 1 },
      seekShot: true,
      optics: false,
    });
    const calls: createRecordedFilmSubject.ICall[] = recorded.calls;
    const subject: IAutoMovieRenderDrawScene = {
      ...recorded.subject,
      playedCues: [0, 1].map(
        (entry: number): IAutoMoviePlaybackEvent => ({
          id: "contact",
          kind: "attach",
          source: "scriptedCue",
          time: entry === 0 ? 2.25 : 0.75,
          shotTime: entry === 0 ? 2.25 : 0.75,
          globalTime: entry === 0 ? 1.25 : 1.75,
          entry,
          shot: entry === 0 ? "shot:a" : "shot:b",
          actor: "actor",
          target: "actor",
          object: null,
          point: null,
          actionIndex: 0,
          reaction: null,
        }),
      ),
      place: (seconds: number): void => {
        calls.push({ name: "place", shot: null, numbers: [seconds] });
      },
      inspectPlaced: (sample: IAutoMovieRenderDrawScene.IPlacedSample): IAutoMovieInspectionDiagnostics => {
        calls.push({
          name: "inspect",
          shot: null,
          numbers: [sample.time.filmTime, sample.place === undefined ? 0 : 1],
        });
        return { scope: "film", time: sample.time, findings: [], coverage: [] };
      },
      markKinds: ["contact"],
      marks: (seconds: number): readonly IAutoMovieMark[] => {
        calls.push({ name: "marks", shot: null, numbers: [seconds] });
        return [];
      },
    };
    let frame: ((nowMs: number) => void) | undefined;
    const host: IAutoMovieViewerInspectorSceneHost = {
      size: (): IAutoMovieViewerInspectorSceneHost.ISize => ({ width: 320, height: 180, pixelRatio: 1 }),
      requestFrame: (callback: (nowMs: number) => void): number => {
        frame = callback;
        return 1;
      },
      cancelFrame: (): void => {
        frame = undefined;
      },
      createRenderer: (): IAutoMovieViewerInspectorSceneHost.ICreated => ({
        compositor: null,
        renderer: {
          ...filmResponseRendererFields(),
          localClippingEnabled: false,
          setPixelRatio: (): void => {},
          setSize: (): void => {},
          dispose: (): void => {},
          render: (): void => {},
        },
      }),
    };
    const errors: string[] = [];
    const refusals: string[] = [];
    const playhead = new AutoMovieViewerInspectorPlayhead();
    const mounted = mountInspectorScene({
      subject: { create: async (): Promise<IAutoMovieRenderDrawScene> => subject },
      name: "film",
      request: readInspectorAddress("cue=contact&entry=0&marks=contact"),
      playhead,
      host,
      report: {
        ready: (): void => {},
        legend: (): void => {},
        labels: (): void => {},
        error: (message: string | null): void => {
          if (message !== null) errors.push(message);
        },
        refused: (_request, reason): void => {
          refusals.push(reason);
        },
      },
    });
    try {
      await settle();
      calls.length = 0;
      frame!(0);
      await settle();
      assert.deepEqual(errors, []);
      sameSteps(calls.splice(0), [
        step("seekShot", "shot:a", 2.25, 1.25),
        step("inspect", null, 1.25, 0),
        step("marks", null, 1.25),
      ]);

      mounted.apply(readInspectorAddress("cue=contact"));
      assert.ok(refusals[0]?.includes("entry 0 at 1.25 s, entry 1 at 1.75 s"), refusals[0]);
      assert.equal(playhead.getSnapshot().seconds, 1.25);
      mounted.apply(readInspectorAddress("cue=contact&entry=1"));
      frame!(16);
      await settle();
      assert.deepEqual(errors, []);
      sameSteps(calls.splice(0), [step("seek", null, 1.75), step("inspect", null, 1.75, 1)]);
    } finally {
      mounted.dispose();
    }
  });
});

/** The recording report, also keeping every picks report. */
class PickReport extends InspectorMountRecording.Report {
  /** Every picks report, in order. */
  public readonly picked: IPicked[] = [];

  /** Keep the picks and their second. */
  public picks(picks: readonly IAutoMovieInspectionPick[], seconds: number): void {
    this.picked.push({ picks, seconds });
  }
}

/** One picks report. */
/**
 * An opted-in subject keeps an inspection that leaves the observed scene
 * unchanged, and restores one that changes it before each observation.
 *
 * Scenarios:
 *
 * 1. Under the default request, three painted seconds render with one and the same
 *    inspection overlay group, so the inspection is applied once, and each
 *    observation sees the prop on its own layer.
 * 2. After a request that hides the prop, each of two observations still sees the
 *    prop on its own layer, and each painted second renders with a newly
 *    applied overlay group with the prop off every layer.
 * 3. Returning to a request that changes nothing applies it once more, then keeps
 *    it across the following seconds.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Describes the visible prop, the request that hides it and the return to an ordinary inspection while the diagnostic reader continues seeing the source pose.
 * @evidence contracts/development/testing.md#behavioral-verification Drives the normal Viewer mount with a recording draw host and a physical scene. Its observer records the original masks and the renderer records the current inspection object and applied masks.
 * @evidence contracts/development/testing.md#independent-expectations A stock prop begins on Three.js layer 0, bitmask 1. The explicit hide request sets its drawn mask to 0. Object identity across frames distinguishes the retained neutral overlay from the new overlay built for each changing pose.
 */
describe("scene mount inspection reapplication", () => {
  test("keeps an inspection that leaves the observed scene and restores one that changes it", async (): Promise<void> => {
    const scene: THREE.Scene = new THREE.Scene();
    const prop: THREE.Mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
    prop.name = "prop";
    scene.add(prop);
    const observedMasks: number[] = [];
    const subject: IAutoMovieRenderDrawScene = {
      scene,
      camera: new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 50),
      durationSeconds: 1,
      fps: 24,
      width: 640,
      height: 360,
      seek: async (): Promise<void> => {},
      inspectPlaced: (sample: IAutoMovieRenderDrawScene.IPlacedSample): IAutoMovieInspectionDiagnostics => {
        observedMasks.push(prop.layers.mask);
        return { scope: "s", time: sample.time, findings: [], coverage: [] };
      },
      dispose: (): void => {},
    };
    const rendered: { overlay: THREE.Object3D | undefined; mask: number }[] = [];
    let frame: FrameRequestCallback | undefined;
    const host: IAutoMovieViewerInspectorSceneHost = {
      size: (): IAutoMovieViewerInspectorSceneHost.ISize => ({ width: 320, height: 180, pixelRatio: 1 }),
      requestFrame: (callback: FrameRequestCallback): number => {
        frame = callback;
        return 1;
      },
      cancelFrame: (): void => {
        frame = undefined;
      },
      createRenderer: (): IAutoMovieViewerInspectorSceneHost.ICreated => ({
        compositor: null,
        renderer: {
          ...filmResponseRendererFields(),
          localClippingEnabled: false,
          setPixelRatio: (): void => {},
          setSize: (): void => {},
          dispose: (): void => {},
          render: (): void => {
            rendered.push({ overlay: scene.children.at(-1), mask: prop.layers.mask });
          },
        },
      }),
    };
    const playhead = new AutoMovieViewerInspectorPlayhead();
    const report = new InspectorMountRecording.Report();
    const mounted: IAutoMovieViewerInspectorScene = mountInspectorScene({
      subject: { create: async (): Promise<IAutoMovieRenderDrawScene> => subject },
      name: "s",
      request: readInspectorAddress("at=0"),
      playhead,
      host,
      report,
    });
    let timestamp: number = 0;
    async function visit(seconds: number): Promise<void> {
      playhead.seek(seconds);
      frame!((timestamp += 16));
      await drain();
    }
    try {
      await drain();

      // 1. The default request is applied once.
      for (const seconds of [0.25, 0.5, 0.75]) await visit(seconds);
      const kept: THREE.Object3D | undefined = rendered[0]?.overlay;
      assert.equal(rendered.length, 3);
      assert.ok(kept instanceof THREE.Group && kept.name !== "prop", "the default inspection draws an overlay group");
      assert.ok(rendered.every((entry): boolean => entry.overlay === kept), "the default inspection is kept across painted seconds");
      assert.ok(observedMasks.every((mask: number): boolean => mask === 1));

      // 2. A hiding request is restored for every observation.
      mounted.apply(readInspectorAddress("at=0.75&hide=prop"));
      for (const seconds of [0.25, 0.5]) await visit(seconds);
      const hiding: typeof rendered = rendered.slice(3);
      assert.equal(hiding.length, 2);
      assert.equal(new Set([kept, ...hiding.map((entry) => entry.overlay)]).size, 3, "a hiding inspection is re-applied after each observation");
      assert.ok(hiding.every((entry): boolean => entry.mask === 0));
      assert.ok(observedMasks.every((mask: number): boolean => mask === 1), "each observation sees the prop on its own layer");

      // 3. Back to a request that changes nothing.
      mounted.apply(readInspectorAddress("at=0.5"));
      for (const seconds of [0.25, 0.75]) await visit(seconds);
      const back: typeof rendered = rendered.slice(5);
      assert.ok(back.length >= 2);
      assert.equal(back.at(-1)!.overlay, back.at(-2)!.overlay, "the returning request is applied once and then kept");
      assert.equal(back.at(-1)!.mask, 1);
      assert.deepEqual([report.errors, report.refusals], [[], []]);
    } finally {
      mounted.dispose();
    }
  });
});

/**
 * An opted-in Inspector reads the actual asynchronous placement before its
 * review selection changes the scene.
 *
 * Scenarios:
 *
 * 1. The initial seek admits the subject. The framed draw's later pending seek
 *    emits no observation until it resolves.
 * 2. With an object hidden by the review request and a named review camera, the
 *    provider sees the original visibility, the settled world transform and the
 *    delivery camera at the delivery raster.
 * 3. One painted sample at frame three reports one confirmed error. Its red
 *    strokes are present only during the render, then leave the scene.
 * 4. Exact neighbors report the worst measured witness once when the episode
 *    closes. A backward replay paints the same cube without duplicate console
 *    evidence.
 * 5. Skipped frames and deferred coverage split episodes. After clearance, a new
 *    failure reports each of two pairs that share one actor.
 * 6. An off-grid playing streak reports its first visit once, and closes as one
 *    `playback` span of two painted samples when a seek interrupts it.
 *    Replaying its first visit is silent.
 * 7. Hidden witnesses draw no red stroke while the sample is still reported;
 *    showing them again redraws the cube. A pending seek completed after
 *    disposal produces no observation or draw.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Describes when a placed frame is observed, how review controls change the picture, and what exact frames, playing samples, missing coverage and disposal do to incident reports.
 * @evidence contracts/development/testing.md#behavioral-verification Mounts the Viewer scene with a real scene and a recording frame host. Drives a held seek, review visibility, repeated frames, playhead jumps and disposal, checking provider inputs, rendered witnesses and reported episodes.
 * @evidence contracts/development/testing.md#independent-expectations The film's 24 fps and 640 by 360 raster give frame three at 0.125 s and the delivery aspect. The fixture chooses the two reported pair identities and their ranks. Its 16 ms updates after 13/24 s determine the expected painted playback span.
 */
describe("scene mount placed diagnostics", () => {
  test("observes the settled placement before review edits and reports exact, playing and disposed episodes", async (): Promise<void> => {
    const scene: THREE.Scene = new THREE.Scene();
    const camera: THREE.PerspectiveCamera = new THREE.PerspectiveCamera(50, 1, 0.1, 50);
    const hero: THREE.Mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
    const prop: THREE.Mesh = new THREE.Mesh(hero.geometry, hero.material);
    hero.name = "hero";
    prop.name = "prop";
    scene.add(hero, prop);
    let seeks: number = 0;
    let completeSeek: ((value: undefined) => void) | undefined;
    const samples: IAutoMovieRenderDrawScene.IPlacedSample[] = [];
    const propMasks: number[] = [];
    const positions: number[] = [];
    const subject: IAutoMovieRenderDrawScene = {
      scene,
      camera,
      durationSeconds: 1,
      fps: 24,
      width: 640,
      height: 360,
      views: {
        side: () => ({ position: { x: 2, y: 1, z: 4 }, target: { x: 0, y: 1, z: 0 } }),
      },
      seek: async (seconds: number): Promise<void> => {
        if (++seeks > 1)
          await new Promise<undefined>((resolve: (value: undefined) => void): void => {
            completeSeek = resolve;
          });
        hero.position.x = seeks > 1 ? seconds + 1 : 0;
      },
      inspectPlaced: (sample: IAutoMovieRenderDrawScene.IPlacedSample): IAutoMovieInspectionDiagnostics => {
        samples.push(sample);
        propMasks.push(prop.layers.mask);
        positions.push(hero.matrixWorld.elements[12]!);
        const frameIndex: number | undefined = sample.time.outputFrame;
        const blocking: string[] = [5, 10, 13].includes(frameIndex ?? -1)
          ? []
          : frameIndex === 11
            ? ["prop", "stand"]
            : ["prop"];
        return {
          scope: "shot/duel",
          time: sample.time,
          findings: blocking.map((name: string): IAutoMovieInspectionDiagnostics.IFinding => ({
            check: "collision",
            key: `hero/${name}`,
            code: "penetration",
            paths: ["hero", name],
            category: "error",
            confidence: "confirmed",
            message: `Hero penetrates ${name}.`,
            witness: { point: { x: 1, y: 0, z: 0 }, rank: frameIndex },
          })),
          coverage: [
            {
              check: "collision",
              key: "hero/prop",
              required: true,
              ...(sample.time.outputFrame === 8
                ? { success: false, type: "deferred", reason: "Interactive inspection limit" }
                : { success: true }),
            },
            { check: "collision", key: "hero/stand", required: true, success: true },
          ],
        };
      },
      dispose: (): void => {
        hero.geometry.dispose();
        (hero.material as THREE.Material).dispose();
      },
    };
    const playhead = new AutoMovieViewerInspectorPlayhead();
    let frame: FrameRequestCallback | undefined;
    const renders: { camera: THREE.Camera; propMask: number; red: number }[] = [];
    const failures: (string | null)[] = [];
    const reported: IAutoMovieInspectionDiagnostics[] = [];
    const first: IAutoMovieInspectionDiagnostics.IObservation[] = [];
    const episodes: IAutoMovieInspectionDiagnostics.IEpisode[] = [];
    const bases: IAutoMovieViewerInspectorScene.EpisodeBasis[] = [];
    const legends: IAutoMovieInspectionLegendEntry[][] = [];
    const host: IAutoMovieViewerInspectorSceneHost = {
      size: (): IAutoMovieViewerInspectorSceneHost.ISize => ({ width: 320, height: 180, pixelRatio: 1 }),
      requestFrame: (callback: FrameRequestCallback): number => {
        frame = callback;
        return 1;
      },
      cancelFrame: (): void => {
        frame = undefined;
      },
      createRenderer: (): IAutoMovieViewerInspectorSceneHost.ICreated => ({
        compositor: null,
        renderer: {
          ...filmResponseRendererFields(),
          localClippingEnabled: false,
          setPixelRatio: (): void => {},
          setSize: (): void => {},
          dispose: (): void => {},
          render: (object: THREE.Object3D, view: THREE.Camera): void => {
            renders.push({ camera: view, propMask: prop.layers.mask, red: redStrokes(object) });
          },
        },
      }),
    };
    const mounted: IAutoMovieViewerInspectorScene = mountInspectorScene({
      subject: { create: async (): Promise<IAutoMovieRenderDrawScene> => subject },
      name: "duel",
      request: readInspectorAddress("at=0.125&views=side&hide=prop"),
      playhead,
      host,
      report: {
        ready: (): void => {},
        legend: (entries: IAutoMovieInspectionLegendEntry[]): void => {
          legends.push(entries);
        },
        labels: (): void => {},
        error: (message: string | null): void => {
          failures.push(message);
        },
        refused: (_request: IAutoMovieCapturePlanRequest, message: string): void => {
          failures.push(message);
        },
        diagnostics: (packet: IAutoMovieInspectionDiagnostics): void => {
          reported.push(packet);
        },
        diagnosticIncident: (entry: IAutoMovieViewerInspectorScene.IIncident): void => {
          if (entry.kind === "first") first.push(entry.observation);
          else {
            episodes.push(entry.episode);
            bases.push(entry.basis);
          }
        },
      },
    });

    // 1. The pending seek holds observation.
    await drain();
    frame!(0);
    assert.deepEqual([seeks, samples.length, renders.length], [2, 0, 0], "the pending seek has no diagnostic sample or render");
    completeSeek!(undefined);
    await drain();

    // 2. The observation reads the settled, unmasked scene through the delivery camera.
    const packet: IAutoMovieInspectionDiagnostics = reported[0]!;
    const observed: IAutoMovieRenderDrawScene.IPlacedSample = samples[0]!;
    assert.equal(propMasks[0], 1);
    assert.ok(nclose(positions[0]!, 1.125));
    assert.equal(observed.camera, camera);
    assert.ok(nclose(camera.aspect, 16 / 9));
    assert.deepEqual([observed.width, observed.height, observed.mode], [640, 360, "viewer"]);

    // 3. One exact frame and one red stroke batch, through the review camera.
    assert.equal(packet.time.outputFrame, 3);
    assert.ok(nclose(packet.time.filmTime, 0.125));
    assert.equal(renders.length, 1);
    assert.notEqual(renders[0]!.camera, camera);
    assert.deepEqual([renders[0]!.propMask, renders[0]!.red, redStrokes(scene)], [0, 1, 0]);
    assert.ok(legends.at(-1)!.some((entry): boolean => entry.color === 0xff0000 && entry.count === 1));

    let timestamp: number = 16;
    async function tick(): Promise<void> {
      frame!(timestamp);
      timestamp += 16;
      completeSeek!(undefined);
      await drain();
    }
    async function visit(outputFrame: number): Promise<void> {
      playhead.seek(outputFrame / 24);
      await tick();
    }

    // 4. Neighbouring exact frames form one episode; a replay repaints.
    await visit(4);
    await visit(5);
    await visit(3);
    assert.deepEqual(
      [
        first.length,
        episodes.length,
        episodes[0]?.first.time.outputFrame,
        episodes[0]?.worst.time.outputFrame,
        episodes[0]?.last.outputFrame,
      ],
      [1, 1, 3, 4, 4],
      "one span keeps first, worst and last actual frame",
    );
    assert.equal(renders.at(-1)?.red, 1, "replay still paints the red witness");

    // 5. Gaps and deferred coverage split episodes.
    await visit(7);
    await visit(8);
    await visit(9);
    await visit(10);
    assert.equal(episodes.length, 1, "gaps and deferred observation close the run");
    const beforeTwoPairs: number = first.length;
    await visit(11);
    await visit(12);
    await visit(13);
    assert.deepEqual(
      first.slice(beforeTwoPairs).map((entry) => [entry.time.outputFrame, entry.finding.key]),
      [
        [11, "hero/prop"],
        [11, "hero/stand"],
      ],
      "a new failure after clearance reports both pairs independently",
    );
    assert.deepEqual(
      [episodes.length, episodes[1]?.first.finding.key, episodes[1]?.worst.time.outputFrame],
      [2, "hero/prop", 12],
      "only the continuing pair has another multi-frame episode",
    );

    // 6. An off-grid playing streak closes as one playback span.
    const beforePlaying: number = first.length;
    playhead.play();
    await tick();
    const offGrid: IAutoMovieInspectionDiagnostics.ITime = reported.at(-1)!.time;
    await tick();
    playhead.pause();
    playhead.seek(offGrid.filmTime);
    await tick();
    assert.ok(nclose(offGrid.filmTime, 13 / 24 + 0.016));
    assert.equal(offGrid.outputFrame, undefined);
    assert.equal(first.length, beforePlaying + 1, "off-grid playing keeps one immediate observation");
    assert.equal(episodes.length, 3);
    assert.equal(bases.join(), "frames,frames,playback");
    assert.equal(episodes[2]!.samples, 2);
    assert.ok(nclose(episodes[2]!.first.time.filmTime, 13 / 24 + 0.016));
    assert.ok(nclose(episodes[2]!.last.filmTime, 13 / 24 + 0.032));
    assert.deepEqual([episodes[2]!.first.time.outputFrame, episodes[2]!.last.outputFrame], [undefined, undefined]);

    // 7. Hidden witnesses keep the report; a late seek after disposal is silent.
    const reportedBeforeHiding: number = reported.length;
    mounted.overlay(false);
    playhead.seek(20 / 24);
    await tick();
    assert.equal(renders.at(-1)!.red, 0, "hidden witnesses draw no red stroke");
    assert.equal(reported.length, reportedBeforeHiding + 1);
    assert.equal(reported.at(-1)!.findings.length, 1, "the hidden sample is still reported");
    mounted.overlay(true);
    await tick();
    assert.equal(renders.at(-1)?.red, 1, "shown witnesses redraw the cube");
    const samplesBeforeDispose: number = samples.length;
    const paintsBeforeDispose: number = renders.length;
    playhead.seek(0.5);
    frame!(timestamp);
    mounted.dispose();
    completeSeek!(undefined);
    await drain();
    assert.deepEqual(
      [seeks, reported.length, renders.length, failures],
      [samplesBeforeDispose + 2, samplesBeforeDispose, paintsBeforeDispose, []],
      "a disposed late seek paints and reports nothing",
    );
  });
});

/**
 * The Inspector draws the real film observer's confirmed collision witness at
 * the measured time, including after a backward seek.
 *
 * Scenarios:
 *
 * 1. Two named unit boxes touch at frame zero, penetrate at frames one and two,
 *    and separate at frame three. Exact contact is clear, as separation is:
 *    only penetration yields a pair row and a diagnostic cube.
 * 2. Seeking backward with cubes hidden still reports the collision. Showing
 *    them and seeking backward again puts the cube back at each measured point.
 * 3. The same frame schedule for a plain subject and a film subject gives the
 *    same draw count. Only the film spends extra placements on collision checks,
 *    and all visible cubes use one stroke geometry with updated coordinates.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Describes the placed contact and clearance boundaries, hidden and shown reverse seeks, and the work observed through the render host.
 * @evidence contracts/development/testing.md#behavioral-verification Mounts the actual film draw subject in the Inspector with a recording renderer. Reads exact collision packets, poses and red stroke buffers from the ordinary seek and draw path.
 * @evidence contracts/development/testing.md#independent-expectations The unit boxes' centre separation gives signed X gap as centre distance minus one metre, and the contact point lies halfway between the opposed faces. At 8 fps each requested time is its exact output frame divided by eight. The rendered cube spans 0.05 m on each axis and one draw is due per changed picture.
 */
describe("scene mount film collision", () => {
  const FILM: string = "box-crossing";
  const FPS: number = 8;
  const CENTRES: readonly number[] = [1, 0.875, 0.75, 1.25];

  test("draws the film observer's collision witness at the measured time, after backward seeks too", async (): Promise<void> => {
    const baseline: ICollisionRecording = await record(false);
    const film: ICollisionRecording = await record(true);
    const frames: number[] = [0, 1, 2, 3, 2, 2, 1];
    const paths: string[] = ["block", "slider"];
    const pair: string = JSON.stringify([FILM, "frame", ...paths]);
    assert.deepEqual([baseline.pictures.length, film.pictures.length], [frames.length, frames.length], "one normal draw per changed picture");
    assert.deepEqual(
      [baseline.packets.length, ...film.packets.map((packet) => packet.time.outputFrame)],
      [0, ...frames],
      "only the film publishes one packet per draw",
    );
    assert.equal(baseline.placements, frames.length + 1, "the baseline places once per draw after admission");
    assert.ok(film.placements > baseline.placements, "the film reads extra instants");
    assert.deepEqual(
      film.pictures.map((picture) => picture.cubes.length),
      [0, 1, 1, 0, 0, 1, 1],
      "contact, clearance and hidden review emit no red stroke batch",
    );
    assert.equal(baseline.pictures.flatMap((picture) => picture.cubes).length, 0, "the ordinary subject emits no red stroke batch");
    assert.equal(
      new Set(film.pictures.flatMap((picture) => picture.cubes.map((cube) => cube.geometry))).size,
      1,
      "one retained red geometry spans forward seeks, hiding and reverse seeks",
    );

    for (const [index, frame] of frames.entries()) {
      const packet: IAutoMovieInspectionDiagnostics = film.packets[index]!;
      const picture: ICollisionPicture = film.pictures[index]!;
      const centre: number = CENTRES[frame]!;
      const gap: number = centre - 1;
      const seconds: number = frame / FPS;
      assert.ok(nclose(packet.time.filmTime, seconds, 1e-9), `frame ${frame} reports the requested time`);
      assert.ok(nclose(picture.sliderX, centre) && nclose(baseline.pictures[index]!.sliderX, centre), `frame ${frame} draws the requested pose`);
      const collisions: IAutoMovieInspectionDiagnostics.IFinding[] = packet.findings.filter((finding) => finding.check === "collision");
      assert.deepEqual(collisions.map((finding) => finding.key), gap < 0 ? [pair] : [], `frame ${frame} collision keys`);
      assert.ok(
        packet.coverage.some(
          (row) => row.check === "collision" && row.key === (gap < 0 ? pair : JSON.stringify([FILM, "layer"])) && row.success,
        ),
        `frame ${frame} completes the static collision check: ${JSON.stringify(
          packet.coverage.filter((row) => row.check === "collision"),
        )}`,
      );
      // Exact contact is clear (resolveCollisionHit): only penetration checks the pair.
      assert.equal(
        packet.coverage.some((row) => row.check === "collision" && row.key === pair),
        gap < 0,
        `frame ${frame} checks the pair only while it penetrates`,
      );
      if (gap >= 0) continue;

      const finding: IAutoMovieInspectionDiagnostics.IFinding = collisions[0]!;
      assert.deepEqual(
        [finding.code, finding.category, finding.confidence, finding.paths],
        ["scene-penetration", "error", "confirmed", paths],
        `frame ${frame} describes the exact pair`,
      );
      const { measurements, point, time } = finding.witness;
      const separation: IAutoMovieInspectionDiagnostics.IMeasurement | undefined = measurements?.find(
        (measurement) => measurement.name === "separation",
      );
      assert.equal(time?.outputFrame, frame);
      assert.ok(nclose(time!.filmTime, seconds, 1e-9));
      assert.equal(separation?.unit, "m");
      assert.ok(typeof separation?.value === "number" && nclose(separation.value, gap, 1e-5), `frame ${frame} measures the gap`);
      assert.ok(
        point !== undefined &&
          nclose(point.x, centre / 2, 1e-5) &&
          Math.abs(point.y) <= 0.5 + 1e-5 &&
          Math.abs(point.z) <= 0.5 + 1e-5,
        `frame ${frame} locates the witness between the faces`,
      );
      const cube: IRedCube | undefined = picture.cubes[0];
      if (cube !== undefined) {
        assert.equal(cube.edges, 12, `frame ${frame} paints twelve red edges`);
        assert.ok(vclose(cube.centre, point!, 1e-6), `frame ${frame} centres the cube on the reported point`);
        assert.ok(vclose(cube.size, { x: 0.05, y: 0.05, z: 0.05 }, 1e-6));
      }
    }
  });

  /** Mount either draw subject and record the same series of Inspector frames. */
  async function record(observe: boolean): Promise<ICollisionRecording> {
    const scene: THREE.Scene = new THREE.Scene();
    const geometry: THREE.BoxGeometry = new THREE.BoxGeometry();
    const material: THREE.MeshBasicMaterial = new THREE.MeshBasicMaterial();
    const block: THREE.Mesh = new THREE.Mesh(geometry, material);
    const slider: THREE.Mesh = new THREE.Mesh(geometry, material);
    block.name = "block";
    slider.name = "slider";
    scene.add(block, slider);
    const camera: THREE.PerspectiveCamera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 100);
    camera.position.z = 6;
    let placements: number = 0;
    const timing = { durationSeconds: 1, fps: FPS, width: 640, height: 360 };
    const production: IAutoMovieRenderFilmProduction = {
      scene,
      camera,
      seek: (seconds: number): void => {
        ++placements;
        const frame: number = seconds * FPS;
        const left: number = Math.min(Math.floor(frame), CENTRES.length - 1);
        const right: number = Math.min(left + 1, CENTRES.length - 1);
        slider.position.x = THREE.MathUtils.lerp(CENTRES[left]!, CENTRES[right]!, frame - left);
        scene.updateMatrixWorld(true);
      },
      dispose: (): void => {},
    };
    const pictures: ICollisionPicture[] = [];
    const packets: IAutoMovieInspectionDiagnostics[] = [];
    const clock = new InspectorMountRecording.Host();
    const host: IAutoMovieViewerInspectorSceneHost = {
      size: () => clock.size(),
      requestFrame: (callback) => clock.requestFrame(callback),
      cancelFrame: (handle) => clock.cancelFrame(handle),
      createRenderer: () => ({
        compositor: null,
        renderer: {
          ...filmResponseRendererFields(),
          localClippingEnabled: false,
          setPixelRatio: (): void => {},
          setSize: (): void => {},
          dispose: (): void => {},
          render: (root: THREE.Object3D): void => {
            pictures.push({ sliderX: slider.matrixWorld.elements[12]!, cubes: redCubes(root) });
          },
        },
      }),
    };
    const playhead = new AutoMovieViewerInspectorPlayhead();
    const report = Object.assign(new InspectorMountRecording.Report(), {
      diagnostics: (packet: IAutoMovieInspectionDiagnostics): void => {
        packets.push(packet);
      },
    });
    let mounted: IAutoMovieViewerInspectorScene | undefined;
    try {
      const instance: IAutoMovieRenderDrawScene = observe
        ? await AutoMovieRenderFilm.subject(FILM, { ...timing, create: async () => production }).create()
        : {
            ...timing,
            scene,
            camera,
            seek: async (seconds: number): Promise<void> => production.seek(seconds),
            dispose: production.dispose,
          };
      mounted = mountInspectorScene({
        name: FILM,
        subject: { create: async () => instance },
        request: readInspectorAddress("at=0"),
        playhead,
        host,
        report,
      });
      await clock.run(0);
      await clock.run(16);
      for (const frame of [1, 2, 3]) {
        playhead.seek(frame / FPS);
        await clock.run(16 * (frame + 1));
      }
      mounted.overlay(false);
      playhead.seek(2 / FPS);
      await clock.run(80);
      mounted.overlay(true);
      await clock.run(96);
      playhead.seek(1 / FPS);
      await clock.run(112);
      await clock.run(128);
      assert.deepEqual([report.errors, report.refusals], [[], []], "Inspector draws without errors or refused requests");
      assert.deepEqual(redCubes(scene), [], "witness geometry only attaches for drawing");
      return { placements, pictures, packets };
    } finally {
      mounted?.dispose();
      geometry.dispose();
      material.dispose();
    }
  }
});

/**
 * @evidence contracts/development/common.md#meaningful-documentation The mounted film places its retained movement while reporting a located route failure.
 * @evidence contracts/development/testing.md#behavioral-verification Uses the registered film subject and normal Inspector mount, then observes the actual rendered pose, the marker mesh and the independent preparation and audit readers.
 * @evidence contracts/development/testing.md#independent-expectations A quarter second gives half the fixture's permitted half-metre displacement. The obstacle point sets the marker centre and the five-centimetre side bounds the fill.
 */
test("plays the retained motion and paints its located error on the same Inspector picture", async (): Promise<void> => {
  const scene: THREE.Scene = new THREE.Scene();
  const actor: THREE.Group = new THREE.Group();
  actor.name = "actor";
  scene.add(actor);
  const camera: THREE.PerspectiveCamera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 20);
  camera.position.z = 5;
  const error: IAutoMovieMotionError = {
    domain: "motion", kind: "reach", severity: "error",
    path: "actor.walk", performer: "actor", act: "walk", instance: 1,
    axis: "route", value: 2, expected: "A route reaching the goal",
    reason: "The aisle ends at a wall", fix: "Select a reachable goal",
    feasible: null, location: { subject: "actor", filmTime: 0.25, point: { x: 2, y: 1, z: 0 } },
  };
  const attempted: IAutoMovieResult.IFailure<(seconds: number) => number, IAutoMovieMotionError> = {
    success: false, value: (seconds: number): number => Math.min(0.5, seconds), errors: [error],
  };
  let sourceReads: number = 0;
  let preparationReads: number = 0;
  const production: IAutoMovieRenderFilmProduction<typeof attempted> = {
    scene, camera,
    humanPerformance: (): typeof attempted => {
      ++sourceReads;
      return attempted;
    },
    seek: (seconds: number): void => { actor.position.x = attempted.value(seconds); },
    dispose: (): void => {},
  };
  const subjects: ReturnType<typeof AutoMovieRenderFilm.subjects> = AutoMovieRenderFilm.subjects(
    { partial: { durationSeconds: 1, fps: 8, width: 640, height: 360, create: async () => production } },
    (): never => assert.fail("Inspector must only read preparation findings"),
    (source: typeof attempted): readonly IAutoMovieMotionError[] => {
      ++preparationReads;
      return source.errors;
    },
  );
  const clock = new InspectorMountRecording.Host();
  const playhead = new AutoMovieViewerInspectorPlayhead();
  const pictures: IMotionRefusalPicture[] = [];
  const findings: IAutoMovieInspectionDiagnostics.IFinding[] = [];
  const report = Object.assign(new InspectorMountRecording.Report(), {
    diagnostics: (packet: IAutoMovieInspectionDiagnostics): void => {
      findings.push(...packet.findings.filter(({ check }): boolean => check === "motion-refusal"));
    },
  });
  const instance: IAutoMovieRenderDrawScene = await subjects(null).partial!.create();
  const mounted: IAutoMovieViewerInspectorScene = mountInspectorScene({
    name: "partial", subject: { create: async () => instance },
    request: readInspectorAddress("at=0"), playhead, report,
    host: {
      size: () => clock.size(),
      requestFrame: (callback) => clock.requestFrame(callback),
      cancelFrame: (handle) => clock.cancelFrame(handle),
      createRenderer: () => ({
        compositor: null,
        renderer: {
          ...filmResponseRendererFields(),
          localClippingEnabled: false,
          setPixelRatio: (): void => {}, setSize: (): void => {}, dispose: (): void => {},
          render: (root: THREE.Object3D): void => {
            const fills: THREE.Box3[] = [];
            root.traverse((object: THREE.Object3D): void => {
              if (object instanceof THREE.InstancedMesh && object.material instanceof THREE.MeshBasicMaterial) {
                assert.equal(object.material.color.getHex(), 0xff0000);
                assert.ok(object.material.transparent && object.material.opacity > 0 && object.material.opacity < 1);
                assert.equal(object.material.depthWrite, false);
                fills.push(new THREE.Box3().setFromObject(object));
              }
            });
            pictures.push({ displacement: actor.position.x, fills });
          },
        },
      }),
    },
  });
  try {
    await clock.run(0);
    await clock.run(16);
    playhead.seek(0.25);
    await clock.run(32);
    playhead.seek(0.75);
    await clock.run(48);
    assert.deepEqual(pictures.map(({ displacement, fills }) => [displacement, fills.length]), [[0, 0], [0.25, 1], [0.5, 0]]);
    assert.deepEqual(findings.map(({ category, witness }) => [category, witness.point]), [["error", error.location?.point]]);
    const box: THREE.Box3 = pictures[1]!.fills[0]!;
    assert.ok(vclose(box.getCenter(new THREE.Vector3()), { x: 2, y: 1, z: 0 }, 1e-6));
    assert.ok(vclose(box.getSize(new THREE.Vector3()), { x: 0.05, y: 0.05, z: 0.05 }, 1e-6));
    assert.deepEqual([sourceReads, preparationReads, report.errors, scene.children], [1, 1, [], [actor]]);
  } finally {
    mounted.dispose();
  }
});

interface IMotionRefusalPicture {
  displacement: number;
  fills: THREE.Box3[];
}

interface ICollisionRecording {
  placements: number;
  pictures: ICollisionPicture[];
  packets: IAutoMovieInspectionDiagnostics[];
}

interface ICollisionPicture {
  sliderX: number;
  cubes: IRedCube[];
}

interface IRedCube {
  geometry: THREE.BufferGeometry;
  edges: number;
  centre: THREE.Vector3;
  size: THREE.Vector3;
}

/** Drain the arrival and seek continuations a test controls, without running timers. */
async function drain(): Promise<void> {
  for (let step: number = 0; step < 4; ++step) await Promise.resolve();
}

/** Count stroke meshes whose first instance is red, the witness colour. */
function redStrokes(root: THREE.Object3D): number {
  let count: number = 0;
  root.traverse((object: THREE.Object3D): void => {
    if (!(object instanceof THREE.Mesh)) return;
    const color = object.geometry.getAttribute("instanceColorStart");
    if (color !== undefined && color.getX(0) === 1 && color.getY(0) === 0 && color.getZ(0) === 0) ++count;
  });
  return count;
}

/** Snapshot the red segment endpoints while the renderer can see them. */
function redCubes(root: THREE.Object3D): IRedCube[] {
  const cubes: IRedCube[] = [];
  root.traverse((object: THREE.Object3D): void => {
    if (!(object instanceof THREE.Mesh)) return;
    const geometry: THREE.BufferGeometry = object.geometry;
    const color = geometry.getAttribute("instanceColorStart");
    if (color === undefined || color.getX(0) !== 1 || color.getY(0) !== 0 || color.getZ(0) !== 0) return;
    const start = geometry.getAttribute("instanceStart");
    const end = geometry.getAttribute("instanceEnd");
    const bounds: THREE.Box3 = new THREE.Box3();
    const point: THREE.Vector3 = new THREE.Vector3();
    for (const attribute of [start, end])
      for (let i: number = 0; i < attribute.count; ++i)
        bounds.expandByPoint(point.fromBufferAttribute(attribute, i).applyMatrix4(object.matrixWorld));
    cubes.push({
      geometry,
      edges: start.count,
      centre: bounds.getCenter(new THREE.Vector3()),
      size: bounds.getSize(new THREE.Vector3()),
    });
  });
  return cubes;
}

interface IPicked {
  picks: readonly IAutoMovieInspectionPick[];
  seconds: number;
}

async function mountRecorded(request: IAutoMovieCapturePlanRequest): Promise<{
  host: InspectorMountRecording.Host;
  playhead: AutoMovieViewerInspectorPlayhead;
  report: InspectorMountRecording.Report;
  subject: InspectorMountRecording.Subject;
  mounted: IAutoMovieViewerInspectorScene;
}> {
  const host = new InspectorMountRecording.Host();
  const playhead = new AutoMovieViewerInspectorPlayhead();
  const report = new InspectorMountRecording.Report();
  const subject = new InspectorMountRecording.Subject(2);
  const mounted = mountInspectorScene({ name: "recorded", subject, request, playhead, host, report });
  await subject.arrive();
  return { host, playhead, report, subject, mounted };
}

function alive(host: InspectorMountRecording.Host): number {
  return host.renderers.filter((candidate: InspectorMountRecording.Renderer): boolean => candidate.disposed === 0).length;
}

function step(name: string, shot: string | null, ...numbers: number[]): createRecordedFilmSubject.ICall {
  return { name, shot, numbers };
}

/** Require the same step names and shots, and numbers to 1e-9. */
function sameSteps(
  actual: readonly createRecordedFilmSubject.ICall[],
  expected: readonly createRecordedFilmSubject.ICall[],
): void {
  assert.deepEqual(
    actual.map(({ name, shot }) => [name, shot]),
    expected.map(({ name, shot }) => [name, shot]),
  );
  assert.ok(
    nrows(
      actual.map(({ numbers }) => numbers),
      expected.map(({ numbers }) => numbers),
    ),
    JSON.stringify(actual),
  );
}

/** Let every pending promise reaction run: a macrotask follows the queue. */
function settle(): Promise<void> {
  return new Promise<void>((resolve: () => void): void => {
    setImmediate(resolve);
  });
}
