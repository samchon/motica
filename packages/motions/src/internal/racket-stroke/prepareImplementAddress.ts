import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanRacket,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { prepareHumanSupportedAction } from "../base/prepareHumanSupportedAction";
import { AutoMovieMotionHumanCustody } from "../../authoring/AutoMovieMotionHumanCustody";
import { defineHumanCuts } from "../action-cuts/defineHumanCuts";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { AutoMovieMotionHumanTrunk } from "../../authoring/AutoMovieMotionHumanTrunk";
import type { IImplementAddress } from "./IImplementAddress";
import { admitHumanEntryHeld } from "../action-entry/requireHumanEntryHeld";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { joinHumanParts } from "../part-composition/joinHumanParts";

/** Place the feet, trunk and two hands of an authored sporting setup. */
export function prepareImplementAddress(
  context: IAutoMovieMotionHumanActionContext,
  props: IImplementAddress,
): ReturnType<typeof prepareHumanSupportedAction> {
  const { address, family, prop, hand, manner }: IImplementAddress = props;
  if (address === undefined)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "address",
      value: address,
      reason: "this position needs the actor's sole frames, timing and hand or implement targets",
      fix: "supply the authored address for this actor and prop",
    }, context.entry.time);
  const { tool, hands }: IAutoMovieMotionHumanRacket.IAddress = address;
  if (prop === undefined && hands === undefined)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "address.hands",
      value: undefined,
      reason: "a rehearsal needs both hand frames",
      fix: "author both hand frames or name the held implement",
    }, context.entry.time);
  if (prop !== undefined && tool === undefined)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "address.tool",
      value: undefined,
      reason: "a held setup needs the implement pose and the supporting grip",
      fix: "author the held pose and support site",
    }, context.entry.time);

  const [first, following]: readonly [number, number] = address.step;
  const recovery: number = address.recovery;
  const hold: number = props.hold ?? 0;
  const waggle: IAutoMovieMotionHumanRacket.IWaggle | undefined = tool?.waggle;
  const excursion: number = waggle?.seconds ?? 0;
  for (const [axis, value, minimum] of [
    ["address.step[0]", first, 0],
    ["address.step[1]", following, first],
    ["address.recovery", recovery, 0],
    ["hold", hold, 0],
    ...(waggle === undefined ? [] : [["address.tool.waggle.seconds", excursion, 0] as const]),
  ] as const) {
    const bound: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(axis, value, {
      kind: "range", minimum, maximum: null, unit: "s",
      ...(axis === "hold" ? {} : { open: "minimum" }),
    });
    if (!bound.success) return bound;
  }
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<string>> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      ...(manner === undefined ? {} : { manner }),
      phases: [
        { name: "approach", length: first, fixed: true },
        { name: "firstFoot", length: following - first, fixed: true },
        { name: "ready", length: waggle === undefined ? hold : excursion, fixed: true },
        ...(waggle === undefined
          ? []
          : [
              { name: "waggleOut1", length: excursion, fixed: true },
              { name: "waggleBack1", length: excursion, fixed: true },
              { name: "waggleOut2", length: excursion, fixed: true },
              { name: "waggleBack2", length: hold, still: true },
            ]),
        { name: "relax", length: recovery, fixed: true },
      ],
    });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<string> = clock.value;
  const support: ReturnType<typeof AutoMovieMotionHumanBase.footwork> = AutoMovieMotionHumanBase.footwork(context, {
      phases,
      start: "start",
      end: "end",
      steps: [
        { side: "left", target: address.feet.left, time: "firstFoot", point: "sole" },
        { side: "right", target: address.feet.right, time: "ready", point: "sole" },
      ],
    });
  const prepared: ReturnType<typeof prepareHumanSupportedAction> = prepareHumanSupportedAction(context, phases, support, (base: IAutoMovieMotionHumanPreparedPart): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> => {
    const trunk: ReturnType<typeof AutoMovieMotionHumanTrunk.lean> | undefined = address.lean === undefined
      ? undefined
      : AutoMovieMotionHumanTrunk.lean(
          AutoMovieMotionHumanAuthoring.over(context, [base]),
          {
            phases,
            start: "start",
            end: "end",
            rise: AutoMovieMotionHumanPhases.span(phases, "start", "ready"),
            fall: AutoMovieMotionHumanPhases.span(phases, "relax", "end"),
            toward: { type: "heading", azimuth: 0 },
            angle: address.lean,
            share: "hips",
          },
        );
    if (trunk?.success === false) return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases, base, parts: [trunk], family,
    });
    const under: IAutoMovieMotionHumanActionContext =
      AutoMovieMotionHumanAuthoring.over(context, trunk === undefined ? [base] : [base, trunk.value]);
    const parts: IAutoMovieMotionHumanAuthoring.IPartOutcome[] = trunk === undefined ? [] : [trunk];
    if (prop === undefined && hands !== undefined) {
      for (const side of ["left", "right"] as const) {
        const arm: ReturnType<typeof AutoMovieMotionHumanReach.prepareArm> = AutoMovieMotionHumanReach.prepareArm(under, {
            phases,
            side,
            start: "start",
            back: "end",
            shape: "fist",
            stages: [
              {
                type: "goal",
                start: "ready",
                end: "relax",
                goal: {
                  effector: { type: "hand", side, surface: "grip" },
                  target: hands[side],
                  align: "frame",
                },
              },
            ],
        });
        parts.push(arm.success ? { ...arm, value: joinHumanParts([...arm.value.base, arm.value.part]) } : arm);
        if (!arm.success) break;
      }
    } else if (prop !== undefined && tool !== undefined) {
      const held: ReturnType<typeof admitHumanEntryHeld> = admitHumanEntryHeld(context, {
        prop,
        ...(hand === undefined ? {} : { side: hand }),
        axis: "implement",
      });
      if (held.success) {
        const lead: AutoMovieHumanSide = held.value;
        parts.push(AutoMovieMotionHumanCustody.move(under, {
          phases,
          prop,
          lead,
          frame: tool.frame,
          path: [
            { time: "ready", pose: tool.pose },
            ...(waggle === undefined
              ? []
              : [
                  { time: "waggleOut1", pose: waggle.pose },
                  { time: "waggleBack1", pose: tool.pose },
                  { time: "waggleOut2", pose: waggle.pose },
                  { time: "waggleBack2", pose: tool.pose },
                ]),
          ],
          support: {
            side: lead === "left" ? "right" : "left",
            site: tool.support,
            freedom: tool.freedom,
            start: "ready",
          },
          recourse: [],
        }));
      } else parts.push(held);
    }
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts,
      family,
      decisive: "ready",
      yields: ["head"],
      interrupts: defineHumanCuts({
        rows: [
          { target: family, window: "fromRelax", blend: "deliberate" },
          { target: "stand", window: "fromRelax", blend: "deliberate" },
        ],
      }),
    });
  });
  return clock.warnings === undefined ? prepared : {
    ...prepared,
    warnings: [...clock.warnings, ...(prepared.warnings ?? [])],
  };
}
