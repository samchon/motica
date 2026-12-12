import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieModelPart, IAutoMoviePhysicalShape, IAutoMovieTransform } from "@automovie/interface";
import {
  AutoMovieRenderSceneLayout,
  AutoMovieRenderThreeKind,
  type IAutoMovieRenderModelObject,
} from "@automovie/render";
import * as THREE from "three";

import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import type { AutoMovieArchetypeSpan } from "../../core/AutoMovieArchetypeSpan";
import { ofQuadrupedCarriage } from "../quadruped-placement/ofQuadrupedCarriage";
import { EQUINE_BREATHING_FLARE } from "./EQUINE_BREATHING_FLARE";
import { EQUINE_BREATHING_NOSTRILS } from "./EQUINE_BREATHING_NOSTRILS";
import { EQUINE_BREATHING_REST_DEPTH } from "./EQUINE_BREATHING_REST_DEPTH";
import { EQUINE_BREATHING_RIBCAGE } from "./EQUINE_BREATHING_RIBCAGE";
import type { IQuadrupedBarrelSection } from "./IQuadrupedBarrelSection";
import { layerEquineBreathingArchetype } from "./layerEquineBreathingArchetype";
import { posedQuadrupedBarrel } from "./posedQuadrupedBarrel";
import { prepareClockEquineBreathing } from "./prepareClockEquineBreathing";
import { speciesQuadrupedArchetype } from "./speciesQuadrupedArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { readArchetypeOperation } from "../seeded-parameters/readArchetypeOperation";

describe("layerEquineBreathingArchetype", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare", tempo: 0 }, 29));
  const ride = readArchetypeOperation(AutoMovieArchetypeRide.along(horse, {
    start: { x: 0, z: 0, heading: 0 },
    startSpeed: 0,
    cruise: 1,
    endSpeed: 0,
    acceleration: 1,
    deceleration: 1,
    legs: [{ kind: "straight", length: 4 }],
  }));
  const breathing = requireArchetypeFixture(layerEquineBreathingArchetype(horse, ride, { gait: "walk" }));

  test("keeps the ride's plan, duration and instants", (): void => {
    assert.equal(breathing.plan, ride.plan);
    assert.equal(breathing.duration, ride.duration);
    assert.equal(breathing.instants, ride.instants);
  });

  test("breathes on the free resting clock at a walk", (): void => {
    const clock = prepareClockEquineBreathing([]);
    for (const t of [0, 0.7, 1.9, 2.5]) assert.deepEqual(breathing.breath(t), clock(t), `t = ${t}`);
  });

  test("holds the physical barrel and withers through ribcage expansion", (): void => {
    const base = ride.at(0).archetype;
    const swollen = breathing.at(0).archetype;
    const fixed: Set<string> = new Set([
      "trunk",
      "hindquarters",
      "withers",
      ...EQUINE_BREATHING_NOSTRILS,
    ]);
    assert.deepEqual(
      swollen.shapes().filter((shape: IAutoMoviePhysicalShape): boolean => fixed.has(shape.id)),
      base.shapes().filter((shape: IAutoMoviePhysicalShape): boolean => fixed.has(shape.id)),
    );
    assert.deepEqual(posedQuadrupedBarrel(swollen, "trunk"), posedQuadrupedBarrel(base, "trunk"));
  });

  test("swells the displayed coat and moves the rigid fittings with its ribcage", (): void => {
    const fitted = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "saddle", tempo: 0 }, 29));
    const fittedRide = readArchetypeOperation(AutoMovieArchetypeRide.along(fitted, ride.plan));
    const carriers = ofQuadrupedCarriage(fitted, speciesQuadrupedArchetype(fitted));
    // At t = 0 the breath is full: phase 0.
    const base = fittedRide.at(0).archetype;
    const swollen = requireArchetypeFixture(layerEquineBreathingArchetype(fitted, fittedRide, { gait: "walk" })).at(0).archetype;
    const ribcage: IAutoMovieModelPart | undefined =
      swollen.parts.find((part: IAutoMovieModelPart): boolean => part.id === EQUINE_BREATHING_RIBCAGE);
    const rest: IAutoMovieModelPart | undefined =
      base.parts.find((part: IAutoMovieModelPart): boolean => part.id === EQUINE_BREATHING_RIBCAGE);
    assert.ok(ribcage !== undefined && rest !== undefined && ribcage.transform !== null && rest.transform !== null);
    assert.equal(ribcage.geometry, rest.geometry);
    assert.deepEqual(ribcage.transform.translation, rest.transform.translation);
    assert.deepEqual(ribcage.transform.rotation, rest.transform.rotation);
    const section = AutoMovieArchetypeQuadruped.record(horse).barrel.trunk.section;
    const grown: IQuadrupedBarrelSection = {
      halfWidth: section.halfWidth * ribcage.transform.scale.x,
      halfDepth: section.halfDepth * ribcage.transform.scale.z,
    };
    assert.ok(Math.abs(grown.halfWidth - section.halfWidth - EQUINE_BREATHING_REST_DEPTH) <= 1e-12);
    assert.ok(Math.abs(grown.halfDepth - section.halfDepth - EQUINE_BREATHING_REST_DEPTH) <= 1e-12);
    assert.equal(ribcage.transform.scale.y, 1);
    const whole: THREE.Matrix4 = matrix(rest.transform);
    const fit: THREE.Matrix4 = matrix(ribcage.transform).multiply(whole.invert());
    const spans: ReadonlySet<string> = new Set(
      base.spans.map((span: AutoMovieArchetypeSpan.ISpan): string => span.id),
    );
    let moved: number = 0;
    for (const [place, part] of base.parts.entries()) {
      const after: IAutoMovieModelPart | undefined = swollen.parts[place];
      assert.ok(after !== undefined);
      if (part.transform === null || after.transform === null || part.id === EQUINE_BREATHING_RIBCAGE) continue;
      if (spans.has(part.id)) {
        const state: AutoMovieArchetypeSpan.IState = requireArchetypeFixture(swollen.span(part.id));
        assert.ok(after.geometry.type === "primitive" && after.geometry.shape.type === "cylinder", part.id);
        assert.ok(Math.abs(after.geometry.shape.height - state.length) <= 1e-12, part.id);
        assert.ok(AutoMovieEngineVector3.distance(
          after.transform.translation,
          AutoMovieEngineVector3.scale(AutoMovieEngineVector3.add(state.from, state.to), 0.5),
        ) <= 1e-12, part.id);
        continue;
      }
      const shift: number = AutoMovieEngineVector3.distance(after.transform.translation, part.transform.translation);
      if (carriers.parts[place] === "trunk" && part.id !== "withers") {
        const { x, y, z } = part.transform.translation;
        assert.ok(AutoMovieEngineVector3.distance(
          after.transform.translation, new THREE.Vector3(x, y, z).applyMatrix4(fit),
        ) <= 1e-12, part.id);
        assert.deepEqual(after.transform.rotation, part.transform.rotation);
        assert.deepEqual(after.transform.scale, part.transform.scale);
        if (shift > 0) ++moved;
      } else assert.equal(shift, 0, part.id);
    }
    assert.ok(moved > 0);

    const coat: IAutoMovieModelPart | undefined =
      base.parts.find((part: IAutoMovieModelPart): boolean => part.id === "skin");
    assert.ok(coat?.geometry.type === "mesh");
    const { positions, partSkin } = coat.geometry.mesh;
    assert.ok(partSkin !== undefined);
    const joint: number = partSkin.joints.indexOf(EQUINE_BREATHING_RIBCAGE);
    assert.ok(joint >= 0);
    let outer: number = -1;
    for (let vertex: number = 0; vertex < positions.length / 3; ++vertex)
      if (partSkin.boneIndices[4 * vertex] === joint && partSkin.weights[4 * vertex] === 1 &&
          (outer === -1 || positions[3 * vertex]! > positions[3 * outer]!))
        outer = vertex;
    assert.ok(outer !== -1);
    const before: IAutoMovieRenderModelObject = AutoMovieRenderSceneLayout.buildModel(base);
    const after: IAutoMovieRenderModelObject = AutoMovieRenderSceneLayout.buildModel(swollen);
    const original: THREE.Object3D = before.parts.get("skin")!;
    const breathingCoat: THREE.Object3D = after.parts.get("skin")!;
    assert.ok(AutoMovieRenderThreeKind.isAutoMovieSkinnedMesh(original));
    assert.ok(AutoMovieRenderThreeKind.isAutoMovieSkinnedMesh(breathingCoat));
    const grownVertex: THREE.Vector3 = breathingCoat.getVertexPosition(outer, new THREE.Vector3());
    const restVertex: THREE.Vector3 = original.getVertexPosition(outer, new THREE.Vector3());
    const growth: number = grownVertex.x - restVertex.x;
    // The displayed rest buffers use float32 positions.
    assert.ok(Math.abs(growth - EQUINE_BREATHING_REST_DEPTH) < 1e-6);

    /** Direct Three transform of the observed parent frame. */
    function matrix(frame: IAutoMovieTransform): THREE.Matrix4 {
      return new THREE.Matrix4().compose(
        new THREE.Vector3(frame.translation.x, frame.translation.y, frame.translation.z),
        new THREE.Quaternion(frame.rotation.x, frame.rotation.y, frame.rotation.z, frame.rotation.w),
        new THREE.Vector3(frame.scale.x, frame.scale.y, frame.scale.z),
      );
    }
  });

  test("keeps every rest geometry, cell, mass and record through a stride and a recovery", (): void => {
    // A hard effort: the nostrils flare and the barrel swells deep, then both fall back to rest.
    const hard = requireArchetypeFixture(layerEquineBreathingArchetype(horse, ride, {
      gait: "walk",
      efforts: [{ from: 0, duration: ride.duration, rate: EQUINE_BREATHING_FLARE.rate, depth: 4 * EQUINE_BREATHING_REST_DEPTH }],
    }));
    let flared: number = 0;
    for (let k = 0; k <= 40; k++) {
      const t: number = (ride.duration * k) / 40;
      const base = ride.at(t).archetype;
      const sample = hard.at(t).archetype;
      assert.equal(sample.convexCells, base.convexCells, `t = ${t}`);
      assert.equal(sample.record, base.record, `t = ${t}`);
      assert.equal(sample.masses, base.masses, `t = ${t}`);
      assert.deepEqual(sample.body, base.body, `t = ${t}`);
      for (const [place, part] of base.parts.entries()) {
        const after: IAutoMovieModelPart | undefined = sample.parts[place];
        assert.ok(after !== undefined);
        assert.equal(after.geometry, part.geometry, `${part.id} at t = ${t}`);
        if (EQUINE_BREATHING_NOSTRILS.includes(part.id) && after.transform !== null && after.transform.scale.x > 1) ++flared;
      }
    }
    assert.ok(flared > 0);
  });

  test("returns to the rest barrel at the empty half of the breath", (): void => {
    // Twelve breaths a minute: the breath is empty at 2.5 s.
    const base = ride.at(2.5).archetype;
    const empty = breathing.at(2.5).archetype;
    for (const [place, part] of base.parts.entries()) {
      const after: IAutoMovieModelPart | undefined = empty.parts[place];
      assert.ok(after !== undefined && (part.transform === null) === (after.transform === null));
      if (part.transform !== null && after.transform !== null)
        assert.ok(AutoMovieEngineVector3.distance(after.transform.translation, part.transform.translation) <= 1e-12, part.id);
    }
  });

  test("reads an affordance through the breathing sample", (): void => {
    const saddled = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "saddle", tempo: 0 }, 29));
    const saddledRide = readArchetypeOperation(AutoMovieArchetypeRide.along(saddled, {
      start: { x: 0, z: 0, heading: 0 },
      startSpeed: 0,
      cruise: 1,
      endSpeed: 0,
      acceleration: 1,
      deceleration: 1,
      legs: [{ kind: "straight", length: 4 }],
    }));
    const saddledBreathing = requireArchetypeFixture(layerEquineBreathingArchetype(saddled, saddledRide, { gait: "walk" }));
    const sample = saddledBreathing.at(0.4);
    const expected = AutoMovieArchetypeFrame.compose(sample.placement, sample.archetype.affordance("seat").frame);
    assert.ok(AutoMovieEngineVector3.distance(saddledBreathing.frame("seat", 0.4).translation, expected.translation) <= 1e-12);
  });
});
