import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanLimits,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanStretch,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { baseStand } from "../base/baseStand";
import { defineHumanCuts } from "../action-cuts/defineHumanCuts";
import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanLimits } from "../../authoring/AutoMovieMotionHumanLimits";
import { AutoMovieMotionHumanLook } from "../../authoring/AutoMovieMotionHumanLook";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanPose } from "../../authoring/AutoMovieMotionHumanPose";
import { AutoMovieMotionHumanTrunk } from "../../authoring/AutoMovieMotionHumanTrunk";
import { HUMAN_HEAD_NECK } from "../partner-contact/HUMAN_HEAD_NECK";
import { stretchCalf } from "./stretchCalf";
import { stretchSelfContact } from "./stretchSelfContact";
import { stretchYoga } from "./stretchYoga";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/** The stretch's instants. */
type StretchInstant = "start" | "enter" | "reachEnd" | "release" | "end";

/**
 * The joints a standing side bend bends: the lumbar and thoracic joints that
 * `AutoMovieMotionHumanTrunk.lean`'s `spine` share moves (`trunk.share.lumbar`,
 * `trunk.share.thoracic`; the cervical share is 0).
 */
const SPINE: readonly AutoMovieHumanoidBone[] = ["spine", "chest"];

/**
 * A standing static stretch held and released (`IAutoMovieMotionHumanStretch`).
 *
 * The phrase enters over the defaults key `stretch.enter`, holds `hold`
 * seconds (the key `stretch.hold` when absent) and releases over the same
 * entry seconds; the manner scales the moving phases by its tempo and the hold
 * by its hold factor. The depth's share of the joint range is the key
 * `stretch.mild` or `stretch.moderate`. `side` names the stretched side, so a
 * side bend leans away from it.
 *
 * - `neckSide`: the head rolls toward the other shoulder by the share of the
 *   cervical chain's lateral range, the neck and head each within its own.
 * - `overheadSide`: both arms rise overhead to the shoulder flexion
 *   `stretch.overheadShoulder` with the elbows at `stretch.overheadElbow`, the
 *   palms facing in as they hang; the spine bends toward the other side by the
 *   share of its joints' summed lateral range, the feet planted and the arms
 *   riding the chest, since their angles are the shoulders' own.
 * - `calf`: the `side` foot steps back into a split stance and the straight
 *   rear leg leans forward by the share of that ankle's dorsiflexion range
 *   over a bending front knee, the heel down (`stretchCalf`).
 * - `warriorOne`, `warriorTwo` and `triangle`: the other foot steps back into
 *   a split stance in front of the `side` leg and lands turned out, and the
 *   body takes the yoga pose as deep as the share of each joint's range
 *   allows (`stretchYoga`), reading the overhead arms of `warriorOne` from
 *   `stretch.overheadShoulder` and `stretch.overheadElbow`.
 *
 * Parameter context: The standing entry and the stretch.
 * Returns: The prepared stretch, with `enter`, `reachEnd` and `release`.
 * Refuses `parameter` on a negative `hold`, and as the commands refuse.
 */
export function stretch(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanStretch.IParams>,
): ReturnType<typeof stretchSelfContact> {
  const { kind, manner }: typeof context.params = context.params;
  const side: AutoMovieHumanSide = context.params.side ?? "right";
  const toward: AutoMovieHumanSide = side === "right" ? "left" : "right";
  const uses: IAutoMovieMotionHumanDefault.IUse[] = [];
  function read(key: IAutoMovieMotionHumanDefault.INumericValue["key"]): number {
    const numbered: IAutoMovieMotionHumanDefault.INumbered =
      AutoMovieMotionHumanDefaults.number(context, { key });
    uses.push(numbered.use);
    return numbered.value;
  }
  const enter: number = read("stretch.enter");
  const held: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("hold", context.params.hold ?? read("stretch.hold"), {
    kind: "range", minimum: 0, maximum: null, unit: "s",
  });
  if (!held.success) return held;
  const hold: number = held.value;
  const share: number = read(
    context.params.depth === "mild" ? "stretch.mild" : "stretch.moderate",
  );
  if (kind === "crossBody" || kind === "quadriceps" || kind === "tree")
    return stretchSelfContact(context, { kind, side, enter, hold, share, uses });
  if (kind === "calf") return stretchCalf(context, { enter, hold, share, uses });
  if (kind === "warriorOne" || kind === "warriorTwo" || kind === "triangle")
    return stretchYoga(context, { kind, enter, hold, share, read, uses });
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<StretchInstant>> =
    AutoMovieMotionHumanPhases.sequenceResult<StretchInstant>(context, {
      ...(manner === undefined ? {} : { manner }),
      phases: [
        { name: "enter", length: enter },
        { name: "reachEnd", length: hold, still: true },
        { name: "release", length: enter },
      ],
    });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<StretchInstant> = clock.value;
  const rise: number = phases.time("reachEnd") - phases.time("start");
  const fall: number = phases.end - phases.time("release");
  const limits: IAutoMovieMotionHumanLimits = AutoMovieMotionHumanLimits.of(
    context,
  );
  // A side bend toward the right is a positive abduction of each cervical and
  // spinal joint (+Z, negative toward the left), so its room is the range's
  // maximum; toward the left, the negated minimum.
  function lateral(bone: AutoMovieHumanoidBone): number | undefined {
    const range: IAutoMovieMotionHumanLimits.IRange | undefined =
      limits.joints[bone]?.abduction;
    // A joint the body leaves free has no measured range: it neither bounds a
    // shared roll nor adds a share of its own.
    if (range === undefined) return undefined;
    const room: number = toward === "right" ? range.maximum : -range.minimum;
    return Number.isFinite(room) ? Math.max(0, room) : undefined;
  }
  const base: ReturnType<typeof baseStand> = baseStand(context, { phases });
  if (!base.success) return withContactWarnings(base, clock);
  const parts: IAutoMovieMotionHumanAuthoring.IPartOutcome[] =
    kind === "neckSide"
      ? [
          AutoMovieMotionHumanLook.tilt(context, {
            phases,
            start: "start",
            end: "end",
            rise,
            fall,
            // The roll is shared by the neck and the head in fixed shares, so
            // the chain's room is the least the two joints' shares allow.
            roll:
              share *
              Math.min(
                (lateral("neck") ?? Infinity) / HUMAN_HEAD_NECK,
                (lateral("head") ?? Infinity) / (1 - HUMAN_HEAD_NECK),
              ),
            toward,
          }),
        ]
      : overhead();
  function overhead(): IAutoMovieMotionHumanAuthoring.IPartOutcome[] {
    const lean: ReturnType<typeof AutoMovieMotionHumanTrunk.lean<StretchInstant>> = AutoMovieMotionHumanTrunk.lean(
      context,
      {
        phases,
        start: "start",
        end: "end",
        rise,
        fall,
        toward: { type: "heading", azimuth: toward === "left" ? 90 : -90 },
        angle:
          share *
          SPINE.reduce(
            (sum: number, bone: AutoMovieHumanoidBone): number =>
              sum + (lateral(bone) ?? 0),
            0,
          ),
        share: "spine",
      },
    );
    if (!lean.success) return [lean];
    // The arms rise by their own clinical angles, so they ride the chest the
    // lean bends: each joint adds what the entry posture leaves to its target.
    const shoulder: number = read("stretch.overheadShoulder");
    const elbow: number = read("stretch.overheadElbow");
    const entry: IAutoMovieMotionHumanPosture["joints"] =
      context.entry.posture.joints;
    function from(bone: AutoMovieHumanoidBone, target: number): number {
      return target - (entry[bone]?.[0] ?? 0);
    }
    return [
      lean,
      AutoMovieMotionHumanPose.add(context, {
        phases,
        start: "start",
        end: "end",
        rise,
        fall,
        angles: {
          leftUpperArm: [from("leftUpperArm", shoulder), 0, 0],
          rightUpperArm: [from("rightUpperArm", shoulder), 0, 0],
          leftLowerArm: [from("leftLowerArm", elbow), 0, 0],
          rightLowerArm: [from("rightLowerArm", elbow), 0, 0],
        },
      }),
    ];
  }
  return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    interrupts: defineHumanCuts({
      rows: [{ target: "any", window: "anytime", blend: "smooth" }],
    }),
    phases,
    base: withContactWarnings({ ...base, value: { ...base.value, defaults: [...base.value.defaults, ...uses] } }, clock),
    parts,
  });
}
