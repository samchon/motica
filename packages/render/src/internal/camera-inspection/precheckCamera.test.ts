import type { IAutoMovieCameraError, IAutoMovieResult } from "@automovie/interface";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "vitest";
import { Box3, BoxGeometry, Group, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, OrthographicCamera, PerspectiveCamera, Scene, SphereGeometry, Sprite } from "three";

import { AutoMovieRenderInspectionCamera } from "../../scene/AutoMovieRenderInspectionCamera";
import { AutoMovieRenderInspectionOverlay } from "../../scene/AutoMovieRenderInspectionOverlay";
import { AutoMovieRenderPreparedModel } from "../../scene/AutoMovieRenderPreparedModel";
import { HUMANOID_JOINT_SOURCES } from "../render-modes/HUMANOID_JOINT_SOURCES";
import { createModel } from "../test/engine/createModel";

test("measures stock actors and blockers across independently loaded copies of Three", async (): Promise<void> => {
  const requirePeer: NodeJS.Require = createRequire(__filename);
  const nativeModule: URL = pathToFileURL(join(dirname(requirePeer.resolve("three")), "three.core.js"));
  nativeModule.search = "automovie-camera-test";
  const peer: AutoMovieRenderInspectionCamera.IThreeRuntime = await import(/* @vite-ignore */ nativeModule.href);
  assert.notEqual(peer.Mesh, Mesh);
  const scene: Scene = new Scene();
  const camera: PerspectiveCamera = new PerspectiveCamera(90, 1, 0.1, 100);
  const box: BoxGeometry = new BoxGeometry();
  const material: MeshBasicMaterial = new MeshBasicMaterial();
  const peerMaterial: MeshPhysicalMaterial = new peer.MeshPhysicalMaterial();
  const actor: Mesh = new Mesh(box, material);
  const head: Mesh = new peer.Mesh(box, peerMaterial);
  const post: Mesh = new peer.Mesh(box, peerMaterial);
  actor.name = "actor";
  post.name = "post";
  actor.position.z = -5;
  head.position.y = 0.5;
  post.scale.y = 3;
  post.position.z = -3;
  actor.add(head);
  scene.add(actor, post);
  try {
    function check(): Promise<IAutoMovieResult<AutoMovieRenderInspectionCamera.IPrecheckReport, IAutoMovieCameraError>> {
      return AutoMovieRenderInspectionCamera.precheck({
        three: peer,
        shots: [{ id: "wide", from: 0, to: 0.5,
          sample: () => ({ scene, camera, targets: [{ path: "actor", target: actor }] }),
        }],
      });
    }
    const blocked: IAutoMovieResult<AutoMovieRenderInspectionCamera.IPrecheckReport, IAutoMovieCameraError> = await check();
    assert.equal(blocked.success, false);
    assert.deepEqual(blocked.errors.map(({ blocker, occludedShare }) => [blocker, occludedShare]), [["post", 1]]);
    peerMaterial.onBeforeCompile = (): void => {};
    const unsupported: IAutoMovieResult<AutoMovieRenderInspectionCamera.IPrecheckReport, IAutoMovieCameraError> = await check();
    assert.equal(unsupported.success, false);
    assert.equal(unsupported.value.observations[0]?.result.framing, "unavailable");
    assert.ok(unsupported.errors[0]?.reason.includes("No camera sample"));
  } finally {
    material.dispose();
    peerMaterial.dispose();
    box.dispose();
  }
});

test("measures a prepared opaque sphere and leaves transmissive coverage uncertain", async (): Promise<void> => {
  const model = createModel(null);
  const part = model.parts[0];
  assert.ok(part !== undefined);
  const prepared = AutoMovieRenderPreparedModel.prepare({
    ...model,
    parts: [{
      ...part,
      geometry: { type: "primitive", shape: { type: "sphere", radius: 0.12 } },
    }],
  });
  const instance = prepared.instantiate();
  const ball = instance.model.object;
  ball.name = "prop.ball";
  ball.position.z = -5;
  const geometry = new BoxGeometry();
  const material = new MeshPhysicalMaterial();
  const post = new Mesh(geometry, material);
  post.name = "post";
  post.position.z = -3;
  post.visible = false;
  const scene = new Scene();
  const camera = new PerspectiveCamera(90, 1, 0.1, 100);
  scene.add(ball, post);
  try {
    const check = () => AutoMovieRenderInspectionCamera.precheck({
      shots: [{ id: "flight", from: 0, to: 0.5,
        sample: () => ({ scene, camera, targets: [{ path: "prop.ball", target: ball }] }),
      }],
    });
    const clear = await check();
    assert.equal(clear.success, true);
    const coverage = clear.value.observations[0]?.result.occlusion;
    assert.ok(coverage?.status === "witnesses");
    assert.ok(coverage.samples.clear > 0);
    assert.equal(coverage.samples.blocked, 0);
    post.visible = true;
    const blocked = await check();
    assert.equal(blocked.success, false);
    assert.deepEqual(blocked.errors.map(({ blocker, occludedShare }) => [blocker, occludedShare]), [["post", 1]]);
    material.transmission = 0.4;
    const uncertain = await check();
    assert.equal(uncertain.success, false);
    assert.equal(uncertain.value.observations[0]?.result.occlusion.status, "unmeasured");
    assert.ok(uncertain.errors[0]?.reason.includes("No camera sample"));
  } finally {
    instance.dispose();
    prepared.dispose();
    geometry.dispose();
    material.dispose();
  }
});

test("preserves certain rays beside unseen, dense or transparent geometry", async (): Promise<void> => {
  const scene: Scene = new Scene();
  const camera: PerspectiveCamera = new PerspectiveCamera(90, 1, 0.1, 100);
  const box: BoxGeometry = new BoxGeometry();
  const dense: SphereGeometry = new SphereGeometry(1, 20, 20);
  const opaque: MeshBasicMaterial = new MeshBasicMaterial();
  const glass: MeshBasicMaterial = new MeshBasicMaterial({ transparent: true, opacity: 0.4 });
  const actor: Mesh = new Mesh(box, opaque);
  const blocker: Mesh = new Mesh(box, glass);
  const offCamera: Mesh = new Mesh(dense, opaque);
  const sprite: Sprite = new Sprite();
  actor.position.z = -5;
  blocker.position.z = -8;
  offCamera.position.set(100, 0, -5);
  sprite.position.set(100, 0, -5);
  scene.add(offCamera, sprite, blocker, actor);
  try {
    function check(): Promise<IAutoMovieResult<AutoMovieRenderInspectionCamera.IPrecheckReport, IAutoMovieCameraError>> {
      return AutoMovieRenderInspectionCamera.precheck({
        triangleBudget: 12,
        shots: [{ id: "wide", from: 0, to: 0.5,
          sample: () => ({ scene, camera, targets: [{ path: "actor", target: actor }] }),
        }],
      });
    }
    const clear: IAutoMovieResult<AutoMovieRenderInspectionCamera.IPrecheckReport, IAutoMovieCameraError> = await check();
    assert.equal(clear.success, true);
    assert.deepEqual(clear.warnings, []);
    const visible: (typeof clear.value.observations)[number]["result"]["occlusion"] | undefined =
      clear.value.observations[0]?.result.occlusion;
    assert.ok(visible?.status === "witnesses");
    assert.deepEqual(visible.samples, { blocked: 0, clear: 9 });
    blocker.position.z = -3;
    const uncertain: IAutoMovieResult<AutoMovieRenderInspectionCamera.IPrecheckReport, IAutoMovieCameraError> = await check();
    assert.equal(uncertain.success, false);
    assert.equal(uncertain.value.observations[0]?.result.occlusion.status, "unmeasured");
    assert.equal(uncertain.errors[0]?.location?.subject, "actor");
  } finally {
    sprite.material.dispose();
    opaque.dispose();
    glass.dispose();
    dense.dispose();
    box.dispose();
  }
});

test("reads opaque blockers and side clipping through the mounted film without a renderer", async (): Promise<void> => {
  const scene: Scene = new Scene();
  const material: MeshBasicMaterial = new MeshBasicMaterial();
  const box: BoxGeometry = new BoxGeometry(1, 1, 1);
  const hero: Mesh = new Mesh(box, material);
  const pillar: Mesh = new Mesh(box, material);
  hero.name = "actor.hero";
  hero.position.z = -5;
  pillar.name = "pillar";
  pillar.position.z = -3;
  scene.add(hero, pillar);
  const camera: PerspectiveCamera = new PerspectiveCamera(90, 1, 0.1, 100);
  let disposed: boolean = false;
  try {
    const result: IAutoMovieResult<AutoMovieRenderInspectionCamera.IPrecheckReport, IAutoMovieCameraError> =
      await AutoMovieRenderInspectionCamera.precheckFilm("wide", {
        fps: 24, durationSeconds: 2.5, width: 400, height: 400,
        create: async () => ({
          scene, camera,
          seek: (filmTime: number): void => {
            pillar.visible = filmTime <= 0.5 || filmTime === 2;
            hero.position.y = filmTime === 1 ? 4.8 : 0;
          },
          inspectionCamera: () => ({ targets: [{ path: "actor.hero", target: hero }] }),
          dispose: (): void => { disposed = true; },
        }),
      });
    assert.equal(disposed, true);
    assert.equal(result.success, false);
    assert.deepEqual(result.errors.map((error) => [error.kind, error.blocker, error.occludedShare, error.span]), [
      ["occlusion", "pillar", 1, { start: 0, end: 0.5 }],
      ["occlusion", "pillar", 1, { start: 2, end: 2 }],
    ]);
    assert.deepEqual(result.warnings?.map((warning) => [warning.kind, warning.location?.filmTime]), [["clipped", 1]]);
    assert.match(result.warnings?.[0]?.reason ?? "", /^In wide, /u);
    assert.ok(result.warnings?.[0]?.screenBox !== undefined && result.warnings[0].screenBox.maxY > 1);
    assert.equal(result.value.observations[3]?.result.framing, "possible");
    assert.equal(result.value.observations[3]?.result.occlusion.status, "witnesses");
    const overlay = AutoMovieRenderInspectionOverlay.createDiagnosticOverlay();
    const review: Scene = new Scene();
    const bounds: Box3 = new Box3();
    try {
      const draw = (filmTime: number): ReturnType<typeof overlay.render> => overlay.render({
        scene: review, validation: result, filmTime, width: 400, height: 400, stroke: 2,
        render: (): void => { bounds.setFromObject(review); },
      });
      assert.deepEqual(draw(0), [{ label: "production error", color: 0xff0000, count: 1 }]);
      assert.ok(Math.abs(bounds.max.z + 2.475) < 1e-6);
      assert.deepEqual(draw(0.5), []);
      assert.ok(bounds.isEmpty());
      assert.deepEqual(draw(1), []);
      assert.deepEqual(draw(2), [{ label: "production error", color: 0xff0000, count: 1 }]);
    } finally {
      overlay.dispose();
    }
  } finally {
    box.dispose();
    material.dispose();
  }
});

test("reports tangent and authored in-frame edge margins as warnings", async (): Promise<void> => {
  const scene: Scene = new Scene();
  const camera: OrthographicCamera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  const box: BoxGeometry = new BoxGeometry();
  const material: MeshBasicMaterial = new MeshBasicMaterial();
  const actor: Mesh = new Mesh(box, material);
  actor.position.z = -5;
  scene.add(actor);
  try {
    const result: IAutoMovieResult<AutoMovieRenderInspectionCamera.IPrecheckReport, IAutoMovieCameraError> = await AutoMovieRenderInspectionCamera.precheck({
      shots: [{ id: "close", from: 0, to: 1.5, sample: (filmTime: number) => {
        actor.position.y = filmTime === 0 ? 0.5 : filmTime === 0.5 ? 0.4 : 0;
        return { scene, camera, targets: [{ path: "actor", target: actor, minScreenMargin: filmTime === 0 ? 0 : 0.1 }] };
      } }],
    });
    assert.equal(result.success, true);
    assert.deepEqual(result.value.observations.map(({ result }) => result.framing), ["possible", "possible", "possible"]);
    assert.deepEqual(result.warnings?.map(({ kind, location }) => [kind, location?.filmTime]), [["clipped", 0], ["clipped", 0.5]]);
    assert.equal(result.warnings[0]?.value, 0);
    assert.ok(Math.abs(Number(result.warnings[1]?.value) - 0.05) < 1e-12);
  } finally {
    material.dispose();
    box.dispose();
  }
});

test("resolves authored performer paths and falls back to the mounted polygon cast", async (): Promise<void> => {
  const scene: Scene = new Scene();
  const camera: PerspectiveCamera = new PerspectiveCamera(90, 1, 0.1, 100);
  const geometry: BoxGeometry = new BoxGeometry(1, 1, 1);
  const material: MeshBasicMaterial = new MeshBasicMaterial();
  const actor: Group = new Group();
  const hidden: Group = new Group();
  const frame: Group = new Group();
  const hero: Mesh = new Mesh(geometry, material);
  const extra: Mesh = new Mesh(geometry, material);
  const blocker: Mesh = new Mesh(geometry, material);
  frame.name = "court";
  actor.name = hidden.name = "actor.player";
  blocker.name = "hoop.post";
  hero.position.z = extra.position.z = -5;
  blocker.position.z = -3;
  actor.add(hero);
  hidden.add(extra);
  hidden.visible = false;
  frame.add(actor, hidden, blocker);
  scene.add(frame);
  HUMANOID_JOINT_SOURCES.set(hero, () => []);
  HUMANOID_JOINT_SOURCES.set(extra, () => []);
  let reads: number = 0;
  let placed: boolean = false;
  try {
    const film = {
      fps: 24, durationSeconds: 1, width: 400, height: 400,
      create: async () => ({ scene, camera, seek: (): void => {}, dispose: (): void => {} }),
    };
    const cast: IAutoMovieResult<AutoMovieRenderInspectionCamera.IPrecheckReport, IAutoMovieCameraError> =
      await AutoMovieRenderInspectionCamera.precheckFilm("court", film);
    assert.equal(cast.success, false);
    assert.deepEqual(cast.errors.map((error) => [error.path, error.blocker, error.span]), [
      ["court/actor.player#0", "court/hoop.post", { start: 0, end: 0.5 }],
    ]);
    const declared: IAutoMovieResult<AutoMovieRenderInspectionCamera.IPrecheckReport, IAutoMovieCameraError> =
      await AutoMovieRenderInspectionCamera.precheckFilm("court", {
        ...film,
        create: async () => ({
          ...await film.create(),
          seek: (): void => { placed = true; },
          humanPerformance: () => {
            assert.equal(placed, true);
            ++reads;
            return { paths: { hero: "court/actor.player#0", extra: "court/actor.player#1", missing: "court/actor.missing" } };
          },
        }),
      });
    assert.equal(reads, 1);
    assert.deepEqual(declared.value.observations.map(({ subject, result }) => [subject, result.framing]), [
      ["court/actor.player#0", "possible"], ["court/actor.missing", "unavailable"],
      ["court/actor.player#0", "possible"], ["court/actor.missing", "unavailable"],
    ]);
    assert.deepEqual(declared.warnings?.map(({ path }) => path), ["court/actor.missing", "court/actor.missing"]);
  } finally {
    geometry.dispose();
    material.dispose();
  }
});

test("places the active film camera on the output clock and transition handles on their shot clock", async (): Promise<void> => {
  const scene: Scene = new Scene();
  const camera: PerspectiveCamera = new PerspectiveCamera(90, 1, 0.1, 100);
  const live: number[] = [];
  const handles: [string, number, number][] = [];
  const coverage: [number, string, number][] = [];
  const result: IAutoMovieResult<AutoMovieRenderInspectionCamera.IPrecheckReport, IAutoMovieCameraError> = await AutoMovieRenderInspectionCamera.precheckFilm("cut", {
    fps: 24, durationSeconds: 2, width: 400, height: 400,
    create: async () => ({
      scene, camera,
      playback: {
        sequence: {
          id: "cut", name: null, fps: 24,
          shots: [
            { shot: "old", trim: null, transition: null },
            { shot: "next", trim: null, transition: { kind: "crossDissolve", duration: 0.5 } },
          ],
        },
        timeline: {
          runtime: 2,
          entries: [
            { entry: 0, shot: "old", start: 0, played: 1.5, offset: 2, playbackRate: 2 },
            { entry: 1, shot: "next", start: 1, played: 1, offset: 0.25 },
          ],
        },
      },
      seek: (second: number): void => { live.push(second); },
      seekShot: (shot: string, local: number, second: number): void => {
        handles.push([shot, local, second]);
      },
      inspectionCamera: ({ time }) => {
        assert.ok(time.shot !== undefined);
        coverage.push([time.filmTime, time.shot.path, time.shot.time]);
        return { targets: [] };
      },
      dispose: (): void => {},
    }),
  });
  assert.deepEqual(live, [0, 0.5, 1, 1.5]);
  assert.deepEqual(handles, [["old", 4, 1]]);
  assert.deepEqual(coverage, [
    [0, "old", 2], [0.5, "old", 3], [1, "old", 4],
    [1, "next", 0.25], [1.5, "next", 0.75],
  ]);
  assert.deepEqual(result.warnings?.map(({ shot, reason }) => [shot, reason.endsWith(` in ${shot}`)]), [
    ["old", true], ["old", true], ["old", true], ["next", true], ["next", true],
  ]);
});
