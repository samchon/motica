import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanProp,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBody } from "../../body/AutoMovieMotionHumanBody";
import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { AutoMovieMotionHumanEveryday } from "../../everyday/AutoMovieMotionHumanEveryday";
import { AutoMovieMotionHumanExchange } from "../../handling/AutoMovieMotionHumanExchange";
import { AutoMovieMotionHumanHandling } from "../../handling/AutoMovieMotionHumanHandling";
import { handshakeStance } from "../../internal/partner-exchange/handshakeStance";
import { readHandshakeGap } from "../../internal/partner-exchange/readHandshakeGap";
import { requireCapturePerformance } from "./internal/requireCapturePerformance";
import type { IMotionCaptureCase } from "../internal/IMotionCaptureCase";
import { MotionBodies } from "../internal/MotionBodies";
import type { humanPolygonMan } from "../internal/humanPolygonMan";
import { FamilyCaseKit } from "./FamilyCaseKit";
import { HandOverlap } from "./HandOverlap";
import { everydayVerdicts } from "./internal/everydayVerdicts";

/*
 * Capture cases of the handover law on the polygon man: the small woman hands a
 * bottle to the tall man, and an average man to another, standing at
 * `handshake.gap`. Read through `handlingCases`, whose documentation lists the
 * key frames, overlays and verdicts of `handling-handover-*`.
 * Returns: The cases.
 */
export function handoverCases(): IMotionCaptureCase[] {
  const out: IMotionCaptureCase[] = [];
  for (const [first, second] of [
    ["f-small", "m-tall"],
    ["m-average", "m-average"],
  ] as const) {
    const one: humanPolygonMan.IPolygonMan = MotionBodies.population(first);
    const two: humanPolygonMan.IPolygonMan = MotionBodies.population(second);
    const a: IAutoMovieMotionHumanBody = AutoMovieMotionHumanBody.create(
      one.body.skeleton,
      one.body.profile,
    );
    const b: IAutoMovieMotionHumanBody = AutoMovieMotionHumanBody.create(
      two.body.skeleton,
      two.body.profile,
    );
    const shoulder: IAutoMovieVector3 =
      a.rest[AutoMovieEngineBoneIndex.rightUpperArm]!;
    const bottle: IAutoMovieMotionHumanProp = {
      subject: "bottle",
      frame: {
        position: { x: shoulder.x, y: a.measure.hipHeight, z: 0.3 },
        rotation: AutoMovieEngineQuaternion.identity(),
      },
      points: {},
      shapes: [
        {
          id: "glass",
          material: "glass",
          transform: {
            position: { x: 0, y: 0.095, z: 0 },
            rotation: AutoMovieEngineQuaternion.identity(),
          },
          kind: "capsule",
          radius: 0.035,
          halfLength: 0.06,
        },
      ],
      affordances: [grip("low", 0.06, -1), grip("high", 0.15, 1)],
    };
    const D: number =
      readHandshakeGap(a, b) +
      handshakeStance(a, "right").sternum +
      handshakeStance(b, "right").sternum;
    const name = `handling-handover-${first}-${second}`;
    const performance = FamilyCaseKit.attempt(
      out,
      name,
      (): IAutoMovieMotionHumanPerformance.IView => requireCapturePerformance({
        seed: `handling-handover-${first}-${second}`,
        performers: [
          {
            subject: "a",
            body: a,
            at: { x: 0, y: 0, z: 0 },
            yaw: 0,
            proficiency: { type: "level", level: "trained" },
          },
          {
            subject: "b",
            body: b,
            at: { x: 0, y: 0, z: D },
            yaw: 180,
            proficiency: { type: "level", level: "trained" },
          },
        ],
        props: [bottle],
        // The receiver is placed first: its meeting places the giver whole,
        // so the offered bottle is where the receiving grip closes on it.
        composition: AutoMovieMotionHumanChain.together([
          {
            chain: AutoMovieMotionHumanChain.subject("b").play({
              name: "stand",
              template: AutoMovieMotionHumanEveryday.stand,
              params: { hold: 0.3 },
            }),
            playing: {
              name: "receive",
              params: {
                prop: "bottle",
                partner: "a",
                handle: "high",
                hand: "right",
                giverHand: "right",
              },
              template: AutoMovieMotionHumanExchange.receive,
            },
          },
          {
            chain: AutoMovieMotionHumanChain.subject("a")
              .play({ name: "stand", template: AutoMovieMotionHumanEveryday.stand, params: { hold: 0.3 } })
              .play({ name: "pickUp", template: AutoMovieMotionHumanHandling.pickUp, params: { prop: "bottle", handle: "low", hand: "right" } }),
            playing: {
              name: "handOver",
              params: {
                prop: "bottle",
                handle: "high",
                hand: "right",
                receiverHand: "right",
                to: "b",
              },
              template: AutoMovieMotionHumanExchange.handOver,
            },
          },
        ] as const).node,
      }),
    );
    if (performance === null) continue;
    const giving = performance
      .segments("a")
      .find((s) => s.name === "handOver")!;
    const taking = performance.segments("b").find((s) => s.name === "receive")!;
    function event(s: typeof giving, n: string): number {
      return (
        s.offset +
        s.motion.events.find((e) => e.name === n)!.time
      );
    }
    const closed: number = event(taking, "gripClosed");
    const release: number = event(giving, "release");
    // Each person's readers and the bottle's, held where they are first known.
    const bonesA: ReturnType<typeof performance.bones> =
      performance.bones("a");
    const bonesB: ReturnType<typeof performance.bones> =
      performance.bones("b");
    const poseA: ReturnType<typeof performance.pose> = performance.pose("a");
    const poseB: ReturnType<typeof performance.pose> = performance.pose("b");
    const bottleAt: ReturnType<typeof performance.prop> =
      performance.prop("bottle");
    function centre(t: number): IAutoMovieVector3 {
      const f = bottleAt(t);
      return AutoMovieEngineVector3.add(
        f.position,
        AutoMovieEngineQuaternion.rotateVector(f.rotation, {
          x: 0,
          y: 0.095,
          z: 0,
        }),
      );
    }
    function prepareSternum(
      body: IAutoMovieMotionHumanBody,
    ): (bones: IAutoMovieResolvedBones) => IAutoMovieVector3 {
      const frame = body.surfaces.regions.sternum;
      const place: ReturnType<
        typeof AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace
      > =
        AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace(
          frame,
        );
      const index: number = AutoMovieEngineBoneIndex[frame.bone];
      return (bones) => place(bones[index]!).point;
    }
    const middle: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
      AutoMovieEngineVector3.add(
        prepareSternum(a)(bonesA(closed)),
        prepareSternum(b)(bonesB(closed)),
      ),
      0.5,
    );
    // Midway between the partners, across the floor: the meeting's height is
    // the handover kind's own waist band, not the chests'.
    const exchange: number = Math.hypot(
      centre(closed).x - middle.x,
      centre(closed).z - middle.z,
    );
    // A jump keeps its size when the interval halves, while motion halves
    // with it: over each 1/240 s, twice the later half's step less the whole
    // step is the part of it that does not shrink.
    let jump: number = 0;
    let jumpAt: number = 0;
    const h: number = 1 / 240;
    for (let t: number = h; t <= performance.end; t += h / 2) {
      const now: IAutoMovieVector3 = bottleAt(t).position;
      const whole: number = AutoMovieEngineVector3.distance(
        now,
        bottleAt(t - h).position,
      );
      const half: number = AutoMovieEngineVector3.distance(
        now,
        bottleAt(t - h / 2).position,
      );
      if (2 * half - whole > jump) {
        jump = 2 * half - whole;
        jumpAt = t;
      }
    }
    function offset(t: number): IAutoMovieVector3 {
      const hand: IAutoMovieResolvedBone =
        bonesB(t)[AutoMovieEngineBoneIndex.rightHand]!;
      return AutoMovieEngineQuaternion.rotateVector(
        AutoMovieEngineQuaternion.inverse(hand.worldRotation),
        AutoMovieEngineVector3.subtract(
          bottleAt(t).position,
          hand.worldPosition,
        ),
      );
    }
    let held: number = 0;
    for (let t: number = release; t <= performance.end; t += 1 / 24)
      held = Math.max(
        held,
        AutoMovieEngineVector3.distance(offset(t), offset(release)),
      );
    // The giver's emptied arm hangs by its end: the wrist below the hip
    // joint and under the shoulder across the floor.
    const ended: IAutoMovieResolvedBones = bonesA(giving.end);
    const wrist: IAutoMovieVector3 =
      ended[AutoMovieEngineBoneIndex.rightHand]!.worldPosition;
    const endedShoulder: IAutoMovieVector3 =
      ended[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
    const hangs: boolean =
      wrist.y < ended[AutoMovieEngineBoneIndex.hips]!.worldPosition.y &&
      Math.hypot(wrist.x - endedShoulder.x, wrist.z - endedShoulder.z) <= 0.12;
    let deepest: number = Infinity;
    const deepestBetween: ReturnType<typeof HandOverlap.prepareDeepest> =
      HandOverlap.prepareDeepest(a, b);
    for (let t: number = closed; t < release; t += 1 / 48)
      deepest = Math.min(deepest, deepestBetween(bonesA(t), bonesB(t)));
    let overshoot: number = 0;
    let slip: number = 0;
    const overshootOf: ReturnType<typeof everydayVerdicts.prepareOvershoot> =
      everydayVerdicts.prepareOvershoot();
    for (const [bonesOf, poseOf] of [
      [bonesA, poseA],
      [bonesB, poseB],
    ] as const) {
      for (const foot of ["leftFoot", "rightFoot"] as const) {
        const index: number = AutoMovieEngineBoneIndex[foot];
        const from: IAutoMovieVector3 = bonesOf(giving.entryTime)[index]!
          .worldPosition;
        for (
          let t: number = giving.entryTime;
          t <= performance.end;
          t += 1 / 24
        )
          slip = Math.max(
            slip,
            AutoMovieEngineVector3.distance(
              bonesOf(t)[index]!.worldPosition,
              from,
            ),
          );
      }
      for (let t: number = 0; t <= performance.end; t += 1 / 24)
        for (const j of poseOf(t).joints)
          overshoot = Math.max(overshoot, overshootOf(j));
    }
    const path: IAutoMovieVector3[] = [];
    for (let t: number = 0; t <= performance.end; t += 1 / 48)
      path.push(centre(t));
    out.push({
      name,
      times: [
        { time: giving.entryTime, label: "offer starts" },
        { time: event(giving, "offered"), label: "offered" },
        { time: closed, label: "gripClosed" },
        { time: (closed + release) / 2, label: "both hold" },
        { time: release, label: "release" },
        { time: (release + giving.end) / 2, label: "returning" },
        { time: giving.end, label: "giver back" },
        { time: taking.end, label: "taken" },
      ],
      performers: [
        {
          id: "a",
          body: one.body,
          pose: poseA,
        },
        {
          id: "b",
          body: two.body,
          pose: poseB,
          color: 0x7a8fa6,
        },
      ],
      solids: [FamilyCaseKit.solid(performance, bottle, 0x4a8a5a)],
      trails: [{ color: 0x4a8a5a, points: path }],
      targets: [{ at: middle, radius: 0.02, color: 0x40a040 }],
      verdicts: [
        {
          name: "the giver lets go only after the receiver's grip closes",
          passed: release >= closed,
          detail: `release ${release.toFixed(3)} s, gripClosed ${closed.toFixed(3)} s`,
        },
        {
          name: "the exchange within 0.15 m of the chests' midpoint across the floor",
          passed: exchange <= 0.15,
          detail: `${exchange.toFixed(3)} m`,
        },
        {
          name: "the bottle never jumps: no step over 5 mm that keeps its size over half of 1/240 s",
          passed: jump < 0.005,
          detail: `${(jump * 1000).toFixed(2)} mm at ${jumpAt.toFixed(3)} s`,
        },
        {
          name: "the receiver holds the bottle within 1 mm after the release",
          passed: held <= 0.001,
          detail: `${(held * 1000).toFixed(2)} mm`,
        },
        {
          name: "no hand or forearm capsule enters the other's by more than 10 mm",
          passed: deepest >= -0.01,
          detail: `${(deepest * 1000).toFixed(1)} mm`,
        },
        {
          name: "the giver's emptied arm hangs by its end (wrist below the hip joint, within 0.12 m of the shoulder across the floor)",
          passed: hangs,
          detail: `wrist ${((wrist.y - ended[AutoMovieEngineBoneIndex.hips]!.worldPosition.y) * 1000).toFixed(0)} mm above the hip joint, ${(Math.hypot(wrist.x - endedShoulder.x, wrist.z - endedShoulder.z) * 1000).toFixed(0)} mm from the shoulder`,
        },
        {
          name: "ankles move at most 5 mm",
          passed: slip <= 0.005,
          detail: `${(slip * 1000).toFixed(2)} mm`,
        },
        {
          name: "every joint inside the default range of motion",
          passed: overshoot <= 1e-6,
          detail: `${overshoot.toFixed(4)} deg`,
        },
      ],
    });
  }
  return out;
}

/*
 * The turn about the vertical a handle faces by, degrees to its quaternion.
 */
const FACING: (degrees: number) => IAutoMovieQuaternion =
  AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 });

/*
 * The handle's own lay: quarter turn about z over quarter turn about x, fixed.
 */
const LAID: IAutoMovieQuaternion = AutoMovieEngineQuaternion.normalize(
  AutoMovieEngineQuaternion.multiply(
    AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 })(90),
    AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(-90),
  ),
);

/*
 * A power-grip handle of the bottle at a height, facing one way along z.
 * Parameter id: The handle.
 * Parameter y: Its height on the bottle, metres.
 * Parameter toward: Positive faces back, otherwise forward.
 * Returns: The affordance.
 */
function grip(id: string, y: number, toward: number): IAutoMovieAffordance {
  return {
    id,
    kind: "handle",
    frame: AutoMovieEngineTransform.of(
      { x: 0, y, z: 0 },
      AutoMovieEngineQuaternion.normalize(
        AutoMovieEngineQuaternion.multiply(FACING(toward > 0 ? 180 : 0), LAID),
      ),
    ),
    extent: null,
    grip: "power",
    aperture: 0.07,
  };
}
