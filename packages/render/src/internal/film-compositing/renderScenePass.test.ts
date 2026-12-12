import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose } from "@automovie/config";
import type {
  AutoMovieToneMapping,
  IAutoMovieSceneEnvironment,
} from "@automovie/interface";
import * as THREE from "three";

import {
  AutoMovieRenderScenePass,
  AutoMovieRenderSceneShadow,
  type IAutoMovieRenderScenePassRenderer,
  type IAutoMovieRenderShadowTextureHost,
} from "../../index";
import { readShadowLightSource } from "../environment-lighting/readShadowLightSource";
import { observeThrownValue as caughtFailure } from "../test/engine/observeThrownValue";
import { createScenePassRendererDouble } from "../test/render/createScenePassRendererDouble";
import { renderScenePass } from "./renderScenePass";

describe("renderScenePass", (): void => {
  const curves: readonly (readonly [AutoMovieToneMapping, THREE.ToneMapping])[] = [
    ["none", THREE.NoToneMapping],
    ["acesFilmic", THREE.ACESFilmicToneMapping],
    ["agx", THREE.AgXToneMapping],
    ["neutral", THREE.NeutralToneMapping],
  ];

  function environment(curve: AutoMovieToneMapping): IAutoMovieSceneEnvironment {
    return {
      image: null,
      background: null,
      intensity: 1,
      rotationDeg: 0,
      exposure: 1,
      toneMapping: curve,
      shadows: { enabled: false, type: "pcf" },
    };
  }

  test("draws a beauty pass on the delivery's or the environment's curve and restores the renderer's own", (): void => {
    const scene: THREE.Scene = new THREE.Scene();
    const camera: THREE.Camera = new THREE.Camera();
    const drawn: THREE.ToneMapping[] = [];
    const renderer: IAutoMovieRenderScenePassRenderer =
      createScenePassRendererDouble((): void => {
        drawn.push(renderer.toneMapping);
      });
    const own: THREE.ToneMapping = renderer.toneMapping;
    for (const [curve, expected] of curves) {
      renderScenePass(renderer, scene, camera, null, "beauty", curve);
      renderScenePass(renderer, scene, camera, environment(curve), "beauty");
      assert.deepEqual(drawn.splice(0), [expected, expected], curve);
      assert.equal(renderer.toneMapping, own, curve);
    }
  });

  test("restores the renderer's curve after the draw fails and keeps the draw's failure", (): void => {
    const failure: Error = new Error("context lost");
    const renderer: IAutoMovieRenderScenePassRenderer =
      createScenePassRendererDouble((): void => {
        throw failure;
      });
    const own: THREE.ToneMapping = renderer.toneMapping;
    assert.throws(
      (): void =>
        renderScenePass(
          renderer,
          new THREE.Scene(),
          new THREE.Camera(),
          environment("agx"),
          "beauty",
        ),
      (error: unknown): boolean => error === failure,
    );
    assert.equal(renderer.toneMapping, own);
  });
});

describe("overrides", (): void => {
  /**
   * Exercises public material update notifications when effective shadow policy
   * changes and restores.
   *
   * Scenarios:
   *
   * 1. Empty scenes are accepted and shared/array/override materials each receive
   *    one version update.
   * 2. Changed enablement and filtering update both apply/restore boundaries;
   *    unchanged policy sends no update.
   * 3. An actual owned material subclass rejects updates, preserving both failure
   *    causes and restoring renderer policy.
   *
   */
  test("notifies material updates when the effective shadow policy changes and when it is restored", (): void => {
    const empty: THREE.Scene<THREE.Object3DEventMap> = new THREE.Scene();
    AutoMovieRenderSceneShadow.invalidatePrograms(empty);
    const scene: THREE.Scene<THREE.Object3DEventMap> = new THREE.Scene(),
      first: THREE.MeshStandardMaterial = new THREE.MeshStandardMaterial(),
      second: THREE.MeshBasicMaterial = new THREE.MeshBasicMaterial(),
      override: THREE.MeshNormalMaterial = new THREE.MeshNormalMaterial(),
      geometry: THREE.BoxGeometry = new THREE.BoxGeometry();
    scene.add(
      new THREE.Mesh(geometry, first),
      new THREE.Mesh(geometry, [first, second]),
      new THREE.Line(new THREE.BufferGeometry(), second),
      new THREE.Group(),
    );
    scene.overrideMaterial = override;
    const versions: number[] = [first.version, second.version, override.version];
    AutoMovieRenderSceneShadow.invalidatePrograms(scene);
    assert.deepEqual([first.version, second.version, override.version],
      versions.map((value: number): number => value + 1),
    );
    scene.overrideMaterial = null;
    const renderer: IAutoMovieRenderScenePassRenderer = createScenePassRendererDouble();
    const environment: {
      image: null;
      background: null;
      intensity: number;
      rotationDeg: number;
      exposure: number;
      toneMapping: "none";
      shadows: { enabled: boolean; type: "pcf" };
    } = {
      image: null,
      background: null,
      intensity: 1,
      rotationDeg: 0,
      exposure: 1,
      toneMapping: "none" as const,
      shadows: { enabled: false, type: "pcf" as const },
    };
    const before: number = first.version;
    AutoMovieRenderScenePass.render(
      renderer,
      scene,
      new THREE.Camera(),
      environment,
      "beauty",
    );
    assert.deepEqual(first.version,
      before + 2,
    );
    const same: number = first.version;
    AutoMovieRenderScenePass.render(
      renderer,
      scene,
      new THREE.Camera(),
      { ...environment, shadows: { enabled: true, type: "pcf" } },
      "beauty",
    );
    assert.deepEqual(first.version,
      same,
    );
    AutoMovieRenderScenePass.render(
      renderer,
      scene,
      new THREE.Camera(),
      { ...environment, shadows: { enabled: true, type: "vsm" } },
      "beauty",
    );
    assert.deepEqual(first.version,
      same + 2,
    );
    const failure: Error = new Error("program update rejected");
    class RejectingMaterial extends THREE.MeshBasicMaterial {
      public override set needsUpdate(value: boolean) {
        if (value) throw failure;
      }
    }
    const failedScene: THREE.Scene<THREE.Object3DEventMap> = new THREE.Scene(),
      failedMaterial: RejectingMaterial = new RejectingMaterial();
    failedMaterial.needsUpdate = false;
    failedScene.add(new THREE.Mesh(geometry, failedMaterial));
    let caught: unknown;
    try {
      AutoMovieRenderScenePass.render(
        renderer,
        failedScene,
        new THREE.Camera(),
        environment,
        "beauty",
      );
    } catch (error) {
      caught = error;
    }
    assert.ok(caught instanceof AggregateError &&
        caught.errors[0] === failure &&
        caught.errors[1] === failure,
    );
    assert.deepEqual([renderer.shadowMap.enabled, renderer.shadowMap.type],
      [true, THREE.PCFShadowMap],
    );
    failedMaterial.dispose();
    first.dispose();
    second.dispose();
    override.dispose();
    geometry.dispose();
  });
});

describe("shadow admission", (): void => {
  /**
   * Scene-pass admission reaches the same point/VSM refusal as an authored scene
   * before policy writes or the supplied draw callback is requested.
   *
   * Scenarios:
   *
   * 1. Casting point VSM refuses, including hidden lights, while adjacent PCF,
   *    disabled VSM and noncasting point VSM remain supported.
   * 2. Directional, spot and non-shadow light populations retain supported VSM.
   * 3. Scene-owned VSM refuses before changing host state; a beauty pass
   *    without an environment and a structural guide draw no shadow map, so the
   *    host's own VSM filter refuses neither, and both restore the original
   *    policy.
   *
   */
  test("refuses a point light under the scene's VSM before writing policy or asking for the draw", (): void => {
    const scene: THREE.Scene<THREE.Object3DEventMap> = new THREE.Scene(),
      point: THREE.PointLight = new THREE.PointLight();
    point.name = "point-caster";
    point.castShadow = true;
    point.visible = false;
    scene.add(point, new THREE.AmbientLight(), new THREE.Group());
    let refused: unknown;
    try {
      AutoMovieRenderSceneShadow.assertProfile(scene, {
        enabled: true,
        type: "vsm",
      });
    } catch (error) {
      refused = error;
    }
    assert.ok(refused instanceof Error &&
        refused.message.includes("point-caster") &&
        refused.message.includes("castShadow"),
    );
    AutoMovieRenderSceneShadow.assertProfile(scene, {
      enabled: true,
      type: "pcf",
    });
    AutoMovieRenderSceneShadow.assertProfile(scene, {
      enabled: false,
      type: "vsm",
    });
    point.castShadow = false;
    AutoMovieRenderSceneShadow.assertProfile(scene, {
      enabled: true,
      type: "vsm",
    });
    const directional: THREE.DirectionalLight = new THREE.DirectionalLight(),
      spot: THREE.SpotLight = new THREE.SpotLight();
    directional.castShadow = true;
    spot.castShadow = true;
    scene.add(directional, spot);
    AutoMovieRenderSceneShadow.assertProfile(scene, {
      enabled: true,
      type: "vsm",
    });
    assert.deepEqual([
        readShadowLightSource("p", point),
        readShadowLightSource("d", directional),
        readShadowLightSource("s", spot),
        readShadowLightSource("a", new THREE.AmbientLight()),
        readShadowLightSource("g", new THREE.Group()),
      ],
      [
        { id: "p", type: "point", castShadow: false },
        { id: "d", type: "directional", castShadow: true },
        { id: "s", type: "spot", castShadow: true },
        null,
        null,
      ],
    );
    point.name = "";
    point.castShadow = true;
    let draws: number = 0;
    const renderer: IAutoMovieRenderScenePassRenderer =
      createScenePassRendererDouble((): void => {
        draws++;
      });
    const environment: {
      image: null;
      background: null;
      intensity: number;
      rotationDeg: number;
      exposure: number;
      toneMapping: "acesFilmic";
      shadows: { enabled: boolean; type: "vsm" };
    } = {
      image: null,
      background: null,
      intensity: 1,
      rotationDeg: 0,
      exposure: 1.5,
      toneMapping: "acesFilmic" as const,
      shadows: { enabled: true, type: "vsm" as const },
    };
    let failed: boolean = false;
    try {
      AutoMovieRenderScenePass.render(
        renderer,
        scene,
        new THREE.Camera(),
        environment,
        "beauty",
      );
    } catch {
      failed = true;
    }
    assert.ok(failed &&
        draws === 0 &&
        renderer.toneMapping === THREE.NoToneMapping &&
        nclose(renderer.toneMappingExposure, 1, 0) &&
        renderer.shadowMap.type === THREE.PCFShadowMap,
    );
    renderer.shadowMap.type = THREE.VSMShadowMap;
    AutoMovieRenderScenePass.render(
      renderer,
      scene,
      new THREE.Camera(),
      undefined,
      "beauty",
    );
    AutoMovieRenderScenePass.render(
      renderer,
      scene,
      new THREE.Camera(),
      environment,
      "normal",
    );
    assert.deepEqual([draws, renderer.shadowMap.enabled, renderer.shadowMap.type],
      [2, true, THREE.VSMShadowMap],
    );
  });
});

describe("shadow targets", (): void => {
  /**
   * A filter change retires all retained per-light shadow products, including a
   * hidden light, so renderer-global filter history cannot admit stale depth.
   *
   * Scenarios:
   *
   * 1. Empty, ordinary and non-shadow lights remain valid; hidden shadow lights
   *    release shared targets/depth exactly once and clear their public slots.
   * 2. Independent disposal failures preserve both errors after every slot is
   *    cleared and later resources have been attempted.
   * 3. A source pass changing filter retires both previous and newly produced
   *    attachments, leaving the restored renderer dirty for its next direct
   *    draw.
   * 4. Failed retirement keeps its original outcome without another disposal
   *    attempt; later scene passes, including another scene, request no draw.
   *
   */
  test("retires every retained per-light shadow target, hidden lights included, on a filter change", (): void => {
    let draws: number = 0;
    const renderer: Renderer = rendererFacts((): void => {
      ++draws;
      directional.shadow.map = new THREE.WebGLRenderTarget(4, 4);
    });
    const empty: THREE.Scene = new THREE.Scene();
    empty.add(new THREE.Group(), new THREE.AmbientLight());
    AutoMovieRenderSceneShadow.resetTargets(empty, renderer);
    const scene: THREE.Scene = new THREE.Scene(),
      directional: THREE.DirectionalLight = new THREE.DirectionalLight(),
      spot: THREE.SpotLight = new THREE.SpotLight();
    spot.visible = false;
    scene.add(directional, spot);
    const target: THREE.WebGLRenderTarget = new THREE.WebGLRenderTarget(4, 4),
      depth: THREE.DepthTexture = new THREE.DepthTexture(4, 4),
      distribution: THREE.WebGLRenderTarget = new THREE.WebGLRenderTarget(4, 4);
    target.depthTexture = depth;
    directional.shadow.map = target;
    spot.shadow.map = target;
    spot.shadow.mapPass = distribution;
    const disposed: [number, number, number] = [0, 0, 0];
    target.addEventListener("dispose", (): void => {
      disposed[0]++;
    });
    depth.addEventListener("dispose", (): void => {
      disposed[1]++;
    });
    distribution.addEventListener("dispose", (): void => {
      disposed[2]++;
    });
    AutoMovieRenderSceneShadow.resetTargets(scene, renderer);
    assert.deepEqual(disposed,
      [1, 1, 1],
    );
    assert.deepEqual([
        readShadowSlots(directional.shadow).map,
        readShadowSlots(spot.shadow).map,
        readShadowSlots(spot.shadow).mapPass,
        directional.shadow.needsUpdate,
        spot.shadow.needsUpdate,
      ],
      [null, null, null, true, true],
    );
    AutoMovieRenderSceneShadow.resetTargets(scene, renderer);
    assert.deepEqual(disposed,
      [1, 1, 1],
    );
    const failed: THREE.WebGLRenderTarget = new THREE.WebGLRenderTarget(4, 4),
      later: THREE.WebGLRenderTarget = new THREE.WebGLRenderTarget(4, 4),
      first: Error = new Error("first"),
      second: Error = new Error("second");
    const attempts: [number, number] = [0, 0];
    directional.shadow.map = failed;
    spot.shadow.map = later;
    failed.addEventListener("dispose", (): void => {
      attempts[0]++;
      throw first;
    });
    later.addEventListener("dispose", (): void => {
      attempts[1]++;
      throw second;
    });
    let caught: unknown;
    try {
      AutoMovieRenderSceneShadow.resetTargets(scene, renderer);
    } catch (error) {
      caught = error;
    }
    assert.ok(caught instanceof AggregateError &&
        caught.errors[0] === first &&
        caught.errors[1] === second,
    );
    assert.deepEqual([readShadowSlots(directional.shadow).map, readShadowSlots(spot.shadow).map],
      [null, null],
    );
    const repeated: ReturnType<typeof caughtFailure> = caughtFailure((): void =>
      AutoMovieRenderSceneShadow.resetTargets(scene, renderer),
    );
    const refused: ReturnType<typeof caughtFailure> = caughtFailure((): void =>
      AutoMovieRenderScenePass.render(
        renderer,
        scene,
        new THREE.Camera(),
        undefined,
        "beauty",
      ),
    );
    assert.ok(repeated.threw &&
        refused.threw &&
        repeated.error === caught &&
        refused.error === caught,
    );
    const budget: ReturnType<typeof caughtFailure> = caughtFailure(
      (): ReturnType<typeof AutoMovieRenderSceneShadow.readTextureTargets> =>
        AutoMovieRenderSceneShadow.readTextureTargets(
          "failed",
          renderer,
          new Map(),
        ),
    );
    assert.ok(budget.threw && budget.error === caught,
    );
    assert.deepEqual(draws,
      0,
    );
    assert.deepEqual(attempts,
      [1, 1],
    );
    const healthyRenderer: Renderer = rendererFacts((): void => {
      ++draws;
      directional.shadow.map = new THREE.WebGLRenderTarget(4, 4);
    });
    AutoMovieRenderScenePass.render(
      healthyRenderer,
      scene,
      new THREE.Camera(),
      {
        image: null,
        background: null,
        intensity: 1,
        rotationDeg: 0,
        exposure: 1,
        toneMapping: "none",
        shadows: { enabled: true, type: "vsm" },
      },
      "beauty",
    );
    assert.deepEqual([
        healthyRenderer.shadowMap.type,
        healthyRenderer.shadowMap.needsUpdate,
        readShadowSlots(directional.shadow).map,
      ],
      [THREE.PCFShadowMap, true, null],
    );
    let postAttempts: number = 0;
    const postRenderer: Renderer = rendererFacts((): void => {
      ++draws;
      const target: THREE.WebGLRenderTarget = new THREE.WebGLRenderTarget(4, 4);
      target.addEventListener("dispose", (): void => {
        ++postAttempts;
        throw first;
      });
      directional.shadow.map = target;
      postRenderer.shadowMap.needsUpdate = false;
    });
    let restoreFailure: unknown;
    try {
      AutoMovieRenderScenePass.render(
        postRenderer,
        scene,
        new THREE.Camera(),
        {
          image: null,
          background: null,
          intensity: 1,
          rotationDeg: 0,
          exposure: 1,
          toneMapping: "none",
          shadows: { enabled: true, type: "vsm" },
        },
        "beauty",
      );
    } catch (error) {
      restoreFailure = error;
    }
    assert.ok(restoreFailure === first,
    );
    assert.deepEqual([
        postRenderer.shadowMap.needsUpdate,
        readShadowSlots(directional.shadow).map,
      ],
      [true, null],
    );
    const postRepeat: ReturnType<typeof caughtFailure> = caughtFailure((): void =>
      AutoMovieRenderScenePass.render(
        postRenderer,
        empty,
        new THREE.Camera(),
        undefined,
        "beauty",
      ),
    );
    assert.ok(postRepeat.threw && postRepeat.error === first,
    );
    assert.deepEqual([draws, postAttempts],
      [2, 1],
    );
  });

  /** Observe the public mutable slots after an operation that owns their change. */
  function readShadowSlots(shadow: THREE.LightShadow): {
    map: THREE.RenderTarget | null;
    mapPass: THREE.RenderTarget | null;
    needsUpdate: boolean;
  } {
    return {
      map: shadow.map,
      mapPass: shadow.mapPass,
      needsUpdate: shadow.needsUpdate,
    };
  }

  /** Reuse the existing inline orchestration facts with an owned draw callback. */
  /** A scene-pass renderer that also reports its texture size limit. */
  type Renderer = IAutoMovieRenderScenePassRenderer &
    IAutoMovieRenderShadowTextureHost;

  function rendererFacts(draw: () => void): Renderer {
    return {
      ...createScenePassRendererDouble(draw),
      capabilities: { maxTextureSize: 4096 },
    };
  }
});
