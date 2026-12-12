import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieModel,
  IAutoMoviePrimitiveShape,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieEngineAir,
  AutoMovieEngineMotionBallistic as Ballistic,
  AutoMovieEngineStage,
} from "../index";

describe("AutoMovieEngineStage.stageScene", (): void => {
  /**
   * @evidence contracts/development/common.md#meaningful-documentation Documents independent rotation and scale admission.
   * @evidence contracts/development/testing.md#behavioral-verification Uses the public stage entry with one malformed set piece and no other actors.
   * @evidence contracts/development/testing.md#independent-expectations A quaternion of length two and a zero scale both violate the declared pose domain.
   */
  test("reports independent staging constraints without composing a set", (): void => {
    const staged = AutoMovieEngineStage.stageScene(
      { logline: "A chair rests on the stage.", theme: "Practice", cast: [], beats: [] },
      {
        scene: { id: "practice", name: "Practice" },
        plan: "Place the chair.",
        actors: [],
        cameras: [],
        lights: [],
        set: [{
          node: "chair",
          model: "chair",
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0, w: 2 },
          scale: 0,
        }],
      },
    );
    assert.equal(staged.success, false);
    assert.deepEqual(
      staged.errors.map((error) => [error.domain, error.kind, error.path]),
      [
        ["constraint", "range", "$input.set[0].rotation"],
        ["constraint", "range", "$input.set[0].scale"],
      ],
    );
    assert.equal("data" in staged, false);
    assert.equal(staged.value, null);
  });

  /**
   * A staged round prop keeps its launch and collider identity through rebound.
   *
   * Scenarios:
   * 1. A capsule shaft hit and a tangent sphere hit use the staged world poses.
   * 2. A rebound starts at the witnessed second on a nonzero film clock.
   * 3. A copied witness or continuation, another flight and a missing scene
   *    member all fail at their ownership boundaries.
   * 4. A fixed target admits a drag-free aim and a prepared drag rebound is
   *    sampled out of order.
   * 5. Binding several props reads each staged node and model ID once. Repeated
   *    unused model IDs are harmless, while a repeated participant is refused.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The cases describe round contact, the film clock and ownership boundaries.
   * @evidence contracts/development/testing.md#behavioral-verification Stages actual model placements and uses stable ID accessors to count registry reads during the public flight preparation.
   * @evidence contracts/development/testing.md#independent-expectations Derives shaft and tangent times from a quadratic path and the drag rebound from the reciprocal speed and logarithmic distance laws.
   */
  test("a staged round prop keeps its launch and collider identity through rebound", (): void => {
    const zero: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const result = AutoMovieEngineStage.stageScene(
      {
        logline: "A ball meets a practice post in flight.",
        theme: "Practice",
        cast: [],
        beats: [],
      },
      {
        scene: { id: "practice", name: "Practice" },
        plan: "Set the ball and post on the same horizontal path.",
        actors: [],
        cameras: [],
        lights: [],
        set: [
          { node: "ball", model: "sphere", position: { x: 1.5, y: 0.5, z: 0 } },
          { node: "post", model: "capsule", position: zero },
          { node: "tangent", model: "sphere", position: { x: 0, y: 1, z: 0 } },
          { node: "rack", model: "sphere", position: { x: -30, y: 0, z: 4 } },
        ],
      },
    );
    assert.ok(result.success && result.value !== null);
    const staged = result.value;

    function roundModel(
      id: string,
      shape: IAutoMoviePrimitiveShape,
    ): IAutoMovieModel {
      return {
        id,
        name: null,
        origin: "generated",
        parts: [
          {
            id: "round",
            name: null,
            geometry: { type: "primitive", shape },
            material: null,
            attachedBone: null,
            transform: null,
          },
        ],
        skeleton: null,
        body: null,
        materials: [],
        asset: null,
      };
    }

    const sphere: IAutoMovieModel = roundModel("sphere", {
      type: "sphere",
      radius: 0.25,
    });
    const capsule: IAutoMovieModel = roundModel("capsule", {
      type: "capsule",
      radius: 0.25,
      height: 2,
    });
    const unused: IAutoMovieModel = { ...sphere, id: "unused" };
    const input: Ballistic.ISceneFlightInput = {
      staged,
      models: [sphere, capsule, unused, unused],
      prop: "ball",
      colliders: ["post", "tangent", "rack"],
      velocity: { x: -1, y: 0, z: 0 },
      gravity: { x: -4, y: 0, z: 0 },
      interval: { start: 10, end: 12 },
    };
    let nodeReads: number = 0;
    let modelReads: number = 0;
    const flight: Ballistic.ISceneFlight = Ballistic.prepareSceneFlight({
      ...input,
      staged: {
        ...staged,
        scene: {
          ...staged.scene,
          nodes: staged.scene.nodes.map((node) => {
            const id: string = node.id;
            return {
              ...node,
              get id(): string {
                ++nodeReads;
                return id;
              },
            };
          }),
        },
      },
      models: input.models.map((model: IAutoMovieModel): IAutoMovieModel => {
        const id: string = model.id;
        return {
          ...model,
          get id(): string {
            ++modelReads;
            return id;
          },
        };
      }),
    });
    const hit: Ballistic.ISceneHit | null = Ballistic.contact(
      flight,
      ["tangent", "rack", "post"],
      { start: 0.25, end: 1 },
      { thickness: 5 },
    );
    assert.ok(hit);
    assert.equal(hit.collider, "post");
    assert.ok(nclose(hit.time, 0.5, 1e-14));
    assert.ok(nclose(hit.point.x, 0.25, 1e-14));
    assert.ok(nclose(hit.normal.x, 1, 1e-14));
    const tangent: Ballistic.ISceneHit | null = Ballistic.touch(
      flight,
      "tangent",
      {
        start: 0.25,
        end: 1,
      },
    );
    assert.ok(tangent && nclose(tangent.time, (Math.sqrt(13) - 1) / 4, 1e-14));
    assert.deepEqual([nodeReads, modelReads], [4, 4]);

    const outcome = { kind: "bounce", restitution: 0.5, friction: 0 } as const;
    const rebound: Ballistic.ISceneRebound = Ballistic.rebound(
      flight,
      hit,
      outcome,
    );
    assert.ok(nclose(rebound.start, 10.5, 1e-14));
    const at = Ballistic.prepareReboundAt(rebound);
    assert.ok(nclose(at(10.625).position.x, 0.65625, 1e-14));
    assert.ok(nclose(at(10.5).velocity.x, 1.5, 1e-14));
    assert.throws(
      () => Ballistic.rebound(flight, { ...hit }, outcome),
      TypeError,
    );
    assert.throws(
      () => Ballistic.rebound(Ballistic.prepareSceneFlight(input), hit, outcome),
      TypeError,
    );
    assert.throws(() => Ballistic.prepareReboundAt({ ...rebound }), TypeError);
    assert.throws(
      () => Ballistic.prepareSceneFlight({ ...input, colliders: ["offstage"] }),
      TypeError,
    );
    assert.throws(
      () =>
        Ballistic.prepareSceneFlight({ ...input, colliders: ["post", "post"] }),
      { name: "TypeError", message: /distinct staged collider ids/ },
    );
    assert.throws(
      () =>
        Ballistic.prepareSceneFlight({
          ...input,
          models: [...input.models, capsule],
          colliders: ["post", "post"],
        }),
      { name: "TypeError", message: /requires a staged round prop for post/ },
    );
    assert.throws(
      () =>
        Ballistic.prepareSceneFlight({
          ...input,
          staged: {
            ...staged,
            scene: {
              ...staged.scene,
              nodes: [
                ...staged.scene.nodes,
                staged.scene.nodes.find((node) => node.id === input.prop)!,
              ],
            },
          },
          colliders: [input.prop],
        }),
      { name: "TypeError", message: /requires a staged round prop for ball/ },
    );
    assert.throws(
      () =>
        Ballistic.contact(
          flight,
          ["offstage"],
          { start: 0, end: 1 },
          { thickness: 1 },
        ),
      TypeError,
    );

    const noGravity: Ballistic.ISceneFlightInput = { ...input, gravity: zero };
    const aim: Ballistic.IAimResult = Ballistic.aim(
      Ballistic.prepareSceneFlight(noGravity),
      "post",
      2,
    );
    assert.ok(
      aim.success && nclose(aim.value.time, Math.hypot(1.5, 0.5) / 2, 1e-14),
    );

    const dragFlight: Ballistic.ISceneFlight = Ballistic.prepareSceneFlight({
      ...noGravity,
      velocity: { x: -2, y: 0, z: 0 },
      models: [
        {
          ...sphere,
          body: {
            mass: 1,
            centerOfMass: null,
            drag: { coefficient: 1, area: 0.25 },
          },
        },
        capsule,
      ],
    });
    const dragHit: Ballistic.ISceneHit | null = Ballistic.contact(
      dragFlight,
      ["post"],
      { start: 0, end: 2 },
      { thickness: 0.05 },
    );
    assert.ok(dragHit);
    const k: number = AutoMovieEngineAir.DENSITY / 8;
    const impact: number = Math.expm1(k) / (2 * k);
    assert.ok(nclose(dragHit.time, impact, 1e-6));
    const outgoing: number = 1 / (1 + 2 * k * impact);
    const dragAt = Ballistic.prepareReboundAt(
      Ballistic.rebound(dragFlight, dragHit, outcome),
    );
    for (const seconds of [2, 0.75, 1.75, 2]) {
      const elapsed: number = seconds - impact;
      const state = dragAt(10 + seconds);
      assert.ok(
        nclose(
          state.position.x,
          0.5 + Math.log1p(k * outgoing * elapsed) / k,
          2e-6,
        ),
      );
      assert.ok(
        nclose(state.velocity.x, outgoing / (1 + k * outgoing * elapsed), 2e-6),
      );
    }
  });
});
