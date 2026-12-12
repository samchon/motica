import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPose,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanTurnOver,
  IAutoMovieVector3,
} from "@automovie/interface";

import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanPose } from "../../authoring/AutoMovieMotionHumanPose";
import { KEYS } from "./turn-over/KEYS";
import { QUARTER } from "./turn-over/QUARTER";
import { TURNS } from "./turn-over/TURNS";
import { support } from "./turn-over/support";
import { toward } from "./turn-over/toward";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * A turn over's act: the quarter turns' keys over the lying base, resting on
 * the support with the pelvis kept in place, then the position held.
 * Parameter context: The authored position, side, hold, support and manner.
 * Returns: The act.
 * When the hold is negative, the body is not lying, or the support names no
 * lying surface of its prop.
 */
export function turnOver(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanTurnOver>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const p: IAutoMovieMotionHumanTurnOver = context.params;
  const hold: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("hold", p.hold ?? 0, {
    kind: "range", minimum: 0, maximum: null, unit: "s",
  });
  if (!hold.success) return humanValidationFailure(context, hold.errors);
  if (context.entry.base.kind !== "lying")
    return humanValidationFailure(context, [{
      kind: "base",
      axis: "to",
      value: p.to,
      reason: "a body turns over only while lying",
      fix: "lie down first",
    }]);
  const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
  const from: IAutoMovieMotionHumanPose.ILying = AutoMovieMotionHumanPose.lain(
    entry,
  );
  const delta: number = toward(from.turn, TURNS[p.to], p.via ?? "left") - from.turn;
  const quarters: number = Math.max(1, Math.ceil(Math.abs(delta) / 90 - 1e-6));
  const instants: string[] = Array.from(
    { length: quarters - 1 },
    (_: unknown, k: number): string => `quarter${k + 1}`,
  );
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<string>> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      ...(p.manner === undefined ? {} : { manner: p.manner }),
      phases: [
        { name: "turning", length: { type: "range", range: QUARTER } },
        ...instants.map(
          (name: string): IAutoMovieMotionHumanPhases.IPhase<string> => ({
            name,
            length: { type: "range", range: QUARTER },
            event: false,
          }),
        ),
        { name: p.to, length: 0 },
        { name: "settled", length: hold.value, still: true },
      ],
    });
  if (!clock.success) return clock;
  const phases: typeof clock.value = clock.value;
  const surface: ReturnType<typeof support> = support(context, p.on);
  if (!surface.success) return withContactWarnings(surface, clock);
  // Each quarter's key: the entry as it lay, then the side postures turned
  // to on the way, the last exactly at the position named; every key places
  // the pelvis where it lay.
  const target: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> = AutoMovieMotionHumanFrame.prepareAt(context, {
    target: { type: "link", link: "hips" },
  })(0);
  if (!target.success) return withContactWarnings(target, clock);
  const pelvis: IAutoMovieVector3 = target.value.position;
  const keys: IAutoMovieMotionHumanPose.IKey<string>[] = Array.from(
    { length: quarters + 1 },
    (_: unknown, k: number): IAutoMovieMotionHumanPose.IKey<string> => ({
      time: k === 0 ? "turning" : k === quarters ? p.to : instants[k - 1]!,
      lying: { yaw: from.yaw, turn: from.turn + (delta * k) / quarters },
      posture: {
        ...entry,
        root: { x: pelvis.x, y: entry.root.y, z: pelvis.z },
        joints:
          k === 0
            ? entry.joints
            : KEYS[
                (((Math.round(from.turn / 90) + Math.sign(delta) * k) % 4) + 4) %
                  4
              ]!,
        limbs: {},
      },
    }),
  );
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    interrupts: {
      any: [
        { window: { start: "settled", end: 1 }, kind: "inertialize", entry: 0 },
      ],
    },
    phases,
    base: AutoMovieMotionHumanBase.lie(context, { phases }),
    decisive: p.to,
    parts: [
      AutoMovieMotionHumanPose.keysResult(context, {
        phases,
        keys,
        channels: [
          "root",
          "trunk",
          "head",
          "leftLeg",
          "rightLeg",
          "leftArm",
          "rightArm",
        ],
        support: surface.value,
        pivot: "hips",
      }),
    ],
  }), clock);
}
