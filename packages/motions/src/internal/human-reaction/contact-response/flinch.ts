import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFlinch,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanTrunk,
  IAutoMovieMotionHumanVariation,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
} from "../../../authoring/AutoMovieMotionHumanAuthoring";
import {
  AutoMovieMotionHumanBase,
} from "../../../authoring/AutoMovieMotionHumanBase";
import { defineHumanCuts } from "../../action-cuts/defineHumanCuts";
import {
  AutoMovieMotionHumanFrame,
} from "../../../authoring/AutoMovieMotionHumanFrame";
import {
  AutoMovieMotionHumanHand,
} from "../../../authoring/AutoMovieMotionHumanHand";
import {
  AutoMovieMotionHumanLimits,
} from "../../../authoring/AutoMovieMotionHumanLimits";
import {
  AutoMovieMotionHumanPhases,
} from "../../../authoring/AutoMovieMotionHumanPhases";
import {
  AutoMovieMotionHumanPose,
} from "../../../authoring/AutoMovieMotionHumanPose";
import {
  AutoMovieMotionHumanReach,
} from "../../../authoring/AutoMovieMotionHumanReach";
import {
  AutoMovieMotionHumanTrunk,
} from "../../../authoring/AutoMovieMotionHumanTrunk";
import {
  AutoMovieMotionHumanVariation,
} from "../../../authoring/AutoMovieMotionHumanVariation";
import { prepareHumanPart } from "../../action-preparation/prepareHumanPart";
import type { ContactResponseInstant } from "./ContactResponseInstant";
import { DUCK } from "./flinch/DUCK";
import { LEAN } from "./flinch/LEAN";
import { RETURN } from "./flinch/RETURN";
import { RISE } from "./flinch/RISE";
import { SHIFT } from "./flinch/SHIFT";
import { admitHumanNumericRange } from "../../human-refusal-diagnostics/admitHumanNumericRange";

import { withContactWarnings } from "../../partner-contact/withContactWarnings";

/**
 * A flinch's act: the reflex rise to the stroke and the return.
 *
 * The trunk tilts and the hips carry away from the threat, the neck ducks, and
 * each free hand closes into a fist with its palm before the face; a hand that
 * holds a prop keeps its grip and its arm. Every part is back by the end.
 *
 * @param context The authored threat, intensity and manner.
 * @returns The prepared reflex or the findings from its intensity, timing or cover.
 */
export function flinch(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanFlinch.IParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const p: IAutoMovieMotionHumanFlinch.IParams = context.params;
  const strength: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(
    "intensity", p.intensity ?? p.manner?.intensity ?? 1,
    { kind: "range", minimum: 0, maximum: 1, unit: "", open: "minimum" },
  );
  if (!strength.success) return strength;
  const intensity: number = strength.value;
  const timed: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<
    Exclude<ContactResponseInstant, "start" | "end">
  >> = AutoMovieMotionHumanPhases.sequenceResult(context, {
      ...(p.manner === undefined ? {} : { manner: p.manner }),
      phases: [
        {
          name: "strokeStart",
          length: { type: "range", range: RISE },
          fixed: true,
        },
        { name: "stroke", length: 0 },
        { name: "relax", length: { type: "range", range: RETURN } },
      ],
    });
  if (!timed.success) return withContactWarnings(timed, strength);
  const phases: IAutoMovieMotionHumanPhases<ContactResponseInstant> = timed.value;
  // The sizes, each read at the performer's skill with their style and this
  // flinch's scatter.
  const lean: IAutoMovieMotionHumanVariation.IQuantified =
    AutoMovieMotionHumanVariation.quantity(context, { range: LEAN });
  const shift: IAutoMovieMotionHumanVariation.IQuantified =
    AutoMovieMotionHumanVariation.quantity(context, { range: SHIFT });
  const duck: IAutoMovieMotionHumanVariation.IQuantified =
    AutoMovieMotionHumanVariation.quantity(context, { range: DUCK });
  const window = {
    start: "start",
    end: "end",
    rise: phases.time("stroke"),
    fall: phases.time("end") - phases.time("relax"),
  } as const;
  const target: ReturnType<typeof AutoMovieMotionHumanFrame.of> | undefined = p.target === undefined
    ? undefined : AutoMovieMotionHumanFrame.of(context, { target: p.target });
  if (target?.success === false) return withContactWarnings(target, strength, timed);
  const toward: IAutoMovieMotionHumanTrunk.IToward =
    target === undefined
      ? { type: "heading", azimuth: 180 }
      : {
          type: "target",
          target: target.value,
          away: true,
        };
  const neck: number =
    AutoMovieMotionHumanLimits.of(context).joints.neck?.flexion.maximum ?? 0;
  // A hand holding a prop keeps it: only a free hand rises to the face.
  const free: readonly AutoMovieHumanSide[] = (["left", "right"] as const).filter(
    (side: AutoMovieHumanSide): boolean => context.entry.holds[side] === undefined,
  );
  // A palm before the face, a forearm's radius and half a hand off its skin,
  // on the arm's own side of it.
  const off: number = context.body.measure.hand * 0.5;
  function cover(side: AutoMovieHumanSide): ReturnType<typeof AutoMovieMotionHumanReach.arm> {
    return AutoMovieMotionHumanReach.arm(context, {
      phases,
      side,
      start: "start",
      back: "end",
      stages: [
        {
          type: "goal",
          start: "stroke",
          end: "relax",
          goal: {
            effector: { type: "hand", side, surface: "palm" },
            target: {
              type: "offset",
              of: { type: "site", site: "face" },
              transform: {
                position: {
                  x: side === "left" ? off : -off,
                  y: context.body.measure.forearmRadius + off,
                  z: 0,
                },
                rotation: { x: 0, y: 0, z: 0, w: 1 },
              },
            },
            align: "contact",
            track: "live",
          },
        },
      ],
    });
  }
  function closed(side: AutoMovieHumanSide): IAutoMovieMotionHumanPreparedPart {
    return AutoMovieMotionHumanHand.shape(context, {
      phases,
      side,
      shape: "fist",
      start: "start",
      end: "end",
    });
  }
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    interrupts: defineHumanCuts({
      rows: [
        { target: "guard", window: "fromStroke", blend: "smooth" },
        { target: "defend", window: "fromStroke", blend: "quick" },
        { target: "stagger", window: "anytime", blend: "reflex" },
        { target: "knockdown", window: "anytime", blend: "reflex" },
        { target: "borne", window: "anytime", blend: "reflex" },
      ],
    }),
    accepts: defineHumanCuts({
      rows: [{ target: "any", window: "anytime", blend: "reflex" }],
    }),
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    decisive: "stroke",
    parts: [
      AutoMovieMotionHumanTrunk.lean(context, {
        phases,
        ...window,
        toward,
        angle: lean.value * intensity,
        share: "hips",
        shift: shift.value * context.body.measure.stature * intensity,
      }),
      AutoMovieMotionHumanPose.add(context, {
        phases,
        ...window,
        angles: { neck: [duck.value * neck * intensity, 0, 0] },
      }),
      prepareHumanPart({
        variations: [lean.use, shift.use, duck.use],
      }),
      ...free.map(cover),
      ...free.map(closed),
    ],
  }), strength, timed, target);
}
