import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanTipHat,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanGrip } from "../../authoring/AutoMovieMotionHumanGrip";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { requireHatHand } from "./requireHatHand";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Lift a stiff hat briefly by its brim and set it back on the head (Emily
 * Post, _Etiquette_, 1922, "Lifting the Hat",
 * https://www.gutenberg.org/ebooks/14314). The free hand takes the hat by its
 * declared precision brim grip `hold` (`AutoMovieMotionHumanGrip.on`), lifts it
 * straight up a third of the head's radius clear of the crown, and lays it
 * back where it sat, worn on the head again from there (the grip's `place`, a
 * wear at the hat's own seated offset on the head); the arm then returns.
 * The reach is aimed at the brim's width; the lift and the reseat each take
 * the free-space movement time of the lift's height, and the hand lets go as
 * the hat is seated.
 *
 * Events: `strokeStart` as the grip closes, `stroke` at the lift's top,
 * `strokeEnd` and `relax` as the hat is seated and the hand lets go; `stroke`
 * is decisive.
 *
 * Refusals: `affordance` on `hand` for a hand that already holds a prop;
 * `affordance` on `prop` for a hat not worn on this performer's head; the
 * grip's refusals of a missing brim grip and a brim out of reach.
 */
export function tipHat(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanTipHat>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const params: IAutoMovieMotionHumanTipHat = context.params;
  const side: AutoMovieHumanSide = params.hand ?? "right";
  const admitted = requireHatHand(
    side,
    side === "left" ? context.entry.holds.left : context.entry.holds.right,
  );
  if (!admitted.success) return admitted;
  const reader: IAutoMovieMotionHumanPropReader = context.prop(params.prop);
  const worn: IAutoMovieMotionHumanProp["worn"] = reader.prop.worn;
  if (worn?.subject !== context.subject || worn.bone !== "head")
    return refuseHumanMotion({
      kind: "affordance",
      axis: "prop",
      value: params.prop,
      reason: `${params.prop} is not worn on this performer's head`,
      fix: "stage the hat worn on the performer's head",
    }, context.offset);
  const brim: IAutoMovieMotionFrameTargetSite = {
    type: "site",
    entity: params.prop,
    site: "hold",
  };
  // Where the hat sits as the action enters, and that pose lifted straight up
  // a third of the head's radius.
  const lift: number = context.body.measure.headRadius / 3;
  const opening: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> = AutoMovieMotionHumanFrame.prepareAt(context, {
    target: { type: "root", entity: params.prop },
  })(0);
  if (!opening.success) return withContactWarnings(opening, admitted);
  const seated: IAutoMovieMotionFrameTarget = { type: "world", transform: opening.value };
  const lifted: IAutoMovieMotionFrameTarget = {
    type: "offset",
    of: seated,
    axes: "world",
    transform: {
      position: { x: 0, y: lift, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    },
  };
  const measured: ReturnType<ReturnType<typeof AutoMovieMotionHumanReach.prepareMeasure>> = AutoMovieMotionHumanReach.prepareMeasure(context, {
    limb: side === "left" ? "leftArm" : "rightArm",
    side,
    target: brim,
  })(0);
  if (!measured.success) return withContactWarnings(measured, admitted, opening);
  const reach: number = measured.value.travel;
  const width: ReturnType<typeof AutoMovieMotionHumanGrip.width> = AutoMovieMotionHumanGrip.width(context, {
    target: brim,
    side,
  });
  const warnings: readonly IAutoMovieMotionError[] = [
    ...(admitted.warnings ?? []),
    ...(opening.warnings ?? []), ...(measured.warnings ?? []), ...(width.warnings ?? []),
  ];
  const findings: { warnings?: typeof warnings } = warnings.length === 0 ? {} : { warnings };
  if (!width.success) return { ...width, ...findings };
  const timed: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<string, string>> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        {
          name: "approach",
          length: { type: "aimed", reach, target: width.value },
          event: false,
        },
        // The lift and the reseat each take the free-space movement time of
        // the lift's height, varied by the performer through the phases.
        { name: "strokeStart", length: { type: "transport", reach: lift } },
        { name: "stroke", length: { type: "transport", reach: lift } },
        { name: "relax", length: { type: "transport", reach } },
      ],
      names: { relax: "strokeEnd" },
    });
  if (!timed.success) return withContactWarnings(timed, admitted, opening, measured, width);
  const phases: IAutoMovieMotionHumanPhases<string> = timed.value;
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    family: "tipHat",
    interrupts: {
      stand: [
        {
          window: { start: "relax", end: 1 },
          kind: "inertialize",
          entry: 0,
          blend: 0.3,
        },
      ],
      walk: [
        {
          window: { start: "relax", end: 1 },
          kind: "inertialize",
          entry: 0,
          blend: 0.3,
        },
      ],
    },
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      AutoMovieMotionHumanGrip.on(context, {
        phases,
        target: brim,
        side,
        time: "strokeStart",
        stages: [
          {
            type: "goal",
            goal: {
              effector: { type: "held", prop: params.prop },
              target: lifted,
            },
            start: "stroke",
          },
        ],
        // The reseat is the grip's place, laid on the head at the release.
        release: "relax",
        back: "end",
        place: {
          target: {
            type: "wear",
            on: { type: "link", link: "head" },
            offset: worn.offset,
          },
        },
      }),
    ],
    decisive: "stroke",
  });
  return withContactWarnings(prepared, { warnings }, timed);
}
