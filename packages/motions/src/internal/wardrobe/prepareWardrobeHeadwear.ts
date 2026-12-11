import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDress,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanCustody } from "../../authoring/AutoMovieMotionHumanCustody";
import { defineHumanCuts } from "../action-cuts/defineHumanCuts";
import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { readWardrobeHoldingHand } from "./readWardrobeHoldingHand";

/** Place a held hat or glasses while the free hand steadies the prop. */
export function prepareWardrobeHeadwear(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanDress.IParams>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const { item, prop, hand, manner } = context.params;
  const hat: boolean = item === "hat";
  if (
    hat &&
    AutoMovieMotionHumanFrame.affords(context, {
      prop,
      sites: ["hold", "brace"],
      time: 0,
    })
  )
    return refuseHumanMotion({
      kind: "affordance",
      axis: "prop",
      value: prop,
      reason: "the sidewall grips require a two-hand overhead placement",
      fix: "stage a hat with one hold for this action",
    }, context.offset);
  const held = readWardrobeHoldingHand(context, {
    prop,
    ...(hand === undefined ? {} : { side: hand }),
    axis: "prop",
  });
  if (!held.success) return held;
  const side: AutoMovieHumanSide = held.value;
  const other: AutoMovieHumanSide = side === "left" ? "right" : "left";
  const otherSite: "Left" | "Right" = other === "left" ? "Left" : "Right";
  const worn: IAutoMovieMotionFrameTargetSite = {
    type: "site",
    site: hat ? "crown" : "noseBridge",
  };
  const steadied: IAutoMovieMotionFrameTarget = hat
    ? {
        type: "offset",
        of: { type: "site", site: `temple${otherSite}` },
        transform: {
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 1, z: 0, w: 0 },
        },
      }
    : { type: "site", site: `ear${otherSite}` };
  const measured: ReturnType<ReturnType<typeof AutoMovieMotionHumanReach.prepareMeasure>> = AutoMovieMotionHumanReach.prepareMeasure(context, {
    limb: side === "left" ? "leftArm" : "rightArm",
    side,
    target: worn,
    effector: { type: "held", prop, site: "wear" },
  })(0);
  if (!measured.success) return withContactWarnings(measured, held);
  const reach: number = measured.value.travel;
  type Phase = "approach" | "strokeStart" | "stroke" | "relax";
  const timed: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<Phase, "ready">> =
    AutoMovieMotionHumanPhases.sequenceResult<Phase, "ready">(context, {
      ...(manner === undefined ? {} : { manner }),
      phases: [
        {
          name: "approach",
          length: { type: "transport", reach },
          event: false,
        },
        {
          name: "strokeStart",
          length: AutoMovieMotionHumanPhases.pause("beat"),
        },
        { name: "stroke", length: AutoMovieMotionHumanPhases.pause("brief") },
        { name: "relax", length: { type: "transport", reach } },
      ],
      names: { strokeStart: "ready" },
    });
  if (!timed.success) return withContactWarnings(timed, held, measured);
  const phases: IAutoMovieMotionHumanPhases<Phase | "start" | "end" | "ready"> = timed.value;
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    family: "dress",
    interrupts: defineHumanCuts({
      rows: [
        { target: "stand", window: "fromRelax", blend: "deliberate" },
        { target: "walk", window: "fromRelax", blend: "deliberate" },
      ],
    }),
    overlay: true,
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      AutoMovieMotionHumanCustody.place(context, {
        phases,
        prop,
        side,
        target: {
          type: "wear",
          on: worn,
          ...(hat
            ? {}
            : {
                offset: {
                  position: { x: 0, y: 0, z: 0 },
                  rotation: { x: 1, y: 0, z: 0, w: 0 },
                },
              }),
        },
        via: "wear",
        ...(hat
          ? {
              retreat: AutoMovieMotionHumanDefaults.number(context, {
                key: "place.setback",
              }).value,
            }
          : {
              approach: { x: 0, y: 1, z: 0 },
              freedom: { type: "fixed" },
              retreat: 0,
            }),
        start: "start",
        time: "stroke",
        end: "end",
      }),
      AutoMovieMotionHumanReach.arm(context, {
        phases,
        side: other,
        shape: hat ? "flat" : "point",
        stages: [
          {
            type: "goal",
            goal: {
              effector: {
                type: "hand",
                side: other,
                surface: hat ? "palm" : "indexTip",
              },
              target: steadied,
              align: "contact",
            },
            start: "strokeStart",
            end: "relax",
          },
        ],
        start: "start",
        back: "end",
      }),
    ],
    decisive: "stroke",
  });
  const warnings: readonly IAutoMovieMotionError[] = [...(held.warnings ?? []), ...(measured.warnings ?? []), ...(timed.warnings ?? []), ...(prepared.warnings ?? [])];
  return warnings.length === 0 ? prepared : { ...prepared, warnings };
}
