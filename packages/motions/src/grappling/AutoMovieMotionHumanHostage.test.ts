import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineBoneIndex, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanDisarm,
  IAutoMovieMotionHumanHostageHold,
  IAutoMovieMotionHumanPlacedAction,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanSegment,
  IAutoMovieRigidTransform,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanHostage,
  AutoMovieMotionHumanPerformance,
} from "../index";

import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { preparedMotion } from "../internal/test/motions/preparedMotion";
import { testAffordance } from "../internal/test/motions/testAffordance";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";

const IDENTITY: IAutoMovieRigidTransform = {
  position: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
};

function makeKnife(holder?: string): IAutoMovieMotionHumanProp {
  return {
    subject: "knife",
    frame: IDENTITY,
    shapes: [
      {
        id: "handle",
        material: "metal",
        kind: "capsule",
        transform: IDENTITY,
        radius: 0.015,
        halfLength: 0.05,
      },
    ],
    points: {
      grip: { point: { x: 0, y: 0, z: 0 }, normal: { x: 0, y: 1, z: 0 } },
      bladeHandle: { point: { x: 0, y: 0, z: 0.04 }, normal: { x: 0, y: 1, z: 0 } },
      point: { point: { x: 0, y: 0, z: 0.16 }, normal: { x: 0, y: 0, z: 1 } },
    },
    affordances: [
      testAffordance("grip", "handle", { x: 0, y: 0, z: 0 }),
      testAffordance("bladeHandle", "handle", { x: 0, y: 0, z: 0.04 }),
      testAffordance("point", "surface", { x: 0, y: 0, z: 0.16 }),
    ],
    ...(holder === undefined
      ? {}
      : { held: { subject: holder, side: "right", site: "grip" } }),
  };
}

describe("AutoMovieMotionHumanHostage", () => {
  test("synchronizes hostage hold and held clocks while backpedaling both performers together", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const holderChain = AutoMovieMotionHumanChain.subject("holder").play({
      name: "hold",
      anchor: "hold1",
      template: AutoMovieMotionHumanHostage.hold,
      params: {
        partner: "victim",
        arm: "chest",
        weapon: {
          prop: "knife",
          point: "point",
          hand: "right",
          region: "templeRight",
        },
        back: 0.6,
        duration: 2.0,
      },
    });
    const victimChain = AutoMovieMotionHumanChain.subject("victim").play({
      name: "held",
      template: AutoMovieMotionHumanHostage.held,
      params: { partner: "holder", of: "hold1" },
    });

    const performance = new AutoMovieMotionHumanPerformance({
      seed: "hostage-hold-pair",
      performers: [
        {
          subject: "holder",
          body,
          at: { x: 0, y: 0, z: 0 },
          yaw: 0,
          proficiency: { type: "level", level: "trained" },
        },
        {
          subject: "victim",
          body,
          at: { x: 0, y: 0, z: 0.32 },
          yaw: 0,
          proficiency: { type: "level", level: "trained" },
        },
      ],
      props: [makeKnife("holder")],
      composition: holderChain.with(victimChain).node,
    });

    const holderSeg: IAutoMovieMotionHumanSegment = performance.segments("holder")[0]!;
    const victimSeg: IAutoMovieMotionHumanSegment = performance.segments("victim")[0]!;
    assert.equal(holderSeg.motion.decisive, "held");
    assert.equal(victimSeg.motion.decisive, "held");

    const tHeld: number = requireMotionValue(performance.time({ of: "hold1", event: "held" }));
    const tLoosed: number = requireMotionValue(performance.time({ of: "hold1", event: "loosed" }));
    const victimHeld = victimSeg.offset + victimSeg.motion.events.find((e) => e.name === "held")!.time;
    const victimLoosed = victimSeg.offset + victimSeg.motion.events.find((e) => e.name === "loosed")!.time;

    assert.ok(nclose(tHeld, victimHeld, 1e-9));
    assert.ok(nclose(tLoosed, victimLoosed, 1e-9));
    assert.ok(nclose(tLoosed - tHeld, 2.0, 1e-9));
    assert.ok(nclose(holderSeg.end - tLoosed, 0.5, 1e-9));

    const holderPosture = performance.posture("holder");
    const victimPosture = performance.posture("victim");
    const holderDeltaZ = holderPosture(tLoosed).root.z - holderPosture(tHeld).root.z;
    const victimDeltaZ = victimPosture(tLoosed).root.z - victimPosture(tHeld).root.z;
    assert.ok(nclose(holderDeltaZ, -0.6, 0.06), `holderDeltaZ=${holderDeltaZ}`);
    assert.ok(nclose(victimDeltaZ, -0.6, 0.06), `victimDeltaZ=${victimDeltaZ}`);
  });

  test("transfers weapon custody from attacker to defender at 'taken' and twists the yielding forearm by -70 deg", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const defenderChain = AutoMovieMotionHumanChain.subject("defender").play({
      name: "disarm",
      anchor: "disarm1",
      template: AutoMovieMotionHumanHostage.disarm,
      params: {
        partner: "attacker",
        prop: "knife",
        kind: "knife",
        armed: "right",
        hand: "right",
        lever: 0.5,
      },
    });
    const attackerChain = AutoMovieMotionHumanChain.subject("attacker").play({
      name: "yieldWeapon",
      template: AutoMovieMotionHumanHostage.yieldWeapon,
      params: {
        partner: "defender",
        of: "disarm1",
        prop: "knife",
        armed: "right",
      },
    });

    const performance = new AutoMovieMotionHumanPerformance({
      seed: "hostage-disarm-pair",
      performers: [
        {
          subject: "defender",
          body,
          at: { x: 0, y: 0, z: 0 },
          yaw: 0,
          proficiency: { type: "level", level: "trained" },
        },
        {
          subject: "attacker",
          body,
          at: { x: -0.25, y: 0, z: 0.52 },
          yaw: 180,
          proficiency: { type: "level", level: "trained" },
        },
      ],
      props: [makeKnife("attacker")],
      composition: defenderChain.with(attackerChain).node,
    });

    const disarmSeg: IAutoMovieMotionHumanSegment = performance.segments("defender")[0]!;
    const yieldSeg: IAutoMovieMotionHumanSegment = performance.segments("attacker")[0]!;
    assert.equal(disarmSeg.motion.decisive, "taken");
    assert.equal(yieldSeg.motion.decisive, "released");

    const tGripped: number = requireMotionValue(performance.time({ of: "disarm1", event: "gripped" }));
    const tTaken: number = requireMotionValue(performance.time({ of: "disarm1", event: "taken" }));
    const yieldGripped = yieldSeg.offset + yieldSeg.motion.events.find((e) => e.name === "gripped")!.time;
    const yieldReleased = yieldSeg.offset + yieldSeg.motion.events.find((e) => e.name === "released")!.time;

    assert.ok(tGripped > 0);
    assert.ok(nclose(tGripped, yieldGripped, 1e-9));
    assert.ok(nclose(tTaken, yieldReleased, 1e-9));
    assert.ok(nclose(tTaken - tGripped, 0.5, 1e-9));
    assert.ok(nclose(disarmSeg.end - tTaken, 0.4, 1e-9));
    assert.ok(nclose(yieldSeg.end - tTaken, 0.4, 1e-9));

    // Before the disarm closes, the knife rides the attacker's right hand; at end it rides the defender's right hand.
    const knifeAt = performance.prop("knife");
    const attackerBones = performance.bones("attacker");
    const defenderBones = performance.bones("defender");
    const startDistAttacker = AutoMovieEngineVector3.distance(
      knifeAt(0).position,
      attackerBones(0)[AutoMovieEngineBoneIndex.rightHand]!.worldPosition,
    );
    const endDistDefender = AutoMovieEngineVector3.distance(
      knifeAt(performance.end - 1e-6).position,
      defenderBones(performance.end - 1e-6)[AutoMovieEngineBoneIndex.rightHand]!.worldPosition,
    );
    assert.ok(startDistAttacker < 0.15, `startDistAttacker=${startDistAttacker}`);
    assert.ok(endDistDefender < 0.15, `endDistDefender=${endDistDefender}`);

    const attackerPosture = performance.posture("attacker");
    const twistBefore = attackerPosture(tGripped).joints.rightLowerArm?.[2] ?? 0;
    const twistPeak = attackerPosture((tGripped + yieldSeg.end) / 2).joints.rightLowerArm?.[2] ?? 0;
    assert.ok(nclose(twistPeak - twistBefore, -70, 1e-3), `twistDelta=${twistPeak - twistBefore}`);
  });

  test("refuses negative lever durations, unarmed partners, non-anchor references, and unreachable or mistimed holds", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const farContext = motionActionContext(body, {}, { at: { x: 0, y: 0, z: 4 } });
    const farPartner: IAutoMovieMotionHumanActionPlan = {
      end: 3,
      events: [],
      contacts: [],
      posture: () => farContext.entry.posture,
    };

    {
      const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(AutoMovieMotionHumanHostage.disarm(
          motionActionContext<IAutoMovieMotionHumanDisarm.IParams>(
            body,
            { partner: "bob", prop: "knife", kind: "knife", lever: -0.2 },
            { partners: [{ subject: "bob", body, plan: farPartner }], props: [makeKnife()] },
          ),
        ));
      assert.deepEqual([finding.kind, finding.axis], ["parameter", "phases[1].length"]);
    }

    {
      const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(AutoMovieMotionHumanHostage.disarm(
          motionActionContext<IAutoMovieMotionHumanDisarm.IParams>(
            body,
            { partner: "bob", prop: "knife", kind: "knife", lever: 0.4 },
            {
              partners: [
                {
                  subject: "bob",
                  body,
                  plan: {
                    end: 2,
                    events: [],
                    contacts: [],
                    posture: () =>
                      motionActionContext(body, {}, { at: { x: -0.25, y: 0, z: 0.52 }, yaw: 180 }).entry.posture,
                  },
                },
              ],
              props: [makeKnife()],
            },
          ),
        ));
      assert.deepEqual([finding.kind, finding.axis], ["participant", "from"]);
    }

    const emptyPlaced = {
      subject: "holder",
      offset: 0,
      entryTime: 0,
      end: 3,
      motion: { ...preparedMotion.of([]), events: [] },
    } as unknown as IAutoMovieMotionHumanPlacedAction;

    {
      const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(AutoMovieMotionHumanHostage.yieldWeapon(
          motionActionContext<IAutoMovieMotionHumanDisarm.IYield>(
            body,
            { partner: "holder", of: "act1", prop: "knife" },
            { actions: { act1: emptyPlaced } },
          ),
        ));
      assert.equal(finding.kind, "participant");
    }

    {
      const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(AutoMovieMotionHumanHostage.hold(
          motionActionContext<IAutoMovieMotionHumanHostageHold.IParams>(
            body,
            { partner: "victim", arm: "chest", duration: 1.5 },
            { partners: [{ subject: "victim", body, plan: farPartner }] },
          ),
        ));
      assert.equal(finding.domain, "motion");
    }

    const validHold = {
      subject: "holder",
      offset: 0,
      entryTime: 0,
      end: 3,
      motion: {
        ...preparedMotion.of([]),
        events: [
          { name: "held", time: 0.5 },
          { name: "loosed", time: 2.0 },
        ],
      },
    } as unknown as IAutoMovieMotionHumanPlacedAction;

    {
      const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(AutoMovieMotionHumanHostage.held(
          motionActionContext<IAutoMovieMotionHumanHostageHold.IHeld>(
            body,
            { partner: "holder", of: "hold1" },
            { offset: 1.0, actions: { hold1: validHold } },
          ),
        ));
      assert.deepEqual([finding.kind, finding.axis], ["parameter", "phases[0].length"]);
    }
  });
});
