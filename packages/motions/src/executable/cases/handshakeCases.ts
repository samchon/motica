import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBody } from "../../body/AutoMovieMotionHumanBody";
import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { AutoMovieMotionHumanEveryday } from "../../everyday/AutoMovieMotionHumanEveryday";
import { AutoMovieMotionHumanExchange } from "../../handling/AutoMovieMotionHumanExchange";
import { prepareFrame as humanHandPrepareFrame } from "../../internal/hand-placement/human-hand/prepareFrame";
import { HANDSHAKE_FREQUENCY } from "../../internal/partner-exchange/HANDSHAKE_FREQUENCY";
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
 * Capture cases of the handshake on the polygon man, for what the numeric tests
 * cannot show: whether the reach reads as reaching for a hand, whether the
 * fingers wrap the partner's hand, and whether the pump reads.
 *
 * `handling-handshake-<pair>`: two people of `MotionBodies.SWEEP`, standing at
 * `handshake.gap` (where their offering arms meet), shake hands. The pairs span
 * the sweep's stature, girth and arm-length extremes: the tall man with the
 * small woman, two average men, two small women, the large man with the small
 * woman, the long-armed man with the short-armed man, and the broad man with
 * the narrow man. Instants at the start, the reach's peak aperture band (60 and
 * 70 % of the reach), the clasp, the pump's top and bottom, the release and the
 * end. Both right wrists leave trails and the meeting point is marked.
 * Verdicts: the palms meet within 15 mm at the clasp and stay within 10 mm
 * through the pump, the chests stand in Hall's personal zone, no right-hand
 * phalanx, palm or forearm collider enters the other's by more than 10 mm
 * (`HandOverlap`), every joint stays in the default range, the ankles move at
 * most 5 mm, and neither shaking upper arm leaves the vertical by more than 45
 * degrees from the clasp to the release. That last bound is the upper limit of
 * the second upper-arm band of the Rapid Upper Limb Assessment (20 to 45
 * degrees, McAtamney and Corlett 1993, Applied Ergonomics 24(2):91), the band
 * of an arm offered forward with the elbow low; the law's own offering arm
 * stands 30 degrees forward (`handshakeOffer.SHOULDER`), and an elbow raised to
 * the side to turn the hand reads 57 to 70 degrees.
 * Returns: The cases.
 */
export function handshakeCases(): IMotionCaptureCase[] {
  return PAIRS.map(([first, second]): IMotionCaptureCase => {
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

    // The partners stand where their offering arms meet.
    const D: number =
      readHandshakeGap(a, b) +
      handshakeStance(a, "right").sternum +
      handshakeStance(b, "right").sternum;
    const name = `handling-handshake-${first}-${second}`;
    let performance: IAutoMovieMotionHumanPerformance.IView;
    try {
      performance = requireCapturePerformance({
        seed: `handling-handshake-${first}-${second}`,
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
        composition: AutoMovieMotionHumanChain.together(
          (["a", "b"] as const).map((subject) => ({
            chain: AutoMovieMotionHumanChain.subject(subject).play({
              name: "stand",
              template: AutoMovieMotionHumanEveryday.stand,
              params: { hold: 0.4 },
            }),
            playing: {
              name: "handshake" as const,
              params: { partner: subject === "a" ? "b" : "a" },
              template: AutoMovieMotionHumanExchange.handshake,
            },
          })),
        ).node,
      });
    } catch (error) {
      return FamilyCaseKit.refused(name, error);
    }
    const segment = performance
      .segments("a")
      .find((x) => x.name === "handshake")!;
    function at(event: string): number {
      return (
        segment.offset +
        segment.motion.events.find((e) => e.name === event)!.time
      );
    }
    const clasp: number = at("clasp");
    const release: number = at("release");
    const pump: number = 1 / HANDSHAKE_FREQUENCY;
    // Each partner's readers, held where the person is first known.
    const holdA: IHold = prepareHold(performance, "a", a);
    const holdB: IHold = prepareHold(performance, "b", b);
    const holds: readonly IHold[] = [holdA, holdB];
    const deepestBetween: ReturnType<typeof HandOverlap.prepareDeepest> =
      HandOverlap.prepareDeepest(a, b);
    const overshootOf: ReturnType<typeof everydayVerdicts.prepareOvershoot> =
      everydayVerdicts.prepareOvershoot();
    const samples: number[] = [];
    for (
      let t: number = segment.entryTime;
      t <= segment.end + 1e-9;
      t += 1 / 48
    )
      samples.push(t);
    let drift: number = 0;
    let deepest: number = Infinity;
    let overshoot: number = 0;
    let raised: number = 0;
    for (const t of samples) {
      if (t >= clasp && t < release) {
        for (const hold of holds) {
          const bones: IAutoMovieResolvedBones = hold.bones(t);
          const shoulder: IAutoMovieVector3 =
            bones[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
          const upper: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
            bones[AutoMovieEngineBoneIndex.rightLowerArm]!.worldPosition,
            shoulder,
          );
          raised = Math.max(
            raised,
            (Math.acos(
              Math.max(
                -1,
                Math.min(1, -upper.y / AutoMovieEngineVector3.length(upper)),
              ),
            ) *
              180) /
              Math.PI,
          );
        }
        const bonesA: IAutoMovieResolvedBones = holdA.bones(t);
        const bonesB: IAutoMovieResolvedBones = holdB.bones(t);
        drift = Math.max(
          drift,
          AutoMovieEngineVector3.distance(
            holdA.palm(bonesA).point,
            holdB.palm(bonesB).point,
          ),
        );
        deepest = Math.min(deepest, deepestBetween(bonesA, bonesB));
      }
      for (const hold of holds)
        for (const j of hold.pose(t).joints)
          overshoot = Math.max(overshoot, overshootOf(j));
    }
    const atClasp: readonly IAutoMovieResolvedBones[] = holds.map(
      (hold: IHold): IAutoMovieResolvedBones => hold.bones(clasp),
    );
    const meet: number = AutoMovieEngineVector3.distance(
      holdA.palm(atClasp[0]!).point,
      holdB.palm(atClasp[1]!).point,
    );
    const sternumA: IAutoMovieVector3 = holdA.sternum(atClasp[0]!);
    const sternumB: IAutoMovieVector3 = holdB.sternum(atClasp[1]!);
    const chest: number = Math.hypot(
      sternumA.x - sternumB.x,
      sternumA.z - sternumB.z,
    );
    let slip: number = 0;
    for (const hold of holds)
      for (const foot of ["leftFoot", "rightFoot"] as const) {
        const index: number = AutoMovieEngineBoneIndex[foot];
        const from: IAutoMovieVector3 = hold.bones(segment.entryTime)[index]!
          .worldPosition;
        for (const t of samples)
          slip = Math.max(
            slip,
            AutoMovieEngineVector3.distance(
              hold.bones(t)[index]!.worldPosition,
              from,
            ),
          );
      }
    const wrists: readonly IAutoMovieVector3[][] = holds.map(
      (hold: IHold): IAutoMovieVector3[] =>
        samples.map(
          (t: number): IAutoMovieVector3 =>
            hold.bones(t)[AutoMovieEngineBoneIndex.rightHand]!.worldPosition,
        ),
    );
    return {
      name,
      times: [
        { time: segment.entryTime, label: "start" },
        {
          time: segment.entryTime + 0.6 * (clasp - segment.entryTime),
          label: "reach 60 %",
        },
        {
          time: segment.entryTime + 0.7 * (clasp - segment.entryTime),
          label: "reach 70 %",
        },
        { time: clasp, label: "clasp" },
        { time: clasp + 0.25 * pump, label: "pump top" },
        { time: clasp + 0.75 * pump, label: "pump bottom" },
        { time: release, label: "release" },
        { time: segment.end, label: "end" },
      ],
      performers: [
        {
          id: "a",
          body: one.body,
          pose: performance.pose("a"),
        },
        {
          id: "b",
          body: two.body,
          pose: performance.pose("b"),
          color: 0x7a8fa6,
        },
      ],
      trails: [
        { color: 0xd04040, points: wrists[0]! },
        { color: 0x3a6ea5, points: wrists[1]! },
      ],
      targets: [
        {
          at: holdA.palm(atClasp[0]!).point,
          radius: 0.015,
          color: 0x40a040,
        },
      ],
      verdicts: [
        {
          name: "palms meet within 15 mm at the clasp",
          passed: meet <= 0.015,
          detail: `${(meet * 1000).toFixed(1)} mm`,
        },
        {
          name: "palms stay within 10 mm through the pump",
          passed: drift <= 0.01,
          detail: `${(drift * 1000).toFixed(1)} mm`,
        },
        {
          name: "partners stand in the personal zone (chest gap 0.46 to 1.2 m, Hall 1966)",
          passed: chest >= 0.46 && chest <= 1.2,
          detail: `${chest.toFixed(3)} m`,
        },
        {
          name: "both upper arms within 45 deg of vertical through the clasp (RULA band 2)",
          passed: raised <= 45,
          detail: `${raised.toFixed(1)} deg`,
        },
        {
          name: "no hand, palm or forearm collider enters the other's by more than 10 mm",
          passed: deepest >= -0.01,
          detail: `${(deepest * 1000).toFixed(1)} mm`,
        },
        {
          name: "every joint inside the default range of motion",
          passed: overshoot <= 1e-6,
          detail: `${overshoot.toFixed(4)} deg`,
        },
        {
          name: "ankles move at most 5 mm",
          passed: slip <= 0.005,
          detail: `${(slip * 1000).toFixed(2)} mm`,
        },
      ],
    };
  });
}

/*
 * One partner's readers: bones and pose by film second, the right palm's
 * frame and the sternum's place by bones.
 */
interface IHold {
  bones: ReturnType<IAutoMovieMotionHumanPerformance.IView["bones"]>;
  pose: ReturnType<IAutoMovieMotionHumanPerformance.IView["pose"]>;
  palm: ReturnType<typeof humanHandPrepareFrame>;
  sternum: (bones: IAutoMovieResolvedBones) => IAutoMovieVector3;
}

/*
 * Prepare one partner's readers.
 * Parameter performance: The performance.
 * Parameter subject: The person.
 * Parameter body: The person's body.
 * Returns: The readers.
 */
function prepareHold(
  performance: IAutoMovieMotionHumanPerformance.IView,
  subject: string,
  body: IAutoMovieMotionHumanBody,
): IHold {
  const frame: IAutoMovieHumanoidSurfaces.IFrame =
    body.surfaces.regions.sternum;
  const place: ReturnType<
    typeof AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace
  > = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace(
    frame,
  );
  const index: number = AutoMovieEngineBoneIndex[frame.bone];
  return {
    bones: performance.bones(subject),
    pose: performance.pose(subject),
    palm: humanHandPrepareFrame(body, "right", "palm", "flat"),
    sternum: (bones: IAutoMovieResolvedBones): IAutoMovieVector3 =>
      place(bones[index]!).point,
  };
}

/*
 * The partner pairs, first and second, by `MotionBodies.SWEEP` name.
 */
const PAIRS: readonly (readonly [string, string])[] = [
  ["m-tall", "f-small"],
  ["m-average", "m-average"],
  ["f-small", "f-small"],
  ["m-large", "f-small"],
  ["m-long-armed", "m-short-armed"],
  ["m-broad", "m-narrow"],
];
