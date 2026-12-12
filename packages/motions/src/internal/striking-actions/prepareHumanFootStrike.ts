import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { AutoMovieEngineBoneIndex, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFlight,
  IAutoMovieMotionHumanFootStrike,
  IAutoMovieMotionHumanGuard,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
} from "../../authoring/AutoMovieMotionHumanAuthoring";
import {
  AutoMovieMotionHumanBase,
} from "../../authoring/AutoMovieMotionHumanBase";
import { defineHumanCuts } from "../action-cuts/defineHumanCuts";
import {
  AutoMovieMotionHumanFlight,
} from "../../authoring/AutoMovieMotionHumanFlight";
import {
  AutoMovieMotionHumanFrame,
} from "../../authoring/AutoMovieMotionHumanFrame";
import {
  AutoMovieMotionHumanGuard,
} from "../../authoring/AutoMovieMotionHumanGuard";
import {
  AutoMovieMotionHumanPhases,
} from "../../authoring/AutoMovieMotionHumanPhases";
import {
  AutoMovieMotionHumanStep,
} from "../../authoring/AutoMovieMotionHumanStep";
import {
  AutoMovieMotionHumanVariation,
} from "../../authoring/AutoMovieMotionHumanVariation";
import {
  AutoMovieMotionHumanWeapon,
} from "../../authoring/AutoMovieMotionHumanWeapon";
import { STRIKING_RANGES } from "./STRIKING_RANGES";
import { FOOT_TURN } from "./prepare-human-foot-strike/FOOT_TURN";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Prepares the chosen staged foot action with its contact phase. */
export function prepareHumanFootStrike(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanFootStrike.IParams>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const p: IAutoMovieMotionHumanFootStrike.IParams = context.params;
  if (p.at.kind === "none")
    return refuseHumanMotion({
      kind: "parameter",
      axis: "at",
      value: p.at.kind,
      reason: "a foot strike lands on something",
      fix: "aim the strike at a person, a prop or a point",
    });
  const stance: IAutoMovieMotionHumanGuard.IStance = AutoMovieMotionHumanGuard.stance(
    context,
  );
  const kicking: AutoMovieHumanSide = p.leg === "lead"
    ? stance.lead
    : stance.rear;
  const resolved: ReturnType<typeof AutoMovieMotionHumanFrame.of> = AutoMovieMotionHumanFrame.of(
    context,
    {
      target: p.at,
      facing: "entry",
    },
  );
  if (!resolved.success) return resolved;
  const target: IAutoMovieMotionFrameTarget = resolved.value;
  const kick: number = AutoMovieMotionHumanVariation.quantity(context, {
    range: STRIKING_RANGES.kickDelivery,
  }).value;
  const delivery: number =
    p.technique === "side"
      ? AutoMovieMotionHumanVariation.quantity(context, { range: STRIKING_RANGES.footSide }).value
      : kick;
  const recoil: number = AutoMovieMotionHumanVariation.quantity(context, {
    range: STRIKING_RANGES.kickRecoil,
  }).value;
  const solved: ReturnType<typeof AutoMovieMotionHumanFlight.solve> | undefined =
    p.jump === true
      ? AutoMovieMotionHumanFlight.solve(context, {
          start: { type: "root" },
          end: { type: "root" },
          apex: { type: "leg-length", share: 0.25 },
        })
      : undefined;
  if (solved?.success === false) return withContactWarnings(solved, resolved);
  const flight: IAutoMovieMotionHumanFlight.ISolved | undefined = solved?.value;
  const [half] = AutoMovieMotionHumanPhases.partition(
    flight?.duration ?? 0,
    [0.5],
  );
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"spin" | "chamber" | "hop" | "impact" | "land" | "start" | "end" | "launch" | "recovered", "launch" | "recovered">> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
    ...(p.manner === undefined ? {} : { manner: p.manner }),
    phases: [
      { name: "spin", length: p.spin === true ? kick : 0, event: false },
      {
        name: "chamber",
        length: AutoMovieMotionHumanPhases.fit(delivery, half).remaining,
        event: false,
      },
      { name: "hop", length: half, event: false },
      { name: "impact", length: half },
      {
        name: "land",
        length: AutoMovieMotionHumanPhases.fit(recoil, half).remaining,
        event: false,
      },
    ],
    names: { start: "launch", end: "recovered" },
  });
  if (!clock.success) return withContactWarnings(clock, resolved, solved);
  const phases: IAutoMovieMotionHumanPhases<"spin" | "chamber" | "hop" | "impact" | "land" | "start" | "end" | "launch" | "recovered"> = clock.value;
  const turn: number = AutoMovieMotionHumanGuard.yaw(
    FOOT_TURN[p.technique],
    kicking,
    p.spin === true ? 1 : 0,
  );
  const base: ReturnType<typeof AutoMovieMotionHumanBase.entered> = AutoMovieMotionHumanBase.entered(context, { phases });
  const travelled: ReturnType<typeof AutoMovieMotionHumanFlight.arc> | undefined = flight === undefined ? undefined : AutoMovieMotionHumanFlight.arc(context, {
    phases, start: "hop", end: "land", velocity: flight.velocity,
  });
  if (travelled?.success === false)
    return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, { phases, base, parts: [travelled] }), resolved, solved, clock);
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    interrupts: defineHumanCuts({
      rows: [
        { target: "footStrike", window: { start: "impact", end: 1 }, blend: 0.12 },
        { target: "defend", window: { start: "impact", end: 1 }, blend: 0.1 },
      ],
    }),
    family: "footStrike",
    phases,
    base,
    parts: [
      AutoMovieMotionHumanGuard.hold(context, {
        phases,
        start: "start",
        end: "end",
        lead: stance.lead,
      }),
      AutoMovieMotionHumanWeapon.strike(context, {
        phases,
        limb: `${kicking}Leg`,
        effector: {
          type: "foot",
          side: kicking,
          point:
            p.technique === "crescent" || p.technique === "stomp" || p.technique === "sweep"
              ? "sole"
              : "heel",
        },
        target,
        outcome:
          p.at.kind === "person" && p.technique !== "sweep" ? { type: "stop" } : { type: "land" },
        peak: STRIKING_RANGES.kickPeak,
        start: p.spin === true ? "chamber" : "start",
        time: "impact",
        end: "end",
        impact: 0.82,
        // The chamber: the knee bends with its point a thigh's length before
        // the kicking hip joint, at its height. The root is the rig origin on
        // the floor, so the joint's rest place over it lifts the point.
        windup: {
          bend: {
            type: "pole",
            target: {
              type: "offset",
              of: { type: "root" },
              transform: {
                position: AutoMovieEngineVector3.add(
                  context.body.rest[
                    kicking === "left"
                      ? AutoMovieEngineBoneIndex.leftUpperLeg
                      : AutoMovieEngineBoneIndex.rightUpperLeg
                  ]!,
                  { x: 0, y: 0, z: context.body.measure.thigh },
                ),
                rotation: { x: 0, y: 0, z: 0, w: 1 },
              },
            },
          },
        },
      }),
      ...(turn === 0
        ? []
        : [
            AutoMovieMotionHumanStep.shuffle(context, {
              phases,
              travel: { x: 0, y: 0, z: 0 },
              pivot: kicking === "left" ? "right" : "left",
              free: true,
              turn,
              start: "start",
              end: "impact",
            }),
          ]),
      ...(travelled === undefined ? [] : [travelled]),
    ],
    decisive: "impact",
  }), resolved, solved, clock);
}
