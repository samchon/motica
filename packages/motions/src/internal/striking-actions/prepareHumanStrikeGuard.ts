import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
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
  AutoMovieMotionHumanFrame,
} from "../../authoring/AutoMovieMotionHumanFrame";
import {
  AutoMovieMotionHumanGuard,
} from "../../authoring/AutoMovieMotionHumanGuard";
import {
  AutoMovieMotionHumanHand,
} from "../../authoring/AutoMovieMotionHumanHand";
import {
  AutoMovieMotionHumanPhases,
} from "../../authoring/AutoMovieMotionHumanPhases";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { GUARD_FORM } from "./prepare-human-strike-guard/GUARD_FORM";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/** Takes the stance, then holds its guard through the authored window. */
export function prepareHumanStrikeGuard(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanGuard.IParams>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const p: IAutoMovieMotionHumanGuard.IParams = context.params;
  const window: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("duration", p.duration ?? 1, {
    kind: "range", minimum: GUARD_FORM, maximum: null, unit: "s",
  });
  if (!window.success) return window;
  const duration: number = window.value;
  const lead: AutoMovieHumanSide | undefined =
    p.stance === undefined
      ? undefined
      : p.stance === "orthodox"
        ? "left"
        : "right";
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"form" | "set">> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      ...(p.manner === undefined ? {} : { manner: p.manner }),
      phases: [
        { name: "form", length: GUARD_FORM, event: false },
        {
          name: "set",
          length: AutoMovieMotionHumanPhases.fit(duration, GUARD_FORM).remaining,
        },
      ],
    });
  if (!clock.success) return clock;
  const phases: typeof clock.value = clock.value;
  const facing: ReturnType<typeof AutoMovieMotionHumanFrame.of> | undefined =
    p.facing === undefined ? undefined : AutoMovieMotionHumanFrame.of(context, { target: p.facing });
  if (facing?.success === false) return withContactWarnings(facing, clock);
  const prepared: ReturnType<typeof AutoMovieMotionHumanGuard.take<"form" | "set" | "start" | "end">> = AutoMovieMotionHumanGuard.take(context, {
      phases,
      start: "start",
      end: "set",
      ...(lead === undefined ? {} : { lead }),
      ...(facing === undefined ? {} : { facing: facing.value }),
    });
  if (!prepared.success) {
    if (prepared.value === null) return withContactWarnings({ ...prepared, value: null }, clock, facing);
    const available: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"form">> = AutoMovieMotionHumanPhases.sequenceResult<"form">(context, {
      phases: [{ name: "form", length: prepared.value.end, fixed: true, event: false }],
    });
    if (!available.success) return withContactWarnings({ ...available, errors: [...prepared.errors, ...available.errors] }, clock, facing, prepared);
    const prefix: IAutoMovieMotionHumanPhases<"form" | "start" | "end"> = { ...available.value, events: (): [] => [] };
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases: prefix,
      base: AutoMovieMotionHumanBase.entered(context, { phases: prefix }),
      parts: [withContactWarnings(prepared, clock, facing, available)],
    });
  }
  const stance: typeof prepared.value = prepared.value;
  return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    interrupts: defineHumanCuts({
      rows: [
        { target: "guard", window: "anytime", blend: 0.15 },
        { target: "punch", window: "anytime", blend: 0.1 },
        { target: "kick", window: "anytime", blend: 0.1 },
        { target: "defend", window: "anytime", blend: 0.1 },
        { target: "step", window: "anytime", blend: 0.1 },
        { target: "knee", window: "anytime", blend: 0.1 },
        { target: "closeStrike", window: "anytime", blend: 0.1 },
        { target: "footStrike", window: "anytime", blend: 0.1 },
      ],
    }),
    family: "guard",
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      withContactWarnings(prepared, clock, facing),
      AutoMovieMotionHumanGuard.hold(
        AutoMovieMotionHumanAuthoring.over(context, [stance]),
        {
          phases,
          start: "start",
          ready: "set",
          end: "end",
          ...(lead === undefined ? {} : { lead }),
          ...(p.style === undefined ? {} : { style: p.style }),
        },
      ),
      AutoMovieMotionHumanHand.shape(context, {
        phases,
        side: "left",
        shape: "fist",
        start: "start",
      }),
      AutoMovieMotionHumanHand.shape(context, {
        phases,
        side: "right",
        shape: "fist",
        start: "start",
      }),
    ],
  });
}
