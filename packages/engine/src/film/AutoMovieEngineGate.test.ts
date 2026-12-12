import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieActionTarget,
  IAutoMovieAttachAction,
  IAutoMovieClip,
  IAutoMovieConstraintViolation,
  IAutoMovieEnginePerformShotActionPlan,
  IAutoMovieEnginePerformShotGateContext,
  IAutoMovieObjectMotionGate,
  IAutoMoviePropSpec,
  IAutoMovieSceneNode,
  IAutoMovieSkeleton,
  IAutoMovieTrack,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieEngineGate,
  AutoMovieEngineViolationCollector,
} from "../index";
import { createSkeleton } from "../internal/test/archetypes/createSkeleton";
import { createDoorPropSpec } from "../internal/test/engine/createDoorPropSpec";
import { IDENTITY_TRANSFORM } from "../internal/test/engine/IDENTITY_TRANSFORM";
import { swingClip } from "../internal/test/engine/swingClip";
import { yQuat } from "../internal/test/engine/yQuat";

function placement(id: string, model: string = id): IAutoMovieSceneNode {
  return { id, model, transform: IDENTITY_TRANSFORM, motion: null, pose: null };
}

interface IAdmission {
  props?: readonly IAutoMoviePropSpec[];
  nodes?: IAutoMovieSceneNode[];
}

function gate(
  clips: readonly IAutoMovieClip[],
  override: IAdmission = {},
): IAutoMovieConstraintViolation[] {
  const input: IAutoMovieObjectMotionGate = {
    scene: {
      id: "hall",
      name: null,
      nodes: [
        placement("keeper"),
        placement("tag"),
        ...(override.nodes ?? [
          placement("doorway", "door"),
          placement("panel"),
        ]),
      ],
      cameras: [],
      lights: [],
    },
    props: override.props ?? [createDoorPropSpec()],
    clips,
    baked: [swingClip("attach:tag", "tag", 0)],
    performed: new Set(["keeper"]),
    duration: 2,
    path: "$input.objectMotions",
  };
  return AutoMovieEngineGate.gateAuthoredObjectMotions(input);
}

function rejects(
  clips: readonly IAutoMovieClip[],
  expected: string,
  override: IAdmission = {},
): void {
  const violations: IAutoMovieConstraintViolation[] = gate(clips, override);
  assert.ok(
    violations.some(
      (v: IAutoMovieConstraintViolation): boolean =>
        v.severity === "error" &&
        v.path.startsWith("$input.objectMotions") &&
        v.expected.includes(expected),
    ),
    JSON.stringify(violations),
  );
}

describe("AutoMovieEngineGate.gatePerformShotStageAction", (): void => {
  /**
   * The stage action gate checks the clip id that the host will resolve for an
   * authored enact action.
   *
   * Scenarios:
   *
   * 1. A nonblank clip id adds no violation.
   * 2. An empty or whitespace-only id adds a type violation at its clip field.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios identify a nonblank external clip reference and the invalid authored clip field.
   * @evidence contracts/development/testing.md#behavioral-verification The test sends enact choices through the public stage-action gate and observes the recorded type violations for valid, empty and whitespace identifiers.
   * @evidence contracts/development/testing.md#independent-expectations The host receives the literal admitted ID. A string with visible characters can address a clip, while an empty string or a string stripped to empty cannot. The authored action index fixes the reported field.
   */
  test("the stage action gate checks the clip id that the host will resolve for an authored enact action", (): void => {
    const out: AutoMovieEngineViolationCollector = new AutoMovieEngineViolationCollector();
    const context: IAutoMovieEnginePerformShotGateContext = {
      out,
      staged: {
        scene: { id: "studio", name: null, nodes: [], cameras: [], lights: [] },
        mounts: [],
      },
      performance: {
        beat: "entrance",
        plan: "",
        draft: [],
        revise: { review: "", final: null },
        duration: 1,
      },
      base: "$input.draft",
      skeleton: (): null => null,
      hasActorContext: undefined,
      gaits: undefined,
      nodeIds: new Set<string>(["actor"]),
      cameraIds: new Set<string>(),
      nodePositions: new Map(),
      formationById: new Map(),
      formationPoints: new Map(),
      targetAt: undefined,
    };
    const plan: IAutoMovieEnginePerformShotActionPlan = {
      liveCamera: null,
      stageActions: [],
      stageActionPaths: [],
      frames: [],
      launches: [],
      attachments: [],
    };
    ["entrance-move", "", " \t"].forEach((clip: string, index: number): void =>
      AutoMovieEngineGate.gatePerformShotStageAction(
        context,
        plan,
        { verb: "enact", actor: "actor", start: 0, duration: 1, clip },
        ["actor"],
        index,
      ),
    );
    assert.deepEqual(out.items.map(({ kind, path }) => ({ kind, path })), [
        { kind: "type", path: "$input.draft[1].clip" },
        { kind: "type", path: "$input.draft[2].clip" },
      ], "only the two blank clip ids receive a type violation");
  });

  /**
   * The attachment gate admits a child distinct from its rigged parent, with an
   * existing parent bone and unit orientation on any supplied offset.
   *
   * Scenarios:
   *
   * 1. The offset's nonunit quaternion is reported before admission.
   * 2. A missing bone, an unstaged parent and a self attachment are refused.
   * 3. A valid job follows earlier refusals and retains its source index and
   *    original bone-local offset.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios name quaternion admission, parent and bone requirements and preservation of the admitted action source and offset.
   * @evidence contracts/development/testing.md#behavioral-verification The test calls the stage-action gate for each malformed attachment and a later valid job, then reads both the addressed refusals and the queued job fields.
   * @evidence contracts/development/testing.md#independent-expectations The fixture stages specific child and parent identities and a known bone. Their presence and distinctness determine admission independently. A nonunit quaternion violates the offset representation, and the valid case must retain its original bone-local values.
   */
  test("the attachment gate admits a child distinct from its rigged parent, with an existing parent bone and unit orientation on any supplied offset", (): void => {
    const out: AutoMovieEngineViolationCollector = new AutoMovieEngineViolationCollector();
    const rig: IAutoMovieSkeleton = createSkeleton();
    const context: IAutoMovieEnginePerformShotGateContext = {
      out,
      staged: {
        scene: { id: "stage", name: null, nodes: [], cameras: [], lights: [] },
        mounts: [],
      },
      performance: {
        beat: "handoff",
        plan: "",
        draft: [],
        revise: { review: "", final: null },
        duration: 2,
      },
      base: "$input.draft",
      skeleton: (node: string): IAutoMovieSkeleton | null =>
        node === "carrier" ? rig : null,
      hasActorContext: undefined,
      gaits: undefined,
      nodeIds: new Set<string>(["prop", "carrier"]),
      cameraIds: new Set<string>(),
      nodePositions: new Map(),
      formationById: new Map(),
      formationPoints: new Map(),
      targetAt: undefined,
    };
    const plan: IAutoMovieEnginePerformShotActionPlan = {
      liveCamera: null,
      stageActions: [],
      stageActionPaths: [],
      frames: [],
      launches: [],
      attachments: [],
    };
    const authored: IAutoMovieAttachAction = {
      verb: "attachTo",
      actor: "prop",
      parent: "carrier",
      bone: "leftHand",
      start: 0,
      duration: 1,
      offset: {
        position: { x: 0.25, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
    };
    const requests: IAutoMovieAttachAction[] = [
      {
        ...authored,
        offset: {
          position: { x: 0.25, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0, w: 2 },
        },
      },
      { ...authored, bone: "rightHand" },
      { ...authored, parent: "missing" },
      { ...authored, actor: "carrier" },
      authored,
    ];
    requests.forEach((request: IAutoMovieAttachAction, index: number): void =>
      AutoMovieEngineGate.gatePerformShotStageAction(
        context,
        plan,
        request,
        [index === 3 ? "carrier" : "prop"],
        index,
      ),
    );
    assert.deepEqual(out.items.map(({ path }) => path), [
        "$input.draft[0].offset.rotation",
        "$input.draft[1].bone",
        "$input.draft[2].parent",
        "$input.draft[3].actor",
      ], "each rejected attachment addresses its own failed premise");
    assert.ok(plan.attachments.length === 1 &&
        plan.attachments[0]?.index === 4 &&
        plan.attachments[0]?.action === authored, "only the admitted job retains the original action and index");
  });

  /**
   * Locomote admission reads the staged actor origin and checks horizontal
   * travel. Relative targets do not need a staged world point.
   *
   * Scenarios:
   *
   * 1. Destinations at the same world ground point and one metre to the right are
   *    accepted. A one-metre drop without horizontal travel is refused.
   * 2. A rigged bone destination is sampled at the action's start. A relative
   *    heading bypasses placement but still checks the actor's allowed gait.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios distinguish horizontal and vertical-only motion, sampled bone coordinates and a relative heading with gait validation.
   * @evidence contracts/development/testing.md#behavioral-verification The test sends world points, a rigged bone and a relative heading to the real action gate. It checks boarding of admitted locomotion and observes when target sampling and failures occur.
   * @evidence contracts/development/testing.md#independent-expectations The staged origin makes the unchanged ground point and one-metre horizontal move admissible, while a pure one-metre drop does not produce horizontal travel. A bone is read at the action's authored start. A relative heading has no required world point but still uses the actor's gait options.
   */
  test("locomote admission reads the staged actor origin and checks horizontal travel", (): void => {
    const out: AutoMovieEngineViolationCollector =
      new AutoMovieEngineViolationCollector();
    const start: IAutoMovieVector3 = { x: 3, y: 2, z: 1 };
    const reads: number[] = [];
    const context: IAutoMovieEnginePerformShotGateContext = {
      out,
      staged: {
        scene: { id: "stage", name: null, nodes: [], cameras: [], lights: [] },
        mounts: [],
      },
      performance: {
        beat: "travel",
        plan: "",
        draft: [],
        revise: { review: "", final: null },
        duration: 2,
      },
      base: "$input.draft",
      skeleton: (node: string): IAutoMovieSkeleton | null =>
        node === "mark" ? createSkeleton() : null,
      hasActorContext: undefined,
      gaits: (): string[] => ["walk"],
      nodeIds: new Set<string>(["actor", "mark"]),
      cameraIds: new Set<string>(),
      nodePositions: new Map<string, IAutoMovieVector3>([
        ["actor", start],
        ["mark", { x: 4, y: 2, z: 1 }],
      ]),
      formationById: new Map(),
      formationPoints: new Map(),
      targetAt: (
        target: IAutoMovieActionTarget,
        seconds: number,
      ): IAutoMovieVector3 | null => {
        reads.push(seconds);
        return target.kind === "bone" ? { x: 4, y: 2, z: 1 } : null;
      },
    };
    const plan: IAutoMovieEnginePerformShotActionPlan = {
      liveCamera: null,
      stageActions: [],
      stageActionPaths: [],
      frames: [],
      launches: [],
      attachments: [],
    };
    function admit(
      to: IAutoMovieActionTarget,
      index: number,
      gait: string = "walk",
    ): void {
      return AutoMovieEngineGate.gatePerformShotStageAction(
        context,
        plan,
        { verb: "locomote", actor: "actor", start: 0.75, duration: 1, gait, to },
        ["actor"],
        index,
      );
    }
    admit({ kind: "point", point: start }, 0);
    admit({ kind: "point", point: { x: 3, y: 1, z: 1 } }, 1);
    admit({ kind: "bone", node: "mark", bone: "leftHand" }, 2);
    admit({ kind: "direction", headingDeg: 45 }, 3, "unknown-gait");
    assert.deepEqual(reads, [0.75, 0.75, 0.75], "every positional request resolves at the action start");
    assert.deepEqual(out.items.map(({ kind, path }) => [kind, path]), [
        ["range", "$input.draft[1].to"],
        ["type", "$input.draft[3].gait"],
      ], "only the vertical movement and unavailable gait refuse");
  });
});

describe("AutoMovieEngineGate.gateAuthoredObjectMotions", (): void => {
  /**
   * Object motion admission validates addresses, clocks and channel authority.
   *
   * Scenarios:
   *
   * 1. Check stage and lowered joint addresses, duplicates, performed and baked
   *    authority against independent registrations.
   * 2. Check clock and artifact validity. Legal neighbouring channels remain
   *    admissible.
   * 3. Compare symmetric turns to their analytic quaternion midpoint, a held step,
   *    an inclusive boundary and a later authority.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The numbered cases cover stage and lowered identities, duplicate and authority rules, clock admission, artifact validation and interpolation boundaries.
   * @evidence contracts/development/testing.md#behavioral-verification The test calls the authored-object-motion gate and samples adjacent admitted interpolation cases. It compares refused paths and track authority with explicit registrations and known channel boundaries.
   * @evidence contracts/development/testing.md#independent-expectations The provided registered addresses and clock intervals determine legal targets and ownership. Equal opposite turns have an analytic quaternion midpoint. Declared step and later authority keys provide separately expected held and switched values.
   */
  test("object motion admission validates addresses, clocks and channel authority", (): void => {
    const joint: string = "doorway/hinge";
    const open: IAutoMovieClip = swingClip("open", joint, 90);
    const panel: IAutoMovieClip = swingClip("panel-turn", "panel", 90);
    const absent: string =
      "neither a staged scene node nor a lowered prop articulation joint";
    assert.deepEqual(gate([open, panel]), []);
    for (const id of ["missing", "doorway/missing"])
      rejects([swingClip("open", id, 90)], absent);
    rejects([open], absent, { props: [] });
    assert.deepEqual(gate([panel], { props: [] }), []);
    const bad: IAutoMoviePropSpec = createDoorPropSpec();
    bad.model.id = "different";
    rejects([open], absent, { props: [bad] });
    assert.deepEqual(
      gate([open], { props: [createDoorPropSpec(), createDoorPropSpec()] }),
      [],
    );
    for (const id of ["constructor", "__proto__", "toString"]) {
      const prop: IAutoMoviePropSpec = createDoorPropSpec();
      prop.node = id;
      prop.model.id = id;
      assert.deepEqual(
        gate([open], { props: [prop], nodes: [placement("doorway", id)] }),
        [],
      );
    }
    rejects([open], "twice", {
      nodes: [placement("doorway", "door"), placement(joint)],
    });
    rejects(
      [swingClip("performer", "keeper", 90)],
      "driven by this shot's performance",
    );
    rejects(
      [{ ...panel, id: "attach:tag" }],
      "collides with a clip this shot baked",
    );
    rejects([swingClip("turn", "tag", 90)], "already driven");
    assert.deepEqual(
      gate([
        swingClip("resize", "tag", 0, {
          channel: { kind: "node", node: "tag", path: "scale" },
          values: [1, 1, 1],
        }),
      ]),
      [],
    );
    rejects(
      [open, { ...panel, id: open.id }],
      "duplicates $input.objectMotions[0].id",
    );
    rejects(
      [swingClip("late", joint, 0, { times: [open.duration + 1] })],
      "inside the shot's own clock",
    );
    rejects(
      [
        swingClip("spline", joint, 0, {
          interpolation: "cubicspline",
          values: [...yQuat(0), ...yQuat(0), ...yQuat(0)],
        }),
      ],
      "step or linear",
    );
    rejects(
      [
        swingClip("dim", joint, 0, {
          channel: {
            kind: "pointer",
            pointer: "/lights/fill/intensity",
            valueType: "scalar",
          },
          values: [1],
        }),
      ],
      'channel kind must be "node"',
    );
    for (const angle of [1, 90]) {
      const spec: IAutoMoviePropSpec = createDoorPropSpec();
      assert.ok(spec.articulation);
      const limit: number = (1 + Math.cos((angle * Math.PI) / 360)) / 2;
      spec.articulation.profile.drivers = [];
      spec.articulation.profile.limits = [
        {
          channel: { kind: "node", node: "pivot", path: "rotation" },
          min: null,
          max: [null, null, null, limit],
        },
      ];
      const continuous: IAutoMovieClip = swingClip("swing", joint, -angle, {
        times: [0, 2],
        values: [...yQuat(-angle), ...yQuat(angle)],
      });
      const profile: IAdmission = { props: [spec] };
      rejects([continuous], "past the travel profile", profile);
      const turn: IAutoMovieTrack = continuous.tracks[0]!;
      rejects(
        [
          {
            ...continuous,
            loop: "repeat",
            duration: 0.001,
            tracks: [{ ...turn, times: [0, 0.001] }],
          },
        ],
        "past the travel profile",
        profile,
      );
      assert.deepEqual(
        gate(
          [{ ...continuous, tracks: [{ ...turn, interpolation: "step" }] }],
          profile,
        ),
        [],
      );
      assert.deepEqual(
        gate([continuous, swingClip("override", joint, -angle)], profile),
        [],
      );
      assert.deepEqual(gate([panel], profile), []);
      spec.articulation.profile.limits[0]!.max = [null, null, null, 1];
      assert.deepEqual(gate([continuous], profile), []);
    }
    const excess: IAutoMovieClip = swingClip("excess", joint, 150, {
      times: [0, 1],
      values: [...yQuat(150), ...yQuat(150)],
    });
    const breaches: IAutoMovieConstraintViolation[] = gate([excess]).filter(
      (v: IAutoMovieConstraintViolation): boolean =>
        v.expected.includes("door-profile"),
    );
    assert.equal(breaches.length, 1);
    assert.deepEqual(gate([swingClip("inside", joint, 109)]), []);
  });
});
