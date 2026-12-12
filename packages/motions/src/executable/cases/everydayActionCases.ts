import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanSit,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { AutoMovieMotionHumanEveryday } from "../../everyday/AutoMovieMotionHumanEveryday";
import { AutoMovieMotionHumanSeatedTransitions } from "../../everyday/AutoMovieMotionHumanSeatedTransitions";
import { AutoMovieMotionHumanStandingTransitions } from "../../everyday/AutoMovieMotionHumanStandingTransitions";
import type { IMotionCaptureCase } from "../internal/IMotionCaptureCase";
import { FamilyCaseKit } from "./FamilyCaseKit";
import { everydayConversationCases } from "./everydayConversationCases";
import { everydayCaseKit } from "./internal/everydayCaseKit";
import { everydayVerdicts } from "./internal/everydayVerdicts";
import { placeSeatedSweepChair } from "./internal/placeSeatedSweepChair";
import { seatedAnkleCrossVerdicts } from "./internal/seatedAnkleCrossVerdicts";

/*
 * The everyday actions no other case plays, each with the standard everyday
 * verdicts (foot slip in plant windows and range of motion) and the goal its
 * law names where it names one.
 *
 * - `everyday-stance`: point at a spot ahead and below the shoulder, swipe a
 *   wall-mounted touchscreen, tilt the head 15 degrees, shift the weight 5 cm
 *   to the left and back, and lean the back on a wall behind; the shift moves
 *   the hips by its distance within 5 mm.
 * - `everyday-kneel`: take a knee, kneel briefly, kneel-sit, squat-sit and
 *   brace for impact, each from standing.
 * - `everyday-seated-stool`: mount a bar stool a third above the popliteal
 *   height.
 * - `everyday-seated-chair`: sit on a chair, cross the right ankle over the
 *   left knee, put it down and bounce the left heel four times.
 * - `everyday-conversation-*`: the conversation gaze rows
 *   (`everydayConversationCases`).
 */
export function everydayActionCases(
  c: everydayCaseKit.IContext,
  wants: (name: string) => boolean,
): IMotionCaptureCase[] {
  const out: IMotionCaptureCase[] = [];
  if (wants("stance")) stance(c, out);
  if (wants("kneel")) kneel(c, out);
  if (wants("seated")) seated(c, out);
  if (wants("conversation")) out.push(...everydayConversationCases(c));
  return out;
}

/*
 * A wall frame behind the performer: turned a quarter about +X, so its +Y, the
 * surface's outward normal, points along +Z toward the performer's back.
 */
const FACING_FORWARD: IAutoMovieQuaternion = {
  x: Math.SQRT1_2,
  y: 0,
  z: 0,
  w: Math.SQRT1_2,
};

/* Point, swipe, tilt the head, shift the weight and lean on a wall. */
function stance(c: everydayCaseKit.IContext, out: IMotionCaptureCase[]): void {
  const { body, man, suffix }: everydayCaseKit.IContext = c;
  const m = body.measure;
  const shoulder: IAutoMovieVector3 =
    body.rest[AutoMovieEngineBoneIndex.rightUpperArm]!;
  const pointed: IAutoMovieVector3 = {
    x: shoulder.x,
    y: shoulder.y - 0.15,
    z: shoulder.z + 1,
  };
  // A kiosk screen at three quarters of the stature, tilted back and turned a
  // little toward the right hand, as `swipeTouchscreen`'s own tests place it.
  const yaw: number = Math.PI / 12;
  const pitch: number = (-75 * Math.PI) / 360;
  const screen: IAutoMovieMotionHumanProp = {
    subject: "screen",
    fixed: true,
    frame: {
      position: { x: -0.15, y: 0.75 * m.stature, z: 0.35 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    },
    points: {},
    affordances: [
      {
        id: "glass",
        kind: "surface",
        frame: {
          translation: { x: 0, y: 0, z: 0 },
          rotation: AutoMovieEngineQuaternion.multiply(
            { x: 0, y: Math.sin(yaw), z: 0, w: Math.cos(yaw) },
            { x: Math.sin(pitch), y: 0, z: 0, w: Math.cos(pitch) },
          ),
          scale: { x: 1, y: 1, z: 1 },
        },
        extent: null,
        width: 0.18,
        depth: 0.12,
      },
    ],
  };
  const by: number = 0.05;
  // The wall stands behind the heels by a hand's length; the back leans 8
  // degrees onto it at the shoulder blades' height.
  const wall: IAutoMovieVector3 = {
    x: 0,
    y: m.shoulderHeight - 0.12,
    z: body.rest[AutoMovieEngineBoneIndex.leftFoot]!.z - m.hand - 0.05,
  };
  const name: string = `everyday-stance${suffix}`;
  const performance: IAutoMovieMotionHumanPerformance.IView | null =
    FamilyCaseKit.attempt(out, name, () =>
      everydayCaseKit.one(
        c,
        AutoMovieMotionHumanChain.subject("a")
          .play({
            name: "pointAt",
            template: AutoMovieMotionHumanEveryday.pointAt,
            params: {
              side: "right",
              target: {
                type: "world",
                transform: {
                  position: pointed,
                  rotation: { x: 0, y: 0, z: 0, w: 1 },
                },
              },
              approach: 0.75,
              recovery: 0.75,
            },
          })
          .play({
            name: "swipeTouchscreen",
            template: AutoMovieMotionHumanEveryday.swipeTouchscreen,
            params: {
              prop: "screen",
              screen: "glass",
              from: 0.04 / 0.18,
              to: -0.04 / 0.18,
              approach: 0.5,
              duration: 0.4,
              withdraw: 0.5,
            },
          })
          .play({
            name: "headTilt",
            template: AutoMovieMotionHumanEveryday.headTilt,
            params: { degrees: 15, duration: 1.2 },
          })
          .play({
            name: "shiftStandingWeight",
            template: AutoMovieMotionHumanEveryday.shiftStandingWeight,
            params: { by, hold: 0.6, returnDuration: 0.8 },
          })
          .play({
            name: "leanOn",
            template: AutoMovieMotionHumanEveryday.leanOn,
            params: {
              effector: { type: "back" },
              target: {
                type: "world",
                transform: { position: wall, rotation: FACING_FORWARD },
              },
              angle: 8,
              approach: 0.8,
              hold: 1.2,
              recovery: 0.8,
            },
          }),
        [screen],
      ),
    );
  if (performance === null) return;
  const segments = performance.segments("a");
  const bones = performance.bones("a");
  const shift = segments.find(
    (segment) => segment.name === "shiftStandingWeight",
  )!;
  const shifted: number =
    bones(shift.offset + shift.motion.events.find((e) => e.name === "shifted")!.time)[
      AutoMovieEngineBoneIndex.hips
    ]!.worldPosition.x -
    bones(shift.offset)[AutoMovieEngineBoneIndex.hips]!.worldPosition.x;
  out.push({
    name,
    times: FamilyCaseKit.times(
      performance,
      0.2,
      segments.flatMap((segment) => [
        [segment.offset, `${segment.name} start`] satisfies [number, string],
        ...segment.motion.events.map(
          (e) =>
            [segment.offset + e.time, `${segment.name} ${e.name}`] satisfies [
              number,
              string,
            ],
        ),
      ]),
    ),
    performers: [everydayCaseKit.figure(performance, "a", man)],
    targets: [
      { at: pointed, radius: 0.03, color: 0xd04040 },
      { at: wall, radius: 0.03, color: 0x4060d0 },
    ],
    verdicts: [
      {
        name: "the weight shift moves the hips by its distance within 5 mm",
        passed: Math.abs(shifted - by) <= 0.005,
        detail: `${(shifted * 1000).toFixed(1)} mm against ${by * 1000} mm`,
      },
      ...everydayVerdicts.standard(performance, "a", body),
    ],
  });
}

/* Take a knee, kneel briefly, kneel-sit, squat-sit and brace for impact. */
function kneel(c: everydayCaseKit.IContext, out: IMotionCaptureCase[]): void {
  const { body, man, suffix }: everydayCaseKit.IContext = c;
  const rows: readonly [string, AutoMovieMotionHumanChain][] = [
    [
      "takeAKnee",
      AutoMovieMotionHumanChain.subject("a").play({
        name: "takeAKnee",
        template: AutoMovieMotionHumanStandingTransitions.takeAKnee,
        params: {},
      }),
    ],
    [
      "kneelBriefly",
      AutoMovieMotionHumanChain.subject("a").play({
        name: "kneelBriefly",
        template: AutoMovieMotionHumanStandingTransitions.kneelBriefly,
        params: {},
      }),
    ],
    [
      "kneelSit",
      AutoMovieMotionHumanChain.subject("a").play({
        name: "kneelSit",
        template: AutoMovieMotionHumanStandingTransitions.kneelSit,
        params: {},
      }),
    ],
    [
      "squatSit",
      AutoMovieMotionHumanChain.subject("a").play({
        name: "squatSit",
        template: AutoMovieMotionHumanStandingTransitions.squatSit,
        params: {},
      }),
    ],
    [
      "braceForImpact",
      AutoMovieMotionHumanChain.subject("a").play({
        name: "braceForImpact",
        template: AutoMovieMotionHumanStandingTransitions.braceForImpact,
        params: {},
      }),
    ],
  ];
  for (const [row, chain] of rows) {
    const name: string = `everyday-kneel-${row}${suffix}`;
    const performance: IAutoMovieMotionHumanPerformance.IView | null =
      FamilyCaseKit.attempt(out, name, () => everydayCaseKit.one(c, chain));
    if (performance === null) continue;
    const segment = performance.segments("a")[0]!;
    out.push({
      name,
      times: FamilyCaseKit.times(
        performance,
        0.2,
        segment.motion.events.map(
          (e) => [e.time, e.name] satisfies [number, string],
        ),
      ),
      performers: [everydayCaseKit.figure(performance, "a", man)],
      verdicts: everydayVerdicts.standard(performance, "a", body),
    });
  }
}

/*
 * Mount a bar stool and cross an ankle over the other knee on it; sit on a
 * chair and bounce a heel.
 */
function seated(c: everydayCaseKit.IContext, out: IMotionCaptureCase[]): void {
  const { body, man, suffix }: everydayCaseKit.IContext = c;
  const m = body.measure;
  const popliteal: number = m.ankleHeight + m.shank - m.thighRadius;
  const behind: number = body.rest[AutoMovieEngineBoneIndex.leftFoot]!.z - 0.1;
  const stool: IAutoMovieMotionHumanSit.IParams["seat"] = {
    at: { x: 0, y: 1.3 * popliteal, z: behind },
    yaw: 0,
    depth: 0.35,
  };
  const chair: IAutoMovieMotionHumanSit.IParams["seat"] = {
    at: { x: 0, y: popliteal, z: behind },
    yaw: 0,
    depth: 0.45,
  };
  const chairProp = placeSeatedSweepChair(chair);
  const plays = [
    [
      "stool",
      AutoMovieMotionHumanChain.subject("a")
        .play({
          name: "sitCarried",
          template: AutoMovieMotionHumanSeatedTransitions.sitCarried,
          params: { seat: stool },
        }),
    ],
    [
      "chair",
      AutoMovieMotionHumanChain.subject("a")
        .play({
          name: "sit",
          template: AutoMovieMotionHumanSeatedTransitions.sit,
          params: { seat: { ...chair, carrier: chairProp.subject, point: "seat" } },
        })
        .play({
          name: "crossAnkleOverKnee",
          template: AutoMovieMotionHumanSeatedTransitions.crossAnkleOverKnee,
          params: { side: "right", hold: 1.5 },
        })
        .play({
          name: "seatedHeelBounce",
          template: AutoMovieMotionHumanSeatedTransitions.seatedHeelBounce,
          params: { side: "left", count: 4, cadence: 3, amplitude: 0.03 },
        }),
    ],
  ] as const;
  for (const [seat, chain] of plays) {
    const name: string = `everyday-seated-${seat}${suffix}`;
    const props = seat === "chair" ? [chairProp] : [];
    const performance: IAutoMovieMotionHumanPerformance.IView | null =
      FamilyCaseKit.attempt(out, name, () => everydayCaseKit.one(c, chain, props));
    if (performance === null) continue;
    const segments = performance.segments("a");
    out.push({
      name,
      times: FamilyCaseKit.times(
        performance,
        seat === "chair" ? 0.1 : 0.2,
        segments.flatMap((segment) =>
          segment.motion.events.map(
            (e) =>
              [segment.offset + e.time, `${segment.name} ${e.name}`] satisfies [
                number,
                string,
              ],
          ),
        ),
      ),
      performers: [everydayCaseKit.figure(performance, "a", man)],
      ...(seat === "chair" ? { solids: [FamilyCaseKit.solid(performance, chairProp, 0x776457)] } : {}),
      verdicts: [
        ...everydayVerdicts.standard(performance, "a", body),
        ...(seat === "chair" ? seatedAnkleCrossVerdicts(performance, "a", chairProp, "right") : []),
      ],
    });
  }
}
