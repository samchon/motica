import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanSeated,
  IAutoMovieMotionHumanTypeText,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { AutoMovieMotionHumanEveryday } from "../../everyday/AutoMovieMotionHumanEveryday";
import { TRAVEL as HUMAN_TYPING_PASSAGE_TRAVEL } from "../../internal/device-touch/human-typing-passage/TRAVEL";
import { key as humanTypingPassageKey } from "../../internal/device-touch/human-typing-passage/key";
import { prepareFrame as humanHandPrepareFrame } from "../../internal/hand-placement/human-hand/prepareFrame";
import { popliteal as seatedPopliteal } from "../../internal/seated-placement/seated/popliteal";
import type { IMotionCaptureCase } from "../internal/IMotionCaptureCase";
import { everydayCaseKit } from "./internal/everydayCaseKit";
import { everydayTypeCaseBoard } from "./internal/everydayTypeCaseBoard";
import { everydayVerdicts } from "./internal/everydayVerdicts";

/*
 * The typing cases of `everydayCases` (`everyday-type-seated` and
 * `everyday-type-standing`), with the verdicts `everydayCases` lists.
 * Parameter c: The body's case context.
 * Returns: The cases.
 */
export function everydayTypeCases(
  c: everydayCaseKit.IContext,
): IMotionCaptureCase[] {
  const { man, body, suffix } = c;
  const out: IMotionCaptureCase[] = [];
  const within = everydayVerdicts.within;
  const { figure } = everydayCaseKit;
  function one(
    chain: AutoMovieMotionHumanChain,
    props: readonly IAutoMovieMotionHumanProp[] = [],
  ): IAutoMovieMotionHumanPerformance.IView {
    return everydayCaseKit.one(c, chain, props);
  }
  // Seated at a desk: the keyboard at seated elbow height ahead of the
  // shoulders by the forearm (ANSI/HFES 100-2007 posture), the desk top
  // under it; and standing at a standing desk at standing elbow height.
  const seat: IAutoMovieMotionHumanSeated.ISeat = {
    at: {
      x: 0,
      y: seatedPopliteal(body),
      z: body.rest[AutoMovieEngineBoneIndex.leftFoot]!.z - 0.1,
    },
    yaw: 0,
    depth: 0.45,
  };
  const sittingChain: AutoMovieMotionHumanChain =
    AutoMovieMotionHumanChain.subject("a").play({
      name: "sit",
      template: AutoMovieMotionHumanEveryday.sit,
      params: { seat, hold: 0.2 },
    });
  const sitting: IAutoMovieMotionHumanPerformance.IView = one(sittingChain);
  const held = sitting.posture("a")(sitting.end);
  const reach: number = body.measure.forearm + 0.5 * body.measure.hand;
  const setups: [string, AutoMovieMotionHumanChain, IAutoMovieVector3][] = [
    [
      "seated",
      sittingChain,
      {
        x: 0,
        y: held.root.y + body.measure.shoulderHeight - body.measure.upperArm,
        z:
          held.root.z +
          body.rest[AutoMovieEngineBoneIndex.rightUpperArm]!.z +
          reach,
      },
    ],
    [
      "standing",
      AutoMovieMotionHumanChain.subject("a"),
      {
        x: 0,
        y: body.measure.shoulderHeight - body.measure.upperArm - 0.005,
        z: body.rest[AutoMovieEngineBoneIndex.rightUpperArm]!.z + reach,
      },
    ],
  ];
  for (const [label, start, at] of setups) {
    const keyboard: IAutoMovieMotionHumanTypeText.IBoard = { at, yaw: 0 };
    const text: string = "hello world";
    const performance: IAutoMovieMotionHumanPerformance.IView = one(
      start.play({
        name: "typeText",
        template: AutoMovieMotionHumanEveryday.typeText,
        params: { keyboard: "keyboard", text },
      }),
      [everydayTypeCaseBoard(at)],
    );
    const segment = performance.segments("a").at(-1)!;
    const verdicts: IMotionCaptureCase.IVerdict[] = everydayVerdicts.standard(
      performance,
      "a",
      body,
    );
    let worst: IEverydayTypeCasesWorst = { miss: 0, letter: "" };
    let dips: number[] = [];
    const bonesOf: ReturnType<typeof performance.bones> =
      performance.bones("a");
    const tips: Record<
      AutoMovieHumanSide,
      ReturnType<typeof humanHandPrepareFrame>
    > = {
      left: humanHandPrepareFrame(body, "left", "indexTip", "point"),
      right: humanHandPrepareFrame(body, "right", "indexTip", "point"),
    };
    [...text].forEach((letter: string, i: number): void => {
      const t: number =
        segment.offset + segment.motion.events[i]!.time;
      const read: ReturnType<typeof humanTypingPassageKey> = humanTypingPassageKey(letter, t);
      if (!read.success) {
        for (const error of read.errors) verdicts.push({
          name: `resolve key ${letter}`,
          passed: false,
          detail: error.reason,
        });
        return;
      }
      const k: IAutoMovieMotionHumanTypeText.IKeyResult = read.value;
      const tip: IAutoMovieVector3 = tips[k.side](bonesOf(t)).point;
      const target: IAutoMovieVector3 = {
        x: keyboard.at.x + k.at.x,
        y: keyboard.at.y - HUMAN_TYPING_PASSAGE_TRAVEL,
        z: keyboard.at.z + k.at.z,
      };
      const miss: number = AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.subtract(tip, target),
      );
      if (miss > worst.miss) worst = { miss, letter };
      dips.push(keyboard.at.y - tip.y);
    });
    dips = dips.sort((x: number, y: number): number => x - y);
    verdicts.push({
      ...within("fingertip on each key at its press", worst.miss, 0.01, "mm"),
      detail: `${(worst.miss * 1000).toFixed(1)} mm worst, on "${worst.letter}" (limit 10.0 mm)`,
    });
    verdicts.push({
      name: "key dip 2 to 4 mm",
      // A key bottoms out at 4 mm, the law's own travel, so the deepest
      // press is compared at the 0.02 mm the posture resolver holds a
      // contact to.
      passed: dips[0]! >= 0.002 && dips.at(-1)! <= 0.004 + 2e-5,
      detail: `${(dips[0]! * 1000).toFixed(1)} to ${(dips.at(-1)! * 1000).toFixed(1)} mm below the key tops`,
    });

    const boxes: IEverydayTypeCasesBoxesItem[] = [
      {
        centre: { x: 0, y: keyboard.at.y - 0.045, z: keyboard.at.z + 0.2 },
        half: { x: 0.6, y: 0.015, z: 0.3 },
        color: 0x8a6d4b,
      },
      {
        centre: { x: 0, y: keyboard.at.y - 0.015, z: keyboard.at.z },
        half: { x: 0.22, y: 0.015, z: 0.08 },
        color: 0x444444,
      },
    ];
    if (label === "seated")
      boxes.push({
        centre: { x: seat.at.x, y: seat.at.y / 2, z: seat.at.z - 0.225 },
        half: { x: 0.25, y: seat.at.y / 2, z: 0.225 },
        color: 0x9a7b55,
      });
    out.push({
      name: `everyday-type-${label}${suffix}`,
      times: [0, 2, 4, 6, 8].map((i: number) => ({
        time:
          segment.offset + segment.motion.events[i]!.time,
        label: `press ${text[i]}`,
      })),
      performers: [figure(performance, "a", man)],
      boxes,
      verdicts,
    });
  }
  return out;
}

/*
 * The record of `IEverydayTypeCasesBoxesItem`'s site.
 */
type IEverydayTypeCasesBoxesItem = {
  centre: IAutoMovieVector3;
  half: IAutoMovieVector3;
  color: number;
};

/*
 * The record of `IEverydayTypeCasesWorst`'s site.
 */
type IEverydayTypeCasesWorst = { miss: number; letter: string };
