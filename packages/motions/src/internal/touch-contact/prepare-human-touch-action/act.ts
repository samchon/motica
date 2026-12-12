import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  AutoMovieHumanoidRegion,
  IAutoMovieAffordance,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanArmCarry,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanEffector,
  IAutoMovieMotionHumanEffectorGoal,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanReach,
  IAutoMovieMotionHumanRepeat,
  IAutoMovieMotionHumanTouch,
  IAutoMovieMotionHumanTouchEffector,
  IAutoMovieMotionHumanTouchForm,
  IAutoMovieMotionHumanTouchSiteSite,
  IAutoMovieMotionHumanVariation,
  IAutoMovieMotionTarget,
  IAutoMovieMotionTargetPerson,
  IAutoMovieMotionTargetProp,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBalance } from "../../../authoring/AutoMovieMotionHumanBalance";
import { AutoMovieMotionHumanBase } from "../../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanDominance } from "../../../authoring/AutoMovieMotionHumanDominance";
import { AutoMovieMotionHumanFrame } from "../../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanPhases } from "../../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanReach } from "../../../authoring/AutoMovieMotionHumanReach";
import { AutoMovieMotionHumanRepeat } from "../../../authoring/AutoMovieMotionHumanRepeat";
import { IDENTITY } from "../../reference-frames/IDENTITY";
import { reportHumanVariations } from "../../seeded-variation/reportHumanVariations";
import { HUMAN_TOUCH_EFFECTORS } from "../HUMAN_TOUCH_EFFECTORS";
import { HUMAN_TOUCH_REACH_SHARE } from "../HUMAN_TOUCH_REACH_SHARE";
import { admitHumanTouchSite } from "../admitHumanTouchSite";
import { FORMS } from "./FORMS";
import type { ICarried } from "./ICarried";
import type { IForm } from "./IForm";
import type { TouchInstant } from "./TouchInstant";
import { drawn } from "./drawn";
import { gripped } from "./gripped";
import { prepareSitedFrame } from "./prepareSitedFrame";
import { presented } from "./presented";
import { restsOf } from "./restsOf";
import { readHumanPropBinding } from "../../human-performance-reading/readHumanPropBinding";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";

/**
 * The touch's act: the phases, the entered base and the touching arms.
 * Parameter context: The action's context.
 * Parameter duration: Each repetition's length, seconds; paced by the
 * repetition owner when absent.
 * Returns: The act.
 */
export function act(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanTouch.IParams>,
  duration: number | undefined,
): IAutoMovieResult<IAutoMovieMotionHumanAuthoring.IPrepareResult, IAutoMovieMotionError, null> {
  const p: IAutoMovieMotionHumanTouch.IParams = context.params;
  if (
    p.tracking !== undefined &&
    (p.target.kind !== "prop" || p.other !== undefined || p.prop !== undefined)
  )
    return refuseHumanMotion({
      kind: "parameter",
      axis: "tracking",
      value: p.tracking,
      reason: "an observed touch follows a prop with one bare hand",
      fix: "name a prop target and one bare hand or omit tracking",
    }, context.offset);
  if (p.clear !== undefined && p.clear <= 0)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "clear",
      value: p.clear,
      reason: "a staged miss passes the region a positive distance off it",
      fix: "give clear in hand lengths above 0, or omit it for a touch that lands",
    }, context.offset);
  const kind: IAutoMovieMotionHumanTouchForm.Kind = p.kind ?? "pat";
  // The kind's stroke on the region, in hand lengths (the touch form table).
  const form: IForm = FORMS[kind];
  const still: boolean = form.still;
  const count: number = p.count ?? (kind === "stroke" || still ? 1 : 3);
  // The authored hold, or the performer's own when the author gives none.
  const dwell: IAutoMovieMotionHumanVariation.IQuantified | { value: number } =
    p.hold === undefined ? drawn(context, kind, "hold", still ? 1.2 : 0.4) : { value: p.hold };
  const hold: number = dwell.value;
  if (!Number.isInteger(count) || count < 1)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "count",
      value: count,
      reason: "a touch repeats its stroke a whole number of times",
      fix: "give a whole count of 1 or more",
    }, context.offset);
  if (hold < 0)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "hold",
      value: hold,
      reason: "a touch cannot dwell a negative time",
      fix: "give a hold of 0 s or more",
    }, context.offset);
  const placement: IAutoMovieMotionHumanTouchSiteSite | undefined =
    p.site === undefined ? undefined : admitHumanTouchSite(p.site);
  const targetReader: ReturnType<typeof prepareSitedFrame> = prepareSitedFrame(context, placement);
  if (!targetReader.success) return targetReader;
  const prepareTarget: typeof targetReader.value = targetReader.value;
  const heldSide: AutoMovieHumanSide | undefined =
    p.prop === undefined
      ? undefined
      : context.entry.holds.left === p.prop && context.entry.holds.right !== p.prop
        ? "left"
        : "right";
  // A region on one of the performer's own arms is touched by the other hand:
  // no hand reaches its own forearm or back.
  const ownRegion: AutoMovieHumanoidRegion | undefined =
    p.target.kind === "self" ||
    (p.target.kind === "person" && p.target.subject === context.subject)
      ? p.target.region
      : undefined;
  const ownBone: AutoMovieHumanoidBone | undefined =
    ownRegion === undefined
      ? undefined
      : context.body.surfaces.regions[ownRegion].bone;
  const ownArm: AutoMovieHumanSide | undefined =
    ownBone === undefined || !/(UpperArm|LowerArm|Hand|Thumb|Index|Middle|Ring|Little)/.test(ownBone)
      ? undefined
      : ownBone.startsWith("left")
        ? "left"
        : ownBone.startsWith("right")
          ? "right"
          : undefined;
  const freeHand: AutoMovieHumanSide | undefined =
    ownArm === undefined ? undefined : ownArm === "left" ? "right" : "left";
  // A median region of one's own (the forehead, the belly, the nape) is
  // touched by the dominant hand, which performs a one-handed act that names
  // no hand.
  const median: AutoMovieHumanSide | undefined =
    ownRegion === undefined ||
    /(Left|Right)$/.test(ownRegion) ||
    /^(left|right)/.test(ownBone!)
      ? undefined
      : AutoMovieMotionHumanDominance.hand(context);
  if (freeHand !== undefined && (p.hand ?? heldSide) === ownArm)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "hand",
      value: ownArm,
      reason: `the ${ownArm} hand cannot touch the ${ownRegion} on its own arm`,
      fix: `touch it with the ${freeHand} hand, or omit hand`,
    }, context.offset);
  const named: AutoMovieHumanSide | undefined =
    p.hand ?? heldSide ?? freeHand ?? median;
  const primary: ReturnType<typeof prepareTarget> = prepareTarget(named ?? "right");
  if (!primary.success) return withContactWarnings(primary, targetReader);
  const probeTarget: IAutoMovieMotionFrameTarget = primary.value;
  const used: IAutoMovieMotionHumanTouchEffector.IEffector =
    HUMAN_TOUCH_EFFECTORS[p.effector ?? "palm"];
  const partner: IAutoMovieMotionTargetPerson | undefined =
    p.target.kind === "person" && p.target.subject !== context.subject
      ? p.target
      : undefined;
  const partnerContact: boolean =
    partner !== undefined &&
    p.prop === undefined &&
    p.other === undefined &&
    p.clear === undefined;
  const probe: IAutoMovieMotionHumanEffectorGoal = {
    effector: { type: "hand", side: "right", surface: used.surface },
    target: probeTarget,
    ...(partnerContact ? { align: "contact" } : {}),
  };
  const alternate: ReturnType<typeof prepareTarget> | undefined =
    named === undefined && placement?.type === "reach"
      ? prepareTarget("left")
      : undefined;
  if (alternate?.success === false) return withContactWarnings(alternate, targetReader, primary);
  const leftTarget: IAutoMovieMotionFrameTarget | undefined = alternate?.value;
  // A close partner is an obstacle along the approach and withdrawal.
  // Start from the shoulder with more room to the contact site.
  const compare: boolean = partnerContact && named === undefined;
  const left: ReturnType<ReturnType<typeof AutoMovieMotionHumanReach.prepareMeasure>> | undefined =
    compare ? AutoMovieMotionHumanReach.prepareMeasure(context, {
      limb: "leftArm",
      side: "left",
      target: leftTarget ?? probeTarget,
      effector: { type: "hand", side: "left", surface: used.surface },
    })(0) : undefined;
  const right: typeof left = compare ? AutoMovieMotionHumanReach.prepareMeasure(context, {
    limb: "rightArm",
    side: "right",
    target: probeTarget,
    effector: probe.effector,
  })(0) : undefined;
  const sites: readonly (Pick<IAutoMovieResult<unknown, IAutoMovieMotionError>, "warnings"> | undefined)[] =
    [targetReader, primary, alternate, left, right];
  if (left?.success === false || right?.success === false)
    return withContactWarnings({
      success: false,
      value: null,
      errors: [...(left?.success === false ? left.errors : []), ...(right?.success === false ? right.errors : [])],
    }, ...sites);
  const partnerReach: Readonly<Record<AutoMovieHumanSide, IAutoMovieMotionHumanReach.IMeasured>> | undefined =
    left !== undefined && right !== undefined ? { left: left.value, right: right.value } : undefined;
  const near: AutoMovieHumanSide | undefined =
    partnerReach === undefined ||
    partnerReach.left.slack === partnerReach.right.slack
      ? undefined
      : partnerReach.left.slack > partnerReach.right.slack
        ? "left"
        : "right";
  const namedSide: AutoMovieHumanSide | undefined = named ?? near;
  const picked: ReturnType<typeof AutoMovieMotionHumanReach.side> | undefined =
    namedSide === undefined ? AutoMovieMotionHumanReach.side(context, {
      goal: probe,
      ...(leftTarget === undefined ? {} : { leftTarget }),
    }) : undefined;
  if (picked?.success === false) return withContactWarnings({ ...picked, value: null }, ...sites);
  const first: AutoMovieHumanSide = (namedSide ?? picked?.value)!;
  const target: IAutoMovieMotionFrameTarget =
    first === "left" ? (leftTarget ?? probeTarget) : probeTarget;

  // One hand's hold of an affordance with a grip takes it as a grip does.
  const contactProp: IAutoMovieMotionTargetProp | undefined =
    kind === "hold" &&
    p.target.kind === "prop" &&
    p.prop === undefined &&
    p.other === undefined &&
    p.clear === undefined &&
    p.site === undefined
      ? p.target
      : undefined;
  if (contactProp !== undefined) {
    const { subject, point: site }: IAutoMovieMotionTargetProp = contactProp;
    const bound: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, subject);
    if (!bound.success) return withContactWarnings(bound, ...sites, picked);
    const grip: IAutoMovieAffordance["grip"] = bound.value.prop.affordances?.find(
      (affordance: IAutoMovieAffordance): boolean => affordance.id === site,
    )?.grip;
    if (grip !== undefined)
      return withContactWarnings(gripped(context, { type: "site", entity: subject, site }, first, hold), ...sites, picked);
  }

  const second: AutoMovieHumanSide = first === "right" ? "left" : "right";
  const clearance: number = AutoMovieMotionHumanFrame.distance(
    context,
    "hand",
    p.clear ?? 0,
  );
  const goalOf = (
    side: AutoMovieHumanSide,
    on: IAutoMovieMotionFrameTarget,
  ): IAutoMovieMotionHumanEffectorGoal => {
    const effector: IAutoMovieMotionHumanEffector =
      p.prop !== undefined && side === first
        ? {
            type: "held",
            prop: p.prop,
            ...(p.point === undefined ? {} : { site: p.point }),
          }
        : { type: "hand", side, surface: used.surface };
    const goal: IAutoMovieMotionHumanEffectorGoal = {
      effector,
      target: on,
      align: "contact",
      margin: {
        type: "share",
        share: p.arms === "straight" ? 1 : HUMAN_TOUCH_REACH_SHARE,
      },
    };
    if (p.tracking === "observed") {
      goal.track = "live";
      goal.delay = 0;
    }
    if (clearance > 0)
      goal.offset = {
        position: { x: 0, y: clearance, z: 0 },
        rotation: IDENTITY,
      };
    return goal;
  };
  const firstGoal: IAutoMovieMotionHumanEffectorGoal = goalOf(first, target);
  const other: IAutoMovieMotionTarget | undefined = p.other;
  const otherGoal: IAutoMovieMotionHumanEffectorGoal | undefined =
    other === undefined ? undefined : goalOf(second, AutoMovieMotionHumanFrame.relativePoint(context, other));
  const siteOf = (
    goal: IAutoMovieMotionHumanEffectorGoal,
  ): IAutoMovieMotionFrameTarget =>
    goal.offset === undefined
      ? goal.target
      : { type: "offset", of: goal.target, transform: goal.offset };

  // The performer's own lift and slide of the kind's stroke.
  const lifted: IAutoMovieMotionHumanVariation.IQuantified | null =
    form.lift === 0
      ? null
      : drawn(context, kind, "lift", AutoMovieMotionHumanFrame.distance(context, "hand", form.lift));
  const slid: IAutoMovieMotionHumanVariation.IQuantified | null =
    form.travel === 0
      ? null
      : drawn(context, kind, "travel", AutoMovieMotionHumanFrame.distance(context, "hand", form.travel));
  const lift: number = lifted?.value ?? 0;
  const slide: number = slid?.value ?? 0;
  const strokeOf = (
    goal: IAutoMovieMotionHumanEffectorGoal,
  ): IAutoMovieMotionHumanRepeat.IStroke | null => {
    if (form.still) return null;
    const { offset: _offset, ...base }: IAutoMovieMotionHumanEffectorGoal = goal;
    const at: IAutoMovieMotionFrameTarget = siteOf(goal);
    const position: IAutoMovieVector3 = {
      x: p.tangent === "across" ? slide : 0,
      y: lift,
      z: p.tangent === "across" ? 0 : slide,
    };
    return {
      type: "between",
      from: { ...base, target: at },
      to: {
        ...base,
        target: {
          type: "offset",
          of: at,
          transform: { position, rotation: IDENTITY },
        },
      },
    };
  };
  const stroke: IAutoMovieMotionHumanRepeat.IStroke | null = strokeOf(
    firstGoal,
  );

  // The approach and the return over the first hand's travel.
  const measuredTravel: ReturnType<ReturnType<typeof AutoMovieMotionHumanReach.prepareMeasure>> | undefined =
    partnerReach === undefined ? AutoMovieMotionHumanReach.prepareMeasure(context, {
      limb: `${first}Arm`,
      side: first,
      target: siteOf(firstGoal),
      effector: firstGoal.effector,
    })(0) : undefined;
  if (measuredTravel?.success === false) return withContactWarnings(measuredTravel, ...sites, picked);
  const travel: number = (measuredTravel?.value ?? partnerReach![first]).travel;
  const measured: IAutoMovieResult<number, IAutoMovieMotionError, null> =
    stroke === null
      ? { success: true, value: 0 }
      : AutoMovieMotionHumanRepeat.length(context, {
          stroke,
          count,
          ...(duration === undefined ? {} : { cycleSeconds: duration }),
        });
  if (!measured.success) return withContactWarnings(measured, ...sites, picked, measuredTravel);
  // Approach a partner from the raised end of the pat or tap. A direct
  // sweep from rest to the contact can cut through the arm below it.
  const raised: IAutoMovieMotionHumanEffectorGoal | undefined =
    partnerContact && lift > 0 && stroke?.type === "between"
      ? stroke.to
      : undefined;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"approach" | "lower" | "strokeStart" | "strokeEnd" | "relax", "ready">> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        {
          name: "approach",
          length: { type: "transport", reach: travel },
          event: false,
        },
        ...(raised === undefined ? [] : [{
          name: "lower" as const,
          length: { type: "transport" as const, reach: lift },
          event: false,
        }]),
        { name: "strokeStart", length: measured.value, fixed: true },
        { name: "strokeEnd", length: hold, still: true },
        { name: "relax", length: { type: "transport", reach: travel } },
      ],
      names: { strokeStart: "ready" },
      ...(p.manner === undefined ? {} : { manner: p.manner }),
    });
  if (!clock.success) return withContactWarnings(clock, ...sites, picked, measuredTravel, measured);
  const phases: IAutoMovieMotionHumanPhases<TouchInstant> = clock.value;

  // A grounded body reaches a region off itself by rising, leaning, turning
  // and stepping; a seated or carried body by leaning alone.
  const grounded: boolean =
    context.carrier === undefined &&
    context.entry.feet.left.planted &&
    context.entry.feet.right.planted;
  const recourse: readonly IAutoMovieMotionHumanDefault.Recourse[] =
    grounded && p.target.kind !== "self"
      ? ["rise", "lean", "turn", "step"]
      : ["lean"];
  // The declared rests of each arm, its side exchanged when the left hand
  // leads.
  const carried: ICarried = restsOf(p.rests, first);
  const exact: boolean =
    p.clear === undefined && target.type === "surfacePatch";
  const armOf = (
    side: AutoMovieHumanSide,
    goal: IAutoMovieMotionHumanEffectorGoal,
  ): IAutoMovieMotionHumanReach.IArm<TouchInstant> => {
    const own: IAutoMovieMotionHumanRepeat.IStroke | null =
      side === first ? stroke : strokeOf(goal);
    const site: IAutoMovieMotionTarget | undefined = side === first
      ? p.target
      : p.other;
    // A palm resting on the performer needs both fitted contact keys.
    // Replaying the nominal wrist after projection can lift it off the body.
    const ownPalm: boolean =
      p.clear === undefined && goal.effector.type === "hand" &&
      goal.effector.surface === "palm" &&
      (site?.kind === "self" || (site?.kind === "person" && site.subject === context.subject));
    const folded: boolean =
      goal.effector.type === "hand" && p.effector === "fingertips" && still &&
      (site?.kind === "self" || (site?.kind === "person" && site.subject === context.subject)) &&
      (site.region === "shoulderLeft" || site.region === "shoulderRight");
    const arm: IAutoMovieMotionHumanReach.IArm<TouchInstant> = {
      phases,
      side,
      stages:
        own === null
          ? [
              {
                type: "goal",
                goal,
                start: "strokeStart",
                end: "relax",
                ...((side === first && exact) || ownPalm ? { touch: true as const } : {}),
              },
            ]
          : [
              ...(raised === undefined ? [] : [{
                type: "goal" as const,
                goal: { ...raised, delay: 0 },
                start: "lower" as const,
              }]),
              {
                type: "stroke",
                stroke: own,
                effector: goal.effector,
                count,
                start: "strokeStart",
                end: "strokeEnd",
              },
              // The hand already observes the site when the strokes end.
              // Keeping that clock through the dwell preserves the join.
              ...(hold > 0
                ? [{
                    type: "goal" as const,
                    goal: {
                      ...goal,
                      delay: 0,
                      // Lift from the surface before returning a pat to rest.
                      ...(partnerContact && lift > 0 ? { retreat: lift } : {}),
                    },
                    start: "relax" as const,
                  }]
                : []),
            ],
      back: "end",
      recourse,
      upright: "end",
      ...(partnerContact
        ? { keep: { subjects: [], onPartner: partner } }
        : {}),
      elbow: p.elbow === "level"
        ? { type: "level" }
        : folded
          ? { type: "preset", preset: "forward" }
          : { type: "strain" },
    };
    if (p.prop === undefined || side !== first)
      arm.shape = folded ? "relaxed" : used.shape;
    const rests: IAutoMovieMotionHumanArmCarry.ICarryRest[] =
      side === first ? carried.first : carried.other;
    if (rests.length !== 0) arm.rests = rests;
    return arm;
  };
  // A region of one's own lower arm or the back of its hand is presented to
  // the touching hand palm down, which turns those regions up, unless that
  // arm reaches a goal of its own.
  const presenting: ReturnType<typeof AutoMovieMotionHumanReach.arm> | undefined =
    ownArm === undefined ||
    otherGoal !== undefined ||
    (ownBone !== `${ownArm}LowerArm` &&
      ownRegion !== `handBack${ownArm === "left" ? "Left" : "Right"}`)
      ? undefined
      : AutoMovieMotionHumanReach.arm(context, {
          phases,
          side: ownArm,
          stages: [
            {
              type: "goal",
              goal: presented(context, ownArm),
              start: "strokeStart",
              end: "relax",
            },
          ],
          back: "end",
          recourse: [],
        });
  const selfHold: boolean =
    exact && still && p.effector === "fingertips" &&
    (p.target.kind === "self" || (p.target.kind === "person" && p.target.subject === context.subject));
  const traceArm: boolean =
    selfHold && otherGoal === undefined && firstGoal.effector.type === "hand";
  const reach: ReturnType<typeof AutoMovieMotionHumanReach.both> | undefined =
    presenting?.success === false
      ? undefined
      : otherGoal === undefined ? oneArm(presenting?.value) : AutoMovieMotionHumanReach.both(context, {
          left: armOf("left", first === "left" ? firstGoal : otherGoal),
          right: armOf("right", first === "right" ? firstGoal : otherGoal),
        });
  function oneArm(
    presentation: IAutoMovieMotionHumanPreparedPart | undefined,
  ): ReturnType<typeof AutoMovieMotionHumanReach.both> {
    const arm: ReturnType<typeof AutoMovieMotionHumanReach.arm> = AutoMovieMotionHumanReach.arm(
      presentation === undefined ? context : AutoMovieMotionHumanAuthoring.over(context, [presentation]),
      armOf(first, firstGoal),
    );
    if (!arm.success || !traceArm) return arm;
    return withContactWarnings(AutoMovieMotionHumanReach.trajectory(context, {
      part: arm.value,
      side: first,
      span: {
        start: phases.time("start"),
        ready: phases.time("strokeStart"),
        relax: phases.time("relax"),
        end: phases.time("end"),
      },
    }), arm);
  }
  const parts: IAutoMovieMotionHumanAuthoring.IPrepareResult["parts"][number][] = [
    ...(presenting === undefined ? [] : [presenting]),
    ...(reach === undefined ? [] : [reach]),
    reportHumanVariations(
      [dwell, lifted, slid]
        .filter((q): q is IAutoMovieMotionHumanVariation.IQuantified => q !== null && "use" in q)
        .map((q: IAutoMovieMotionHumanVariation.IQuantified): IAutoMovieMotionHumanVariation.IUse => q.use),
    ),
  ];
  const balance: typeof p.balance = p.balance;
  const kept: ReturnType<typeof AutoMovieMotionHumanBalance.keep> | undefined =
    reach?.success === true && balance !== undefined
      ? AutoMovieMotionHumanBalance.keep(context, {
          phases,
          ...(balance.by === undefined ? {} : { by: balance.by }),
          start: "start",
          end: "end",
        })
      : undefined;
  if (kept !== undefined) parts.push(kept);
  if (reach?.success === true && kept?.success !== false && p.tracking === "observed" && context.settled === true)
    parts.push(
      AutoMovieMotionHumanFrame.verifyHandContact(context, {
        side: first,
        surface: used.surface,
        goal: firstGoal,
        time: phases.time("strokeEnd"),
        instant: "strokeEnd",
        tolerance: 0.01,
        name: "touch.observedContact",
        act: "touch",
        axis: "region",
        fix: "bring the moving prop within reach, give the stroke more time, or cut before contact",
      }),
    );
  return withContactWarnings({
    success: true,
    value: {
      phases,
      // A hand holding a prop stays with its hold unless the touch moves it.
      base: AutoMovieMotionHumanBase.entered(context, { phases }),
      decisive: "strokeStart",
      parts,
    },
  }, ...sites, picked, measuredTravel, measured, clock);
}
