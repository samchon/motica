import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidSocket,
  IAutoMovieComposition,
  IAutoMovieMotionHumanGrapple,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { AutoMovieMotionHumanEveryday } from "../../everyday/AutoMovieMotionHumanEveryday";
import { AutoMovieMotionHumanGrappling } from "../../grappling/AutoMovieMotionHumanGrappling";
import { preparePlace as clinchPreparePlace } from "../../internal/phase-clock/clinch/preparePlace";
import { regions as clinchRegions } from "../../internal/phase-clock/clinch/regions";
import type { IMotionCaptureCase } from "../internal/IMotionCaptureCase";
import { FamilyCaseKit } from "./FamilyCaseKit";
import { everydayVerdicts } from "./internal/everydayVerdicts";

/*
 * Capture cases of the grappling family: performer `a` takes a clinch grip on
 * performer `b`, who stands 0.55 m away facing it, in the plum (`grapple-plum`)
 * and in the collar and sleeve grip (`grapple-collarSleeve`). The independent
 * stage cases put the receiving actor's floor or standing response on the
 * initiating actor's accent.
 *
 * Every case reports each performer's foot slip at most 5 mm and no
 * range-of-motion overshoot, and that through every grip window each of `a`'s
 * gripping surfaces (the palm in the plum, the grip otherwise) stays within 10
 * mm of its place on `b`'s displayed region (the issue's M11 grip bound).
 * Parameter bodies: The sweep bodies, each gripping itself; `m-average` when
 * absent.
 * Returns: The cases.
 */
export function* grappleCases(
  bodies: readonly string[] = ["m-average"],
): Iterable<IMotionCaptureCase> {
  const out: IMotionCaptureCase[] = [];
  for (const id of bodies) {
    const who: FamilyCaseKit.IBody = FamilyCaseKit.body(id);
    const suffix: string = bodies.length === 1 ? "" : `-${id}`;
    for (const grip of ["plum", "collarSleeve"] as const) {
      const composition: IAutoMovieComposition = {
        type: "parallel",
        parts: [
          AutoMovieMotionHumanChain.subject("a").play({
            name: "clinch",
            // The collar hand the verdict reads (`clinchRegions(grip, "right")`).
            params: { partner: "b", grip, hand: "right" },
            template: AutoMovieMotionHumanGrappling.clinch,
          }).node,
          AutoMovieMotionHumanChain.subject("b").play({ name: "stand", template: AutoMovieMotionHumanEveryday.stand, params: { hold: 4 } }).node,
        ],
      };
      const name = `grapple-${grip}${suffix}`;
      const performance: IAutoMovieMotionHumanPerformance.IView | null =
        FamilyCaseKit.attempt(out, name, () =>
          FamilyCaseKit.perform(
            "grapple",
            [
              { subject: "a", body: who.body },
              {
                subject: "b",
                body: who.body,
                at: { x: 0, y: 0, z: 0.55 },
                yaw: 180,
              },
            ],
            composition,
          ),
        );
      if (performance === null) continue;
      const segment = performance.segments("a")[0]!;
      const table = clinchRegions(grip, "right");
      const bonesA: ReturnType<typeof performance.bones> =
        performance.bones("a");
      const bonesB: ReturnType<typeof performance.bones> =
        performance.bones("b");
      // Each hand's gripping surface and the partner's place it grips, held
      // where the grip and the side are first known.
      function prepareHand(side: AutoMovieHumanSide): {
        hand: (t: number) => IAutoMovieVector3;
        want: (t: number) => IAutoMovieVector3;
      } {
        const name: AutoMovieHumanoidSocket =
          grip === "plum"
            ? side === "left"
              ? "palmLeft"
              : "palmRight"
            : side === "left"
              ? "gripLeft"
              : "gripRight";
        const frame = who.body.surfaces.sockets[name];
        const place: ReturnType<
          typeof AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace
        > =
          AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace(
            frame,
          );
        const bone: number = AutoMovieEngineBoneIndex[frame.bone];
        const partner: ReturnType<typeof clinchPreparePlace> =
          clinchPreparePlace(who.body, table[side].region, table[side].across);
        return {
          hand: (t: number): IAutoMovieVector3 =>
            place(bonesA(t)[bone]!).point,
          want: (t: number): IAutoMovieVector3 => partner(bonesB(t)).point,
        };
      }
      const hands: Record<AutoMovieHumanSide, ReturnType<typeof prepareHand>> =
        { left: prepareHand("left"), right: prepareHand("right") };
      let worst: IGrappleCasesWorst = { value: 0, where: "none" };
      for (const c of segment.motion.contacts) {
        if (c.kind !== "grip") continue;
        const side: AutoMovieHumanSide =
          c.part === "leftHand" ? "left" : "right";
        const start: number = segment.offset + c.start * segment.motion.end;
        const end: number = segment.offset + c.end * segment.motion.end;
        for (let t: number = start; t <= end + 1e-9; t += 1 / 24) {
          const hand = hands[side].hand(t);
          const want = hands[side].want(t);
          const gap: number = AutoMovieEngineVector3.length(
            AutoMovieEngineVector3.subtract(hand, want),
          );
          if (gap > worst.value)
            worst = { value: gap, where: `${side} at ${t.toFixed(2)} s` };
        }
      }
      out.push({
        name,
        times: FamilyCaseKit.times(performance, 0.25, [
          [FamilyCaseKit.event(performance, "ready"), "grip"],
        ]),
        performers: [
          FamilyCaseKit.figure(performance, who.man, "a"),
          FamilyCaseKit.figure(performance, who.man, "b"),
        ],
        verdicts: [
          ...everydayVerdicts.standard(performance, "a", who.body),
          ...everydayVerdicts.standard(performance, "b", who.body),
          {
            name: "grip held on the partner's region within 10 mm",
            passed: worst.value <= 0.01,
            detail: `${(worst.value * 1000).toFixed(1)} mm, worst ${worst.where}`,
          },
        ],
      });
    }
    for (const { label, scene } of STAGE_SCENES) {
      const name: string = `grapple-stage-${label}${suffix}`;
      const composition: IAutoMovieComposition = AutoMovieMotionHumanChain.together<readonly IAutoMovieMotionHumanGrapple.IParams[]>([
        {
          chain: AutoMovieMotionHumanChain.subject("a"),
          playing: {
            name: "grapple",
            template: AutoMovieMotionHumanGrappling.grapple,
            params: { ...scene, role: "initiator", partner: "b" },
          },
        },
        {
          chain: AutoMovieMotionHumanChain.subject("b"),
          playing: {
            name: "grapple",
            template: AutoMovieMotionHumanGrappling.grapple,
            params: { ...scene, role: "receiver", partner: "a" },
          },
        },
      ]).node;
      const performance: IAutoMovieMotionHumanPerformance.IView | null =
        FamilyCaseKit.attempt(out, name, () =>
          FamilyCaseKit.perform(
            name,
            [
              { subject: "a", body: who.body, at: { x: -0.5, y: 0, z: 0 } },
              { subject: "b", body: who.body, at: { x: 0.5, y: 0, z: 0 } },
            ],
            composition,
          ),
        );
      if (performance === null) continue;
      const accent: number = FamilyCaseKit.event(performance, "accent", "a");
      const answer: number = FamilyCaseKit.event(performance, "accent", "b");
      const settled: number = FamilyCaseKit.event(performance, "settled", "b");
      out.push({
        name,
        times: FamilyCaseKit.times(performance, 0.25, [
          [accent, "accent"],
          [settled, "settled"],
        ]),
        performers: [
          FamilyCaseKit.figure(performance, who.man, "a"),
          FamilyCaseKit.figure(performance, who.man, "b"),
        ],
        verdicts: [
          ...everydayVerdicts.standard(performance, "a", who.body),
          ...everydayVerdicts.standard(performance, "b", who.body),
          {
            name: "both roles share the accent",
            passed: accent === answer,
            detail: `initiator ${accent} s, receiver ${answer} s`,
          },
        ],
      });
    }
    // Release this body's performances before the next body is built.
    yield* out.splice(0);
  }
  yield* out;
}

/*
 * The record of `IGrappleCasesWorst`'s site.
 */
interface IGrappleCasesWorst {
  value: number;
  where: string;
}

interface IGrappleStageCase {
  readonly label: string;
  readonly scene: IAutoMovieMotionHumanGrapple.IRehearsedScene;
}

/** Stage beats displaying each stock result at independent actor marks. */
const STAGE_SCENES: readonly IGrappleStageCase[] = [
  { label: "back", scene: { kind: "seoiNage", outcome: "complete" } },
  { label: "side", scene: { kind: "singleLeg", outcome: "complete" } },
  { label: "denied", scene: { kind: "singleLeg", outcome: "denied" } },
];
