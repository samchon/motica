import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieExpression, IAutoMovieHumanVisemeWeights } from "@automovie/interface";
import * as THREE from "three";

import type { IAutoMovieRenderModelObject } from "../../index";
import { applySceneExpression } from "./applySceneExpression";

describe("applySceneExpression", (): void => {
  /** Products of binary fractions such as 0.35 and 0.75 round once. */
  const WEIGHT_TOLERANCE: number = 1e-12;

  /** The last value an expression sink received for each name. */
  function sink(
    expression: IAutoMovieExpression | null,
    visemes?: IAutoMovieHumanVisemeWeights,
    object: THREE.Group = new THREE.Group(),
  ): Map<string, number> {
    const values: Map<string, number> = new Map();
    const model: IAutoMovieRenderModelObject = {
      object,
      bones: new Map(),
      parts: new Map(),
      expressionTargets: [{ setExpressionValue: (name: string, weight: number): void => void values.set(name, weight) }],
    };
    applySceneExpression(model, expression, visemes);
    return values;
  }

  function close(actual: number | undefined, expected: number, name: string): void {
    assert.ok(actual !== undefined && Math.abs(actual - expected) <= WEIGHT_TOLERANCE, `${name}: ${actual}`);
  }

  test("writes a preset and its scaled channels at the clamped intensity, then blendshapes over them", (): void => {
    const values: Map<string, number> = sink({
      preset: "happy",
      intensity: 2,
      blendshapes: [{ channel: "cheekSquintLeft", weight: 0.1 }],
    });
    close(values.get("happy"), 1, "preset");
    close(values.get("mouthSmileLeft"), 1, "smile");
    close(values.get("cheekSquintRight"), 0.35, "scaled");
    // A blendshape replaces the preset's value, even when lower.
    close(values.get("cheekSquintLeft"), 0.1, "blendshape");
  });

  test("resets every preset and ARKit name a sink may hold", (): void => {
    const values: Map<string, number> = sink({ preset: "neutral", intensity: 1, blendshapes: null });
    assert.equal(values.get("happy"), 0);
    assert.equal(values.get("jawOpen"), 0);
    assert.equal(values.get("blink"), 0);
    assert.ok([...values.values()].every((weight: number): boolean => weight === 0));
  });

  test("lets the dialogue mouth replace the channels it sets and keeps the rest", (): void => {
    const values: Map<string, number> = sink(
      { preset: "surprised", intensity: 1, blendshapes: null },
      { aa: 0.25, sil: 0.75 },
    );
    // Surprise alone opens the jaw to 0.75; the mouth layer's aa sets 0.25.
    close(values.get("jawOpen"), 0.25, "jaw");
    close(values.get("browInnerUp"), 1, "brows");
  });

  test("weighs a model's own viseme targets and yields the channels of the joints its visemes own", (): void => {
    const mesh: THREE.Mesh = new THREE.Mesh();
    mesh.morphTargetDictionary = { viseme_aa: 0, viseme_PP: 1, jawLeft: 2, mouthSmileLeft: 3 };
    mesh.morphTargetInfluences = [0, 0, 0, 0];
    const model: IAutoMovieRenderModelObject = {
      object: new THREE.Group().add(mesh),
      bones: new Map(),
      parts: new Map(),
      expressionJoints: [{ channel: "jawLeft", joint: "jaw", flexion: 0, abduction: 0, twist: 4 }],
      visemeJoints: [{ viseme: "aa", joint: "jaw", flexion: 20, abduction: 0, twist: 0 }],
      visemeTargets: true,
    };
    const authored: IAutoMovieExpression = {
      preset: "neutral",
      intensity: 1,
      blendshapes: [
        { channel: "jawLeft", weight: 1 },
        { channel: "mouthSmileLeft", weight: 0.5 },
      ],
    };
    applySceneExpression(model, authored, { aa: 0.75, sil: 0.25 });
    // The viseme's own target, never a preset; the jaw's channel yields by
    // the speaking share 0.75 and the smile stays.
    assert.deepEqual(mesh.morphTargetInfluences, [0.75, 0, 0.25, 0.5]);
    applySceneExpression(model, authored, { aa: 1 });
    // A held viseme owns the jaw alone.
    assert.deepEqual(mesh.morphTargetInfluences, [1, 0, 0, 0.5]);
    applySceneExpression(model, authored, { sil: 1 });
    // Outside a line the viseme targets clear and the authored jaw returns.
    assert.deepEqual(mesh.morphTargetInfluences, [0, 0, 1, 0.5]);
  });

  test("drives imported morph targets by exact or case-folded name within the influences", (): void => {
    const mesh: THREE.Mesh = new THREE.Mesh();
    mesh.morphTargetDictionary = { JawOpen: 0, browInnerUp: 1, custom: 2, mouthFunnel: 3 };
    mesh.morphTargetInfluences = [0.5, 0.5, 0.5];
    sink({ preset: "neutral", intensity: 1, blendshapes: [{ channel: "jawOpen", weight: 0.4 }] }, undefined, new THREE.Group().add(mesh));
    // jawOpen reaches JawOpen, browInnerUp resets, an unknown name keeps its
    // value and an index past the influences is not written.
    assert.deepEqual(mesh.morphTargetInfluences, [0.4, 0, 0.5]);
  });

  test("starts a new pose for a skinned mesh, whose bounds follow its morphs", (): void => {
    const skinned: THREE.SkinnedMesh = new THREE.SkinnedMesh();
    skinned.boundingBox = new THREE.Box3();
    skinned.boundingSphere = new THREE.Sphere();
    sink(null, undefined, new THREE.Group().add(skinned));
    assert.equal(skinned.boundingBox, null);
    assert.equal(skinned.boundingSphere, null);
  });
});
