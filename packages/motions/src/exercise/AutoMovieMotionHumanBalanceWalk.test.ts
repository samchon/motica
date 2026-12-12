import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanProp,
  IAutoMoviePose,
  IAutoMovieResolvedBone,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanBalanceWalk,
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanPerformance,
} from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";

describe("exercise balance walk plan", () => {
  async function checkFootwork(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    for (const [support, dip] of [
      ["beam", 0],
      ["line", 0.01],
    ] as const) {
      const on: IAutoMovieMotionHumanProp = fixture(support);
      const entry = motionActionContext(body, {}, { at: on.frame.position });
      const params: AutoMovieMotionHumanBalanceWalk.IFootwork = steps(
        body,
        entry.entry.pose,
        on,
        dip,
      );
      const context = motionActionContext(body, params, {
        at: on.frame.position,
        props: [on],
      });
      const plan: IAutoMovieMotionHumanPrepared =
        requireMotionValue(AutoMovieMotionHumanBalanceWalk.lineWalk(context));
      assert.deepStrictEqual(plan.decisive, "footfall1", `${support} decisive event`);
      assert.ok(nclose(plan.end, 2) &&
          nclose(plan.events.find(({ name }) => name === "footfall1")!.time, 0.75) &&
          nclose(plan.events.find(({ name }) => name === "footfall2")!.time, 1.5), `${support} phase clock`);
      assert.deepStrictEqual(plan.contacts.map(({ part, kind, support: owner }) => ({
          part,
          kind,
          owner,
        })), (["leftFoot", "leftFoot", "rightFoot", "rightFoot"] as const).map(
          (part) => ({
            part,
            kind: "plant" as const,
            owner: { kind: "prop" as const, subject: support },
          }),
        ), `${support} support ownership and transfer order`);
      assert.ok(plan.contacts.length === 4 &&
          [[0, 0.25], [0.75, 2], [0, 0.75], [1.5, 2]].every(([start, end], i) =>
            nclose(plan.contacts[i]!.start * plan.end, start!) &&
            nclose(plan.contacts[i]!.end * plan.end, end!),
          ), `${support} planted windows`);
      assert.deepStrictEqual(refusal(
          AutoMovieMotionHumanBalanceWalk.lineWalk({
            ...context,
            params: { ...params, steps: [params.steps[1]!, params.steps[0]] },
          }),
        ), ["parameter", "steps[1].time"], `${support} reversed landing`);
      const take: AutoMovieMotionHumanPerformance = new AutoMovieMotionHumanPerformance({
        seed: "balance-walk",
        performers: [
          {
            subject: "walker",
            body,
            at: on.frame.position,
            yaw: 0,
            proficiency: { type: "level", level: "trained" },
          },
        ],
        props: [on],
        composition: AutoMovieMotionHumanChain.subject("walker").play({
          name: "balanceWalk",
          anchor: "crossing",
          template: AutoMovieMotionHumanBalanceWalk.lineWalk,
          params,
        }).node,
      });
      const pose: (t: number) => IAutoMoviePose = take.pose("walker");
      for (const [i, time] of [
        [1, 1.5],
        [0, 0.75],
      ] as const) {
        const step: AutoMovieMotionHumanBalanceWalk.IFootfall = params.steps[i]!;
        const mark: IAutoMovieVector3 = AutoMovieEngineVector3.add(
          on.frame.position,
          step.target.position,
        );
        assert.ok(nclose(requireMotionValue(take.time({ of: "crossing", event: `footfall${i + 1}` })), time) &&
            vclose(ball(body, pose(1.75), step.side), mark, AutoMovieEngineFilmTolerance.SITE) &&
            vclose(ball(body, pose(time), step.side), mark, AutoMovieEngineFilmTolerance.SITE), `${support} footprint ${i + 1} lands and holds`);
      }
    }
  }

  /**
   * Pin the keyed stance and the pole's bilateral entry custody.
   *
   * Scenarios:
   *
   * 1. A keyed pause retains both beam contacts and the named correction.
   * 2. A pause with both contacts ending before the action ends refuses.
   * 3. A pole in both entry hands stays held through the walk. A pole in only
   *    one hand refuses before the template returns a plan.
   */
  async function checkSupport(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const on: IAutoMovieMotionHumanProp = fixture("beam");
    const pole: IAutoMovieMotionHumanProp = { ...fixture("pole"), fixed: false };
    const entry = motionActionContext(body, {}, { at: on.frame.position });
    const keyed: AutoMovieMotionHumanBalanceWalk.IKeyed = {
      type: "keyed",
      on: on.subject,
      phases: PHASES,
      contacts: (["left", "right"] as const).map((side) => ({
        effector: { type: "foot", side, point: "ball" },
        target: landing(body, entry.entry.pose, on, side, 0, 0),
      })),
      keys: [
        {
          time: "firstLift",
          posture: { pitch: 0, roll: 0, yaw: 0, lift: 0, joints: {} },
          stop: true,
        },
      ],
    };
    const braced = motionActionContext(body, keyed, {
      at: on.frame.position,
      props: [on],
    });
    const plan: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanBalanceWalk.lineWalk(braced));
    assert.deepStrictEqual({ contacts: plan.contacts, ends: plan.ends }, {
        contacts: (["leftFoot", "rightFoot"] as const).map((part) => ({
          part,
          kind: "plant" as const,
          socket: "ball" as const,
          start: 0,
          end: 1,
          support: { kind: "prop" as const, subject: "beam" },
        })),
        ends: { kind: "standing" },
      }, "two retained contacts on the beam and a standing exit");
    assert.ok(nclose(plan.events.find(({ name }) => name === "firstLift")!.time, 0.25), "keyed support publishes the silent phase's correction at 0.25 s");
    assert.deepStrictEqual(refusal(
        AutoMovieMotionHumanBalanceWalk.lineWalk({
          ...braced,
          params: {
            ...keyed,
            contacts: keyed.contacts.map((contact) => ({
              ...contact,
              end: "firstLand",
            })),
          },
        }),
      ), ["parameter", "contacts"], "a gap in support refuses");

    const params: AutoMovieMotionHumanBalanceWalk.IFootwork = {
      ...steps(body, entry.entry.pose, on, 0),
      pole: pole.subject,
    };
    const options = { at: on.frame.position, props: [on, pole] };
    const held: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanBalanceWalk.lineWalk(
        motionActionContext(body, params, {
          ...options,
          holds: { left: pole.subject, right: pole.subject },
        }),
      ));
    assert.deepStrictEqual(held.contacts.filter(({ kind }) => kind === "grip"), (["leftHand", "rightHand"] as const).map((part) => ({
        part,
        kind: "grip" as const,
        start: 0,
        end: 1,
        support: { kind: "prop" as const, subject: "pole" },
      })), "both pole grips remain active throughout");
    assert.deepStrictEqual({
        hands: held.holds.map(({ prop, side, start }) => [prop, side, start]),
        cut: held.interrupts.balanceWalk,
      }, {
        hands: [
          ["pole", "left", 0],
          ["pole", "right", 0],
        ],
        cut: [
          {
            window: { start: 1, end: 1 },
            kind: "inertialize",
            entry: 0,
            keep: ["stanceFoot", "grip"],
          },
        ],
      }, "pole custody and stance are retained at the terminal cut");
    const unheld: ReturnType<typeof AutoMovieMotionHumanBalanceWalk.lineWalk> =
        AutoMovieMotionHumanBalanceWalk.lineWalk(
          motionActionContext(body, params, {
            ...options,
            holds: { left: pole.subject },
          }),
        );
    assert.deepStrictEqual(refusal(unheld), ["affordance", "prop"], "one hand cannot supply the bilateral pole grip");
    assert.ok(!unheld.success && unheld.value !== null);
    assert.deepStrictEqual(unheld.value.contacts, held.contacts.filter(({ kind }) => kind !== "grip"));
  }

  function steps(
    body: IAutoMovieMotionHumanBody,
    pose: IAutoMoviePose,
    prop: IAutoMovieMotionHumanProp,
    dip: number,
  ): AutoMovieMotionHumanBalanceWalk.IFootwork {
    return {
      type: "footwork",
      on: prop.subject,
      phases: PHASES,
      lift: 0.035,
      steps: [
        {
          side: "left",
          leave: "firstLift",
          time: "firstLand",
          target: landing(body, pose, prop, "left", 0.08, 0),
        },
        {
          side: "right",
          time: "secondLand",
          target: landing(body, pose, prop, "right", 0.08, dip),
        },
      ],
    };
  }

  function landing(
    body: IAutoMovieMotionHumanBody,
    pose: IAutoMoviePose,
    prop: IAutoMovieMotionHumanProp,
    side: AutoMovieHumanSide,
    forward: number,
    dip: number,
  ): IAutoMovieRigidTransform {
    const local: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      ball(body, pose, side),
      prop.frame.position,
    );
    return {
      position: { ...local, y: local.y - dip, z: local.z + forward },
      rotation: prop.frame.rotation,
    };
  }

  function ball(
    body: IAutoMovieMotionHumanBody,
    pose: IAutoMoviePose,
    side: AutoMovieHumanSide,
  ): IAutoMovieVector3 {
    const socket = body.surfaces.sockets[side === "left"
      ? "ballLeft"
      : "ballRight"];
    const bone: IAutoMovieResolvedBone =
      body.poseResolution.resolveMap(
        pose,
      )[AutoMovieEngineBoneIndex[socket.bone]]!;
    return AutoMovieEngineVector3.add(
      bone.worldPosition,
      AutoMovieEngineQuaternion.rotateVector(bone.worldRotation, socket.point),
    );
  }

  function fixture(subject: string): IAutoMovieMotionHumanProp {
    return {
      subject,
      frame: {
        position: { x: 0.6, y: 0.18, z: 0.4 },
        rotation: AutoMovieEngineQuaternion.identity(),
      },
      points: {},
      fixed: true,
    };
  }

  function refusal(result: ReturnType<typeof AutoMovieMotionHumanBalanceWalk.lineWalk>): readonly string[] {
    const error: IAutoMovieMotionError = readMotionFinding(result);
    return [error.kind, error.axis];
  }

  const PHASES: readonly IAutoMovieMotionHumanPhases.IPhase[] = [
    { name: "ready", length: 0.25, still: true, event: false },
    { name: "firstLift", length: 0.5, fixed: true, event: false },
    { name: "firstLand", length: 0.75, fixed: true },
    { name: "secondLand", length: 0.5, still: true },
  ];

  /**
   * Pin authored beam and staged line footfalls to their material frame.
   *
   * Scenarios:
   *
   * 1. A beam walk and a staged line walk open on both feet and land at 0.75
   *    and 1.5 seconds. The line row includes a lower second footprint.
   * 2. On the beam both landings remain planted during the terminal hold,
   *    including when sampled in reverse order.
   * 3. Reversing the two footfalls refuses on the out-of-order landing.
   */
  test("Pin authored beam and staged line footfalls to their material frame", async () => {
    await checkFootwork();
    await checkSupport();
  });
});
