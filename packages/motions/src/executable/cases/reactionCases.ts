import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionTarget,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBody } from "../../body/AutoMovieMotionHumanBody";
import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { prepareHumanCollidersLowest } from "../../internal/collider-placement/bounds/prepareHumanCollidersLowest";
import { flinch } from "../../internal/human-reaction/contact-response/flinch";
import { prepareStrikingRegion } from "../../internal/striking-body/prepareStrikingRegion";
import { measureStrikingFistRadius } from "../../internal/striking-contact/measureStrikingFistRadius";
import { requireCapturePerformance } from "./internal/requireCapturePerformance";
import { AutoMovieMotionHumanReaction } from "../../reaction/AutoMovieMotionHumanReaction";
import type { IMotionCaptureCase } from "../internal/IMotionCaptureCase";
import { MotionBodies } from "../internal/MotionBodies";
import type { humanPolygonMan } from "../internal/humanPolygonMan";
import { FamilyCaseKit } from "./FamilyCaseKit";
import { everydayVerdicts } from "./internal/everydayVerdicts";

/*
 * Capture cases of the reaction laws on the polygon man, each performed alone
 * from quiet standing and drawn every tenth of a second or denser, with the
 * peak of the reaction among the stills.
 *
 * Every case reports the largest range-of-motion overshoot (none). Beyond that:
 *
 * - `reaction-flinch-ahead` and `reaction-flinch-side`: a flinch from a threat
 *   ahead at head height and from one at the left; foot slip at most 5 mm, each
 *   planted foot within 5 mm of the floor, the head farther from the threat at
 *   the peak than at the start and moved no more than the law's size allows
 *   (its height above the hips times the lean's sine, plus the shift and 30 mm
 *   for the neck's duck), and each wrist before the face at the peak, within
 *   the cover's own reach of the face point (the forearm's radius, two fists
 *   and one hand).
 * - `reaction-stagger-back` and `reaction-stagger-side`: a 1 m/s push from the
 *   threat ahead and from the one at the left, caught by the stagger's
 *   recovery steps; foot slip at most 5 mm, each planted foot within 5 mm of
 *   the floor, the lowest point of the body's collision shapes never below the
 *   floor by more than 10 mm (a swinging foot clears it), and the hips carried
 *   away from the push along the floor by the end.
 * - `reaction-knockdown`: a knockdown from a blow ahead; the lowest point of the
 *   body's collision shapes never below the floor by more than 10 mm, the seat
 *   and the feet both within 10 mm of the floor as the seat lands, and the
 *   lowest point within 10 mm of the floor once the body lies.
 * Parameter bodies: The sweep bodies to run each case on; `m-average` when absent.
 * Returns: The cases.
 */
export function* reactionCases(
  bodies: readonly string[] = ["m-average"],
): Iterable<IMotionCaptureCase> {
  const out: IMotionCaptureCase[] = [];
  for (const id of bodies) {
    const man: humanPolygonMan.IPolygonMan = MotionBodies.population(id);
    const body: IAutoMovieMotionHumanBody = AutoMovieMotionHumanBody.create(
      man.body.skeleton,
      man.body.profile,
    );
    const suffix: string = bodies.length === 1 ? "" : `-${id}`;
    const head: number = body.measure.stature * 0.93;
    // The body's face region and lowest collider readers, prepared once.
    const faceOf: ReturnType<typeof prepareStrikingRegion> =
      prepareStrikingRegion(body, "face");
    const lowestOf: ReturnType<typeof prepareHumanCollidersLowest> =
      prepareHumanCollidersLowest(body);
    const threats: [string, IAutoMovieVector3][] = [
      ["ahead", { x: 0, y: head, z: 1 }],
      ["side", { x: 1, y: head, z: 0 }],
    ];

    for (const [label, at] of threats) {
      const from: IAutoMovieMotionTarget = {
        kind: "point",
        at,
        frame: "world",
      };
      const performance: IAutoMovieMotionHumanPerformance.IView = perform(
        body,
        AutoMovieMotionHumanChain.subject("a").play({
          name: "flinch",
          template: flinch,
          params: { target: from },
        }),
      );
      const peak: number = FamilyCaseKit.event(performance, "stroke");
      const bonesOf: ReturnType<typeof performance.bones> =
        performance.bones("a");
      function gap(t: number): number {
        return AutoMovieEngineVector3.length(
          AutoMovieEngineVector3.subtract(
            bonesOf(t)[AutoMovieEngineBoneIndex.head]!.worldPosition,
            at,
          ),
        );
      }
      const bones = bonesOf(peak);
      const face = faceOf(bones);
      const reach: number =
        body.measure.forearmRadius +
        2 * measureStrikingFistRadius(body.measure.hand) +
        body.measure.hand;
      const start = bonesOf(0);
      const verdicts: IMotionCaptureCase.IVerdict[] = [
        ...everydayVerdicts.standard(performance, "a", body),
        planted(performance, body),
        {
          name: "head farther from the threat at the peak",
          passed: gap(peak) > gap(0),
          detail: `${((gap(peak) - gap(0)) * 1000).toFixed(1)} mm farther`,
        },
        everydayVerdicts.within(
          "head travel at the peak",
          AutoMovieEngineVector3.length(
            AutoMovieEngineVector3.subtract(
              bones[AutoMovieEngineBoneIndex.head]!.worldPosition,
              start[AutoMovieEngineBoneIndex.head]!.worldPosition,
            ),
          ),
          (start[AutoMovieEngineBoneIndex.head]!.worldPosition.y -
            start[AutoMovieEngineBoneIndex.hips]!.worldPosition.y) *
            Math.sin((FLINCH_LEAN * Math.PI) / 180) +
            FLINCH_SHIFT * body.measure.stature +
            0.03,
          "mm",
        ),
      ];
      for (const side of ["left", "right"] as const) {
        const wrist: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
          bones[AutoMovieEngineBoneIndex[`${side}Hand`]]!.worldPosition,
          face.point,
        );
        const ahead: number = AutoMovieEngineVector3.dot(wrist, face.normal);
        verdicts.push({
          name: `${side} wrist before the face at the peak`,
          passed: ahead > 0 && AutoMovieEngineVector3.length(wrist) <= reach,
          detail: `${(ahead * 1000).toFixed(1)} mm ahead, ${(AutoMovieEngineVector3.length(wrist) * 1000).toFixed(1)} mm away (limit ${(reach * 1000).toFixed(1)} mm)`,
        });
      }
      out.push({
        name: `reaction-flinch-${label}${suffix}`,
        times: FamilyCaseKit.times(performance, 0.05, [[peak, "peak"]]),
        performers: [FamilyCaseKit.figure(performance, man)],
        targets: [{ at, radius: 0.04, color: 0xd04040 }],
        verdicts,
      });
    }

    for (const [label, at] of [
      ["back", threats[0]![1]],
      ["side", threats[1]![1]],
    ] as const) {
      const name: string = `reaction-stagger-${label}${suffix}`;
      const staged = FamilyCaseKit.attempt(out, name, () => {
        const performance: IAutoMovieMotionHumanPerformance.IView = perform(
          body,
          AutoMovieMotionHumanChain.subject("a").play({
            name: "stagger",
            template: AutoMovieMotionHumanReaction.stagger,
            params: {
              target: { kind: "point", at, frame: "world" },
              speed: STAGGER_SPEED,
            },
          }),
        );
        return {
          performance,
          caught: FamilyCaseKit.event(performance, "caught"),
        };
      });
      if (staged === null) continue;
      const { performance, caught } = staged;
      const end: number = performance.end;
      const bonesOf: ReturnType<typeof performance.bones> =
        performance.bones("a");
      let deepest: number = Infinity;
      for (let t: number = 0; t <= end + 1e-9; t += 1 / 120)
        deepest = Math.min(deepest, lowestOf(bonesOf(t)));
      // The push's way along the floor: from the threat through the body.
      const away: IAutoMovieVector3 = AutoMovieEngineVector3.normalize({
        x: -at.x,
        y: 0,
        z: -at.z,
      });
      const hips = (t: number): IAutoMovieVector3 =>
        bonesOf(t)[AutoMovieEngineBoneIndex.hips]!.worldPosition;
      const carried: number = AutoMovieEngineVector3.dot(
        AutoMovieEngineVector3.subtract(hips(end), hips(0)),
        away,
      );
      out.push({
        name,
        times: FamilyCaseKit.times(performance, 0.05, [[caught, "caught"]]),
        performers: [FamilyCaseKit.figure(performance, man)],
        targets: [{ at, radius: 0.04, color: 0xd04040 }],
        verdicts: [
          ...everydayVerdicts.standard(performance, "a", body),
          planted(performance, body),
          everydayVerdicts.within(
            "deepest point below the floor",
            Math.max(0, -deepest),
            0.01,
            "mm",
          ),
          {
            name: "hips carried away from the push by the end",
            passed: carried > 0,
            detail: `${(carried * 1000).toFixed(1)} mm along the push`,
          },
        ],
      });
    }

    {
      const at: IAutoMovieVector3 = threats[0]![1];
      const performance: IAutoMovieMotionHumanPerformance.IView = perform(
        body,
        AutoMovieMotionHumanChain.subject("a").play({
          name: "knockdown",
          template: AutoMovieMotionHumanReaction.knockdown,
          params: {},
        }),
      );
      const end: number = performance.end;
      const bonesOf: ReturnType<typeof performance.bones> =
        performance.bones("a");
      let deepest: number = Infinity;
      for (let t: number = 0; t <= end + 1e-9; t += 1 / 120)
        deepest = Math.min(deepest, lowestOf(bonesOf(t)));
      const lying: number = lowestOf(bonesOf(end));
      const seated: number = FamilyCaseKit.event(performance, "seated");
      function low(of: (bone: string) => boolean): number {
        return FamilyCaseKit.prepareLowest(performance, body, "a", of)(seated);
      }
      out.push({
        name: `reaction-knockdown${suffix}`,
        times: FamilyCaseKit.times(performance, 0.1, [[seated, "seated"]]),
        performers: [FamilyCaseKit.figure(performance, man)],
        targets: [{ at, radius: 0.04, color: 0xd04040 }],
        verdicts: [
          everydayVerdicts.within(
            "a ROM overshoot",
            everydayVerdicts.overshoot(performance, "a"),
            1e-6,
            "deg",
          ),
          everydayVerdicts.within(
            "deepest point below the floor",
            Math.max(0, -deepest),
            0.01,
            "mm",
          ),
          everydayVerdicts.within(
            "seat off the floor as it lands",
            Math.abs(low((b) => b === "hips" || b.endsWith("UpperLeg"))),
            0.01,
            "mm",
          ),
          everydayVerdicts.within(
            "feet off the floor as the seat lands",
            Math.abs(low((b) => /(LowerLeg|Foot|Toes)$/.test(b))),
            0.01,
            "mm",
          ),
          everydayVerdicts.within(
            "lying body's lowest point off the floor",
            Math.abs(lying),
            0.01,
            "mm",
          ),
        ],
      });
    }
    // Release this body's performances before the next body is built.
    yield* out.splice(0);
  }
  yield* out;
}

/*
 * The flinch's largest full-intensity size: its law's nominal trunk tilt away
 * from the threat, degrees, and hips' travel, a share of the stature, each
 * times the farthest a truncated draw of a novice's 20 % scatter reaches,
 * three spreads.
 */
const FLINCH_LEAN: number = 11.25 * 1.6;
const FLINCH_SHIFT: number = 0.018 * 1.6;

/*
 * The push both stagger cases stage: the centre of mass's speed away from the
 * threat, m/s.
 */
const STAGGER_SPEED: number = 1;

/*
 * A planted foot stays on the floor: within 5 mm in its plant windows.
 */
function planted(
  performance: IAutoMovieMotionHumanPerformance.IView,
  body: IAutoMovieMotionHumanBody,
): IMotionCaptureCase.IVerdict {
  const off = everydayVerdicts.grounded(performance, "a", body);
  const verdict: IMotionCaptureCase.IVerdict = everydayVerdicts.within(
    "a planted foot off the floor",
    off.value,
    0.005,
    "mm",
  );
  return { ...verdict, detail: `${verdict.detail}, worst in ${off.where}` };
}

/*
 * A performance of one polygon man standing at the origin heading +Z.
 */
function perform(
  body: IAutoMovieMotionHumanBody,
  chain: AutoMovieMotionHumanChain,
): IAutoMovieMotionHumanPerformance.IView {
  return requireCapturePerformance({
    seed: "reaction",
    performers: [
      {
        subject: "a",
        body,
        at: { x: 0, y: 0, z: 0 },
        yaw: 0,
        proficiency: { type: "level", level: "trained" as const },
      },
    ],
    composition: chain.node,
  });
}
