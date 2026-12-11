import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanContactWindowGround,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanVerdicts,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanEveryday,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanVerdicts,
} from "../index";
import { prepareHumanPlan } from "../internal/action-preparation/prepareHumanPlan";
import { auditStanceMotion } from "../internal/test/motions/auditStanceMotion";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";

describe("audit human verdicts", () => {
  /**
   * `AutoMovieMotionHumanVerdicts` reads every physical bound on a performance:
   * the generic audit's checks, contact, range, spin, statics and timing, each
   * reading past its limit a finding placed at its act.
   *
   * Scenarios, the average man holding a quiet stance for 1 s at the origin, his
   * planted feet the declared contacts, read at 4 Hz on a typed minimal
   * performance (`IAutoMovieMotionHumanVerdicts.IPerformance`) that displays the
   * stance:
   *
   * 1. Displayed still, the report is clean.
   * 2. Displayed sliding 0.1 m along +X over the second, the planted feet slip past
   *    the 5 mm bound: a `slip` finding on the `stand` act, and the report is not
   *    clean.
   *
   * The body is built whole (`humanFixtureBody`): the checks read its colliders,
   * soles, tangle model and mass model.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names a clean held stance and the resulting slip finding when the same planted stance travels 0.1 m.
   * @evidence contracts/development/testing.md#behavioral-verification Runs HumanVerdicts on prepared stored-body performances with no displacement and with an authored horizontal slide.
   * @evidence contracts/development/testing.md#independent-expectations A planted foot travels 0.1 m over the moving fixture's second, exceeding the 0.005 m limit. The literal action id stand fixes the expected location of its slip finding.
   */
  test("`AutoMovieMotionHumanVerdicts` reads every physical bound on a performance: the generic audit's checks, contact, range, spin, statics and timing, each reading past its limit a finding placed at its act", async () => {
    // Runs every check: every collider, the tangle model, the soles and the mass model, a whole-body read.
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context = motionActionContext(body, {});
    const motion = {
      ...prepareHumanPlan({
        end: 1,
        posture: () => context.entry.posture,
        contacts: auditStanceMotion.plants(),
        events: [],
      }),
      end: 1,
      interrupts: {},
    };
    function performance(
      shift: (seconds: number) => IAutoMovieVector3,
    ): IAutoMovieMotionHumanVerdicts.IPerformance {
      return {
        end: 1,
        performers: [{ subject: "a", body }],
        pose: () => () => context.entry.pose,
        bones: auditStanceMotion(body, { duration: 1, shift }).bones,
        prop: () => {
          throw new Error("No props");
        },
        flights: () => [],
        segments: () => [
          {
            id: "stand",
            index: 0,
            name: "stand",
            offset: 0,
            entryTime: 0,
            end: 1,
            params: {},
            motion,
          },
        ],
      };
    }
    const clean: IAutoMovieMotionHumanVerdicts.IReport =
      AutoMovieMotionHumanVerdicts.read(
        performance(() => ({ x: 0, y: 0, z: 0 })),
        4,
      );
    assert.ok(clean.clean, "still");
    const slid: IAutoMovieMotionHumanVerdicts.IReport =
      AutoMovieMotionHumanVerdicts.read(
        performance((t: number) => ({ x: 0.1 * t, y: 0, z: 0 })),
        4,
      );
    assert.ok(!slid.clean &&
        slid.findings.some(
          (f: IAutoMovieMotionHumanVerdicts.IFinding): boolean =>
            f.check === "slip" && f.act === "stand",
        ), "sliding");
  });
});

test("acting rhythm reports full observed spans and honours the declared beats and contact roles", async () => {
  const subject: string = "actor";
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const context = motionActionContext(body, {});
  const stand: IAutoMovieResolvedBones = auditStanceMotion(body).bones(subject)(0);
  const end: number = 3;
  const yaw = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 });
  const grip: IAutoMovieMotionHumanContactWindow = {
    part: "rightHand", kind: "grip", support: { kind: "prop", subject: "cup" }, start: 0, end: 1,
  };
  function view(
    position: (time: number) => number,
    raised: boolean | ((t: number) => AutoMovieHumanSide) = false,
    contacts: IAutoMovieMotionHumanContactWindow[] = [],
    turn: (t: number) => number = () => 0,
    motionEnd: number = end,
    name: string = "walk",
    height: (t: number) => number = () => 0,
  ): IAutoMovieMotionHumanVerdicts.IActingRhythmView {
    const motion: IAutoMovieMotionHumanPrepared = {
      ...prepareHumanPlan({ end: motionEnd, posture: () => context.entry.posture, contacts, events: [] }),
      end: motionEnd,
      interrupts: {},
    };
    return {
      end,
      performers: [{ subject, body }],
      segments: () => [{ id: "beat", index: 0, name, offset: 0, entryTime: 0, end: motionEnd, params: {}, motion }],
      bones: () => (t) => stand.map((bone, i) => {
        if (bone === undefined) return undefined;
        const z: number = bone.worldPosition.z + position(t);
        const side: AutoMovieHumanSide | undefined = typeof raised === "function"
          ? raised(t) : raised ? "right" : undefined;
        const base: number = side !== undefined && i === AutoMovieEngineBoneIndex[`${side}Hand`]
          ? stand[AutoMovieEngineBoneIndex[`${side}UpperArm`]]!.worldPosition.y + 0.2
          : bone.worldPosition.y;
        const y: number = base + height(t);
        return { ...bone, worldPosition: { x: bone.worldPosition.x, y, z }, worldRotation: yaw(turn(t)) };
      }),
    };
  }
  const report = (
    performance: IAutoMovieMotionHumanVerdicts.IActingRhythmView,
    options: IAutoMovieMotionHumanVerdicts.IActingRhythmOptions = {},
  ) => AutoMovieMotionHumanVerdicts.readActingRhythm(performance, { rate: 4, ...options });
  const hops = report(view((t) => Math.floor(t) / 2 + Math.min(0.5, t % 1)));
  assert.equal(hops.success, true);
  assert.deepEqual(hops.warnings?.map(({ kind, path, span }) => [kind, path, span]),
    [["stop-start", subject, [0, 2.5]]]);
  const finalStop = report(view((t) => Math.min(1, Math.floor(t) / 2 + Math.min(0.5, t % 1))));
  assert.equal(finalStop.warnings, undefined);
  const crouch = report(view((t) => 0.04 * (t % 1), false, [], () => 0, end, "athleticStance",
    (t) => 0.14 * Math.min(0.5, t % 1)));
  assert.equal(crouch.warnings, undefined);
  const release = (t: number): number => 35 * Math.max(0, t - 2);
  const frozen = report(view(() => 0, true, [], release));
  assert.deepEqual(frozen.warnings?.map(({ kind, path, span, value }) => [kind, path, span, value]),
    [["frozen-hold", subject, [0, 2], 2]]);
  assert.equal(report(view((t) => Math.max(0, t - 2), true, [grip])).warnings, undefined);
  assert.equal(report(view(() => 0, true, [grip], () => 0, 0.5)).warnings, undefined);
  assert.equal(report(view(() => 0, (t) => Math.floor(t / 0.75) % 2 === 0 ? "left" : "right")).warnings, undefined);
  assert.equal(report(view((t) => Math.max(0, t - 2), true, [
    { ...grip, part: "leftHand" }, { ...grip, kind: "strike" },
  ])).warnings?.[0]?.kind, "frozen-hold");
  assert.equal(report(view(() => 0, true, [], release), {
    holds: [{ subject, start: 0, end: 2 }],
  }).warnings, undefined);
  const heldBetweenFrames = report(view(() => 0, true), {
    holds: [{ subject, start: 0.27, end: 1.37 }],
  });
  assert.deepEqual(heldBetweenFrames.warnings?.map(({ kind, span }) => [kind, span]),
    [["frozen-hold", [1.37, 3]]]);
  const facing = report(view(() => 0, false, [], (t) => t < 1.5 ? 180 : 0), {
    focus: [{ subject, start: 0.25, end: 2, point: () => ({ x: 0, y: 1.5, z: 10 }) }],
  });
  assert.deepEqual(facing.warnings?.map(({ kind, path, span, location }) => [kind, path, span, location?.filmTime]),
    [["facing-drift", subject, [0.25, 1.25], 1.25]]);
  assert.ok(Number(facing.warnings?.[0]?.value) > 170);
  assert.deepEqual(
    report(view((t) => t, true)).warnings?.map(({ kind, span }) => [kind, span]),
    [["frozen-hold", [0, 3]]],
  );
  const target = (sample: number): IAutoMovieVector3 => {
    assert.ok(sample >= 0.27 && sample < 1.37);
    return { x: 0, y: 1.5, z: 10 };
  };
  const offGrid = report(view(() => 0, false, [], (t) => t < 1.38 ? 180 : 0), {
    focus: [{ subject, start: 0.27, end: 1.37, point: target }],
  });
  assert.deepEqual(offGrid.warnings?.map(({ kind, span }) => [kind, span]),
    [["facing-drift", [0.27, 1.37]]]);
  assert.equal(report(view((t) => t)).warnings, undefined);
});

describe("audit inclined ground support", () => {
  const SUBJECT: string = "actor";

  const ZERO: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };

  const RIGHT_FOOT: number = AutoMovieEngineBoneIndex.rightFoot;

  const pitch: ReturnType<typeof AutoMovieEngineQuaternion.prepareAxisAngle> =
    AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 });

  /**
   * A fixed ground plane carries its heel pivot, shape clearance and footprint.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Separates a rotating held heel, tangent drift, normal offset, and the projected bearing outline.
   * @evidence contracts/development/testing.md#behavioral-verification Reads a fixed ground contact through public performance display and reports support limits through public verdicts.
   * @evidence contracts/development/testing.md#independent-expectations A rigid plane transform preserves the held heel, tangent translation, and differences of normal collider depth. Rotating the plane with the sole keeps the uphill toe in the bearing outline.
   */
  test("A fixed ground plane carries its heel pivot, shape clearance and footprint", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context = motionActionContext(body, { hold: 1 });
    const stood: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanEveryday.stand(context));
    const standing: IAutoMovieResolvedBones = auditStanceMotion(body).bones(SUBJECT)(
      0,
    );
    const heel: IAutoMovieVector3 = socket(standing, "heelRight");
    const frame: IAutoMovieRigidTransform = {
      position: { x: 1, y: 0.7, z: 2 },
      rotation: pitch(-10),
    };
    const support: IAutoMovieMotionHumanContactWindowGround = {
      kind: "ground",
      frame,
    };
    const place: (point: IAutoMovieVector3) => IAutoMovieVector3 =
      AutoMovieEngineRigidTransform.preparePoint(frame);
    const plant: IAutoMovieMotionHumanContactWindow = {
      part: "rightFoot",
      kind: "plant",
      socket: "heel",
      support,
      start: 0,
      end: 1,
    };
    const pivot: IAutoMovieMotionHumanContactWindow = { ...plant, kind: "pivot" };
    const still: IAutoMovieResolvedBones = posed(0, 0, 0);
    const rocking = (t: number): IAutoMovieResolvedBones => posed(0, 0, -12 * t);
    assert.ok(vclose(socket(rocking(1), "heelRight"), socket(still, "heelRight"), 1e-9) &&
        !vclose(rocking(1)[RIGHT_FOOT]!.worldPosition, still[RIGHT_FOOT]!.worldPosition, 1e-3), "the ankle actually turns about the same displayed heel");
    assert.deepStrictEqual(verdict(pivot, rocking, "lift"), 0, "a retained inclined heel does not lift off");
    assert.ok(nclose(
        verdict(pivot, (t) => posed(0, 0.04, -12 * t), "lift"),
        0.04,
        1e-8,
      ), "lifting a rotating heel is measured along the plane normal");
    assert.ok(nclose(
        verdict(plant, (t) => posed(0.2 * t, 0, 0), "slip"),
        0.2,
        1e-8,
      ), "a slide along the incline measures its full tangent distance");
    const shallow: number = verdict(plant, () => posed(0, -0.08, 0), "floor");
    const deep: number = verdict(plant, () => posed(0, -0.12, 0), "floor");
    assert.ok(shallow > 0 && nclose(deep - shallow, 0.04, 1e-8), "collider penetration changes by the displacement along the normal");

    // Put the mass line under the forefoot of a held sole. On a 10-degree
    // plane the forefoot is too high in world Y to be a horizontal bearing.
    const ball: IAutoMovieVector3 = socket(still, "ballRight");
    const mass: IAutoMovieMotionHumanBody = {
      ...body,
      massModel: {
        mass: 1,
        segments: [
          {
            bone: "hips",
            mass: 1,
            point: ZERO,
            inertia: { x: 1, y: 1, z: 1 },
            axes: { x: 0, y: 0, z: 0, w: 1 },
          },
        ],
      },
    };
    const underForefoot: IAutoMovieResolvedBones = still.map((bone) =>
      bone?.bone === "hips"
        ? {
            ...bone,
            worldPosition: { ...bone.worldPosition, x: ball.x, z: ball.z },
          }
        : bone,
    );
    const loaded: IAutoMovieMotionHumanContactWindow = { ...plant, load: 1 };
    assert.deepStrictEqual(verdict(loaded, () => underForefoot, "statics", mass), 0, "the matching plane includes the uphill forefoot in its outline");
    assert.ok(verdict({ ...loaded, support: { kind: "ground" } }, () => underForefoot, "statics", mass) > 0, "the horizontal outline excludes the elevated forefoot");

    const materialPoint: IAutoMovieVector3 = { x: 0.1, y: 0, z: 0.25 };
    const performance = new AutoMovieMotionHumanPerformance({
      seed: "inclined ground",
      performers: [{
        subject: SUBJECT,
        body,
        at: ZERO,
        yaw: 0,
        proficiency: { type: "level", level: "trained" },
      }],
      props: [],
      composition: AutoMovieMotionHumanChain.subject(SUBJECT).play({
        name: "stand",
        params: { hold: 1 },
        template: (given): IAutoMovieMotionHumanPrepared => ({
          ...requireMotionValue(AutoMovieMotionHumanEveryday.stand(given)),
          contacts: [{
            ...plant,
            material: {
              bone: "rightFoot",
              point: materialPoint,
              normal: { x: 0, y: 1, z: 0 },
              clearance: 0,
            },
          }],
        }),
      }).node,
    });
    const displayed = performance.frame({
      people: [{ subject: SUBJECT, contacts: true }],
    });
    if (!displayed.success) throw new Error(displayed.errors[0]?.reason);
    assert.ok(displayed.value !== null);
    for (const time of [0.75, 0.25]) {
      const contact = displayed.value(time).people[0]!.contacts!.active[0]!;
      const geometry = contact.support.geometry;
      assert.ok(geometry.type === "normal" &&
          vclose(geometry.point, {
            x: 1 + materialPoint.x,
            y: 0.7 + materialPoint.z * Math.sin(Math.PI / 18),
            z: 2 + materialPoint.z * Math.cos(Math.PI / 18),
          }, 1e-9) &&
          vclose(geometry.normal, { x: 0, y: Math.cos(Math.PI / 18), z: -Math.sin(Math.PI / 18) }, 1e-9) &&
          vclose(contact.supportFrame!.position, frame.position, 1e-9), "the stationary support displays its transformed local anchor and normal");
    }

    function posed(along: number, above: number, rocker: number): IAutoMovieResolvedBones {
      const turn = pitch(rocker);
      return standing.map((bone) => {
        if (bone === undefined) return undefined;
        const rocks: boolean = bone.bone === "rightFoot" || bone.bone === "rightToes";
        const position: IAutoMovieVector3 = rocks
          ? AutoMovieEngineVector3.add(
              heel,
              AutoMovieEngineQuaternion.rotateVector(
                turn,
                AutoMovieEngineVector3.subtract(bone.worldPosition, heel),
              ),
            )
          : bone.worldPosition;
        return {
          ...bone,
          worldPosition: place({
            x: position.x,
            y: position.y - heel.y + above,
            z: position.z + along,
          }),
          worldRotation: AutoMovieEngineQuaternion.multiply(
            frame.rotation,
            rocks
              ? AutoMovieEngineQuaternion.multiply(turn, bone.worldRotation)
              : bone.worldRotation,
          ),
        };
      });
    }

    function socket(bones: IAutoMovieResolvedBones, name: "heelRight" | "ballRight"): IAutoMovieVector3 {
      const surface = body.surfaces.sockets[name];
      return AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(surface)(
        bones[AutoMovieEngineBoneIndex[surface.bone]]!,
      );
    }

    function verdict(
      contact: IAutoMovieMotionHumanContactWindow,
      bones: (t: number) => IAutoMovieResolvedBones,
      name: string,
      auditBody: IAutoMovieMotionHumanBody = body,
    ): number {
      const plan: IAutoMovieMotionHumanPrepared = {
        ...stood,
        contacts: [contact],
      };
      const input: IAutoMovieMotionHumanVerdicts.IPerformance = {
        end: 1,
        performers: [{ subject: SUBJECT, body: auditBody }],
        pose: () => () => context.entry.pose,
        bones: () => bones,
        prop: () => {
          throw new Error("No props");
        },
        flights: () => [],
        segments: () => [
          {
            id: "stand",
            index: 0,
            name: "stand",
            offset: 0,
            entryTime: 0,
            end: 1,
            params: {},
            motion: plan,
          },
        ],
      };
      return AutoMovieMotionHumanVerdicts.read(input, 4).findings.find(({ check }) => check === name)?.value ?? 0;
    }
  });
});
