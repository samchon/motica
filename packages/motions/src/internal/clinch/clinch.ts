import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionFrameTargetSurfacePatch,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanClinch,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanDominance } from "../../authoring/AutoMovieMotionHumanDominance";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanGrip } from "../../authoring/AutoMovieMotionHumanGrip";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareHumanSupportedAction } from "../base/prepareHumanSupportedAction";
import { regions } from "../phase-clock/clinch/regions";
import { headlockRegions } from "./headlockRegions";

/**
 * Take a clinch grip on a partner and hold it (`IAutoMovieMotionHumanClinch`):
 * each hand reaches its region of the partner in the aimed movement time to a
 * grip's width, closes on it at `ready`, holds `hold` seconds and lets go at
 * `relax`; with `under` the hips sink over the planted feet until the fulcrum
 * stands at the height of the partner's region on it.
 */
export function clinch(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanClinch.IParams>,
): ReturnType<typeof prepareHumanSupportedAction> {
  const p: IAutoMovieMotionHumanClinch.IParams = context.params;
  const grip: IAutoMovieMotionHumanClinch.Grip = p.grip ?? "plum";
  const collar: AutoMovieHumanSide = AutoMovieMotionHumanDominance.hand(
    context,
    p.hand,
  );
  const table: IAutoMovieMotionHumanClinch.IRegionsResult =
    grip === "headlock" ? headlockRegions(collar) : regions(grip, collar);
  const site = (side: AutoMovieHumanSide): IAutoMovieMotionFrameTargetSite => ({
    type: "site",
    entity: p.partner,
    site: table[side].region,
  });
  // The plum's palms lie either side of the nape, a share of the partner's
  // half shoulder width toward its left; the nape faces backward, so its
  // tangent plane's `out` runs toward the partner's right.
  const half: number = context.performer(
    p.partner,
  ).body.measure.shoulderHalfWidth;
  const offset = (side: AutoMovieHumanSide): IAutoMovieMotionFrameTargetSurfacePatch.IOffset => ({
    type: "offset",
    up: 0,
    out: -table[side].across * half,
  });
  // The approach is the farther hand's aimed movement to a grip's width on a
  // body; the hold the author's, or the defaults table's.
  const width: IAutoMovieMotionHumanDefault.INumbered = AutoMovieMotionHumanDefaults.number(
    context,
    { key: "grip.width.body" },
  );
  const hold: { value: number; use?: IAutoMovieMotionHumanDefault.IUse } =
    p.hold === undefined
      ? AutoMovieMotionHumanDefaults.number(context, { key: "clinch.hold" })
      : { value: p.hold };
  const warnings: IAutoMovieMotionError[] = [];
  let reach: number = 0;
  for (const side of ["left", "right"] as const) {
    const target: ReturnType<typeof AutoMovieMotionHumanFrame.surfacePatch> =
      table[side].across === 0
        ? { success: true, value: site(side) }
        : AutoMovieMotionHumanFrame.surfacePatch(context, { of: site(side), placement: offset(side) });
    warnings.push(...(target.warnings ?? []));
    if (!target.success) return { ...target, warnings };
    const distance: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareDistance>> =
      AutoMovieMotionHumanFrame.prepareDistance(context, {
        from: { type: "link", link: `${side}Hand` },
        to: target.value,
      })(0);
    warnings.push(...(distance.warnings ?? []));
    if (!distance.success) return { ...distance, warnings };
    reach = Math.max(reach, distance.value);
  }
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"approach" | "ready" | "relax">> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      ...(p.manner === undefined ? {} : { manner: p.manner }),
      phases: [
        {
          name: "approach",
          length: { type: "aimed", reach, target: width.value },
          event: false,
        },
        { name: "ready", length: hold.value, still: true },
        { name: "relax", length: { type: "aimed", reach, target: width.value } },
      ],
    });
  if (!clock.success) return withContactWarnings(clock, { warnings });
  const phases: typeof clock.value = clock.value;
  const support: Parameters<typeof prepareHumanSupportedAction>[2] = p.under === undefined
    ? { success: true as const, value: AutoMovieMotionHumanBase.entered(context, { phases }) }
    : sunk(context, phases, p.partner, p.under);
  return prepareHumanSupportedAction(context, phases, withContactWarnings(support, { warnings }, clock), (base: IAutoMovieMotionHumanPreparedPart): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> => {
  const hands = (["left", "right"] as const).map(
    (side: AutoMovieHumanSide) =>
      AutoMovieMotionHumanGrip.on(context, {
        phases,
        side,
        target: site(side),
        ...(table[side].across === 0 ? {} : { offset: offset(side) }),
        time: "ready",
        release: "relax",
        back: "end",
      }),
  );
  return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    // A held clinch goes into a knee; once the hands let go, into anything.
    interrupts: {
      knee: [{ window: { start: "ready", end: 1 }, kind: "inertialize", entry: 0, blend: 0.15 }],
      any: [{ window: { start: "relax", end: 1 }, kind: "inertialize", entry: 0 }],
    },
    phases,
    base,
    parts: [
      ...hands,
      prepareHumanPart({
        defaults: [width.use, ...(hold.use === undefined ? [] : [hold.use])],
      }),
    ],
    decisive: "ready",
  });
  });
}

/**
 * A throw's entry (tsukuri): the hips sink over the planted feet through the
 * approach until this body's fulcrum stands at the height the partner's region
 * on it has at `ready`, hold there and rise through the release. None when the
 * fulcrum already stands at or below it.
 */
function sunk(
  context: IAutoMovieMotionHumanActionContext,
  phases: IAutoMovieMotionHumanPhases<"start" | "approach" | "ready" | "relax" | "end">,
  partner: string,
  under: IAutoMovieMotionHumanClinch.IParamsUnder,
): ReturnType<typeof AutoMovieMotionHumanBase.footwork> {
  const fulcrumFrame: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> = AutoMovieMotionHumanFrame.prepareAt(context, {
    target: { type: "site", site: under.fulcrum },
  })(0);
  if (!fulcrumFrame.success) return fulcrumFrame;
  const fulcrum: number = fulcrumFrame.value.position.y;
  const onFrame: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> = AutoMovieMotionHumanFrame.prepareAt(context, {
    target: { type: "site", entity: partner, site: under.on },
  })(phases.time("ready"));
  if (!onFrame.success) return withContactWarnings(onFrame, fulcrumFrame);
  const on: number = onFrame.value.position.y;
  const depth: number = fulcrum - on;
  return withContactWarnings(depth <= 0
    ? { success: true, value: AutoMovieMotionHumanBase.entered(context, { phases }) }
    : AutoMovieMotionHumanBase.footwork(context, {
        phases,
        start: "start",
        end: "end",
        steps: [],
        sink: [
          { time: "ready", depth },
          { time: "relax", depth },
        ],
      }), fulcrumFrame, onFrame);
}
