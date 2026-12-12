import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMotionKeyCurve,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRomTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  AutoMovieHumanoidRegion,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanEffector,
  IAutoMovieMotionHumanGrip,
  IAutoMovieMotionHumanPreparedJoint,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanReach,
  IAutoMovieMotionSlot,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanHand } from "../../authoring/AutoMovieMotionHumanHand";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { AutoMovieMotionHumanSlot } from "../../authoring/AutoMovieMotionHumanSlot";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { refuseMovingGrip } from "../grasp/refuseMovingGrip";
import type { IHumanMotionAbortProps } from "../human-refusal-diagnostics/IHumanMotionAbortProps";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { joinHumanParts } from "../part-composition/joinHumanParts";
import { prepareReadPreparedVector } from "../prepared-track-sampling/prepareReadPreparedVector";
import { setGripArrival } from "../prepared-track-sampling/setGripArrival";
import { prepareHumanCurve } from "../prepared-tracks/prepareHumanCurve";
import { prepareHumanCustodyPlaced } from "../prop-custody/prepareHumanCustodyPlaced";
import { readGripArrival } from "../prop-custody/readGripArrival";
import type { IGrasp } from "./IGrasp";
import type { ILaid } from "./ILaid";
import { body } from "./body";
import { defaulted } from "./defaulted";
import { gripDigitBones } from "./gripDigitBones";
import { prepareAcquisition } from "./prepareAcquisition";
import { prepareAffordance } from "./prepareAffordance";
import { prepareBoxAcquisitions } from "./prepareBoxAcquisitions";
import { prepareLaid } from "./prepareLaid";
import { prepareRigid } from "./prepareRigid";
import { prepareStill } from "./prepareStill";
import { preshape } from "./preshape";
import { readProp } from "./readProp";
import { refuseAcquisition } from "./refuseAcquisition";

/** Static pickup owns a verified material receipt before taking custody. */
export function planGrip<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanGrip.IOn<Instant>,
  verifyAcquisition: boolean,
  retainSteadyGrip: boolean = false,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const duration: number = props.phases.end;
  const start: number =
    props.start === undefined ? 0 : props.phases.time(props.start);
  const closed: number = props.phases.time(props.time);
  const release: number | undefined =
    props.release === undefined ? undefined : props.phases.time(props.release);
  const reader: IAutoMovieMotionHumanPropReader | undefined =
    props.target.entity === undefined
      ? undefined
      : readProp(context, props.target.entity);
  const prop: string | undefined =
    reader === undefined ? undefined : props.target.entity;
  if (
    props.arrive === "moving" &&
    (reader?.prop.fixed === true || reader?.prop.motion !== undefined)
  )
    return refuseMovingGrip(
      context,
      closed,
      "the hand cannot brake a fixture or a prop on its own motion",
    );
  const authored: IHumanMotionAbortProps[] = [];
  if (props.along !== undefined && reader === undefined)
    authored.push({
      kind: "parameter",
      axis: "along",
      value: props.along,
      reason: "an along grip needs a prop affordance with a length",
      fix: "omit along for a body site",
    });
  if (props.offset !== undefined && reader !== undefined)
    authored.push({
      kind: "parameter",
      axis: "offset",
      value: props.offset,
      reason: "an offset places a palm on a body site; a prop's grasp is its affordance's",
      fix: "omit offset for a prop site",
    });
  if (props.take === true && (release !== undefined || prop === undefined))
    authored.push({
      kind: "parameter",
      axis: "take",
      value: true,
      reason:
        prop === undefined
          ? "a body site cannot be taken into custody"
          : "a taken prop cannot also be let go within the grip",
      fix: "let the prop go through AutoMovieMotionHumanCustody, or grip without taking",
    });
  if (props.back !== undefined && release === undefined)
    authored.push({
      kind: "parameter",
      axis: "back",
      value: props.back,
      reason: "the arm cannot return while the hand still holds the site",
      fix: "name the release before the return",
    });
  if (
    props.place !== undefined &&
    (release === undefined || prop === undefined)
  )
    authored.push({
      kind: "parameter",
      axis: "place",
      value: props.place.target.type,
      reason:
        prop === undefined
          ? "a body site cannot be set down"
          : "a prop is set down where the hand lets it go, so a placement needs the release",
      fix:
        prop === undefined
          ? "grip a prop's site to place it"
          : "name the release at which the prop is set down",
    });
  if (props.place?.bond !== undefined && props.place.target.type !== "wear")
    authored.push({
      kind: "parameter",
      axis: "place.bond",
      value: props.place.target.type,
      feasible: { kind: "alternatives", values: ["wear"] },
      reason: "only a worn prop keeps a tie after it is placed",
      fix: "wear the prop to tie it, or drop the bond",
    });
  if (props.use !== undefined && prop === undefined)
    authored.push({
      kind: "parameter",
      axis: "use",
      value: props.use.line,
      reason: "only a prop's grasp is chosen for a later use",
      fix: "grip a prop's affordance, or grip without use",
    });
  if (authored.length !== 0) return humanValidationFailure(context, authored, closed);
  // A hand that enters holding another prop may grip once the act has let
  // that prop go (a throw, a placement): the performance reads the act's
  // custody timeline and refuses a hand holding two things at once.
  // A second hand joining a prop the other hand holds supports it unless
  // the author takes it (a pass from hand to hand).
  const other: AutoMovieHumanSide = props.side === "left" ? "right" : "left";
  const heldByOther: boolean = prop !== undefined && context.entry.holds[other] === prop;
  const take: boolean =
    prop !== undefined &&
    release === undefined &&
    (props.take ?? !heldByOther);
  // A pickup with the free hand can leave it closed around a prop already
  // carried by the other one. That hold continues into the next action while
  // the original hand remains the authority for the prop's world frame.
  const retained: boolean = take || (
    retainSteadyGrip &&
    heldByOther &&
    context.entry.holds[props.side] === undefined
  );
  // The grip carries its prop in the hand only where the act attaches the
  // prop to it outright: a take, which keeps it past the action; a
  // placement, which sets it down at the release; or a stage after the
  // closure that moves the gripped prop itself. A grip that only holds a
  // site (a door's handle, a rail, a brace) leaves the prop where it stands,
  // as MoveIt attaches a world object to a link only on an explicit attach
  // and never on contact (moveit2 5399d2990c18,
  // `moveit_core/planning_scene/src/planning_scene.cpp`,
  // `PlanningScene::processAttachedCollisionObjectMsg`: `ADD` moves the
  // object onto the link by `RobotState::attachBody`, `REMOVE` returns it
  // to the world at its pose then).
  function moves(stage: IAutoMovieMotionHumanReach.IStage<Instant>): boolean {
    const effector: IAutoMovieMotionHumanEffector | undefined =
      stage.type === "goal" ? stage.goal.effector : stage.effector;
    return effector?.type === "held" && effector.prop === prop;
  }
  const peak: IAutoMovieMotionHumanDefault.INumbered = defaulted(
    context,
    "grip.preshapePeak",
  );
  const preparedGrasp: IAutoMovieResult<IGrasp, IAutoMovieMotionError, null> = reader === undefined
    ? body(context, props, closed)
    : prepareAffordance(context, props, reader, start, take, closed);
  if (!preparedGrasp.success) return preparedGrasp;
  let grasp: IGrasp = preparedGrasp.value;
  const selectedDigits: ReturnType<typeof gripDigitBones> = gripDigitBones(props.side, grasp.kind, props.digits?.close, context.offset + closed);
  if (!selectedDigits.success)
    return preparedGrasp.warnings === undefined
      ? selectedDigits
      : { ...selectedDigits, warnings: [...preparedGrasp.warnings, ...(selectedDigits.warnings ?? [])] };
  const bones: readonly AutoMovieHumanoidBone[] | undefined = selectedDigits.value;
  // A placement lays the prop on its destination as the last stage, at the
  // release, the way a held prop is set down.
  // Stages before the closure move the arm on its way to the grip (a held
  // ball let go above a rim before the hand takes the rim); the rest move
  // the gripped prop after it.
  const given: readonly IAutoMovieMotionHumanReach.IStage<Instant>[] =
    props.stages ?? [];
  const before: readonly IAutoMovieMotionHumanReach.IStage<Instant>[] =
    given.filter(
      (stage: IAutoMovieMotionHumanReach.IStage<Instant>): boolean =>
        props.phases.time(stage.start) < closed,
    );
  let after: readonly IAutoMovieMotionHumanReach.IStage<Instant>[] =
    given.filter(
      (stage: IAutoMovieMotionHumanReach.IStage<Instant>): boolean =>
        props.phases.time(stage.start) >= closed,
    );
  // A held stage that keeps the prop where the hand closed on it (a load
  // phase) is the grasp held: the arm stays on the grasp's own goal until
  // that stage's instant, on the body that reached it, instead of reaching
  // for the same place again.
  const warnings: IAutoMovieMotionError[] = [
    ...(preparedGrasp.warnings ?? []),
    ...(selectedDigits.warnings ?? []),
  ];
  let hold: Instant | undefined;
  while (prop !== undefined && after.length !== 0) {
    const still: ReturnType<ReturnType<typeof prepareStill>> = prepareStill(context, after[0]!, prop)(closed);
    if (!still.success) return finish(still);
    warnings.push(...(still.warnings ?? []));
    if (!still.value) break;
    hold = after[0]!.start;
    after = after.slice(1);
  }
  const laying: ReturnType<ReturnType<typeof prepareLaid>> | undefined = props.place === undefined
    ? undefined
    : prepareLaid(context, grasp, prop!, props.place)(closed);
  if (laying?.success === false) return finish(laying);
  warnings.push(...(laying?.warnings ?? []));
  const laid: ILaid | undefined = laying?.value;
  const later: readonly IAutoMovieMotionHumanReach.IStage<Instant>[] =
    laid === undefined
      ? after
      : [...after, { type: "goal", goal: laid.goal, start: props.release! }];
  const attached: boolean =
    prop !== undefined &&
    (take || props.place !== undefined || after.some(moves));
  if (props.arrive === "moving" && !attached)
    return finish(refuseMovingGrip(context, closed, "a moving grip must carry the prop as it brakes"));
  const arrival: ReturnType<typeof readGripArrival> | undefined = props.arrive === "moving"
    ? readGripArrival(context, grasp.goal.target, closed)
    : undefined;
  if (arrival?.success === false) return finish(arrival);
  const velocity: IAutoMovieVector3 | undefined = arrival?.value;
  warnings.push(...(arrival?.warnings ?? []));
  const brakeAt: Instant | undefined =
    velocity === undefined
      ? undefined
      : (hold ?? later[0]?.start ?? props.release ?? ("end" as Instant));
  const braked: number | undefined =
    brakeAt === undefined ? undefined : props.phases.time(brakeAt);
  const brake: IAutoMovieMotionHumanReach.IStage<Instant>[] =
    velocity === undefined || (hold === undefined && later.length !== 0)
      ? []
      : [
          {
            type: "goal",
            start: brakeAt!,
            touch: true,
            goal: {
              ...grasp.goal,
              setback: 0,
              track: "frozen",
              target: {
                type: "world",
                transform: {
                  ...grasp.socket!,
                  position: AutoMovieEngineVector3.addScaled(
                    grasp.socket!.position,
                    velocity,
                    (braked! - closed) / 2,
                  ),
                },
              },
            },
          },
        ];
  if (
    braked !== undefined &&
    (braked <= closed || (brake.length === 0 && later[0]?.type !== "goal"))
  )
    return finish(refuseMovingGrip(context, braked, "the first stage after closure must finish at a later goal"));
  const until: Instant | undefined =
    later.length === 0 ? (props.release ?? hold) : hold;
  const translated: IAutoMovieMotionHumanReach.IStage<Instant>[] = [];
  for (const [index, stage] of later.entries()) {
    if (stage.type !== "goal" || !moves(stage)) {
      translated.push(stage);
      continue;
    }
    const prepared: ReturnType<typeof prepareRigid> = prepareRigid(context, grasp, stage.goal, before.length + brake.length + 1 + index, closed);
    if (!prepared.success) return finish(prepared);
    warnings.push(...(prepared.warnings ?? []));
    translated.push({ ...stage, goal: prepared.value });
  }
  const stages: IAutoMovieMotionHumanReach.IStage<Instant>[] = [
    ...before,
    {
      type: "goal",
      goal:
        velocity === undefined
          ? grasp.goal
          : {
              ...grasp.goal,
              target: { type: "world", transform: grasp.socket! },
              setback: 0,
              track: "frozen",
            },
      touch: true,
      ...(grasp.fixedWrist === undefined ? {} : { fixedWrist: grasp.fixedWrist }),
      start: props.time,
      ...(until === undefined || velocity !== undefined ? {} : { end: until }),
    },
    ...brake,
    ...translated,
  ];
  if (velocity !== undefined && brake.length === 0) {
    const index: number = before.length + 1;
    const next: IAutoMovieMotionHumanReach.IStage<Instant> = stages[index]!;
    if (next.type === "goal")
      stages[index] = { ...next, touch: true, goal: { ...next.goal, setback: 0 } };
  }
  const arm = (
    stages: readonly IAutoMovieMotionHumanReach.IStage<Instant>[],
    under: IAutoMovieMotionHumanActionContext = context,
  ): ReturnType<typeof AutoMovieMotionHumanReach.prepareArm> =>
    AutoMovieMotionHumanReach.prepareArm(under, {
      phases: props.phases,
      side: props.side,
      stages,
      ...(props.start === undefined ? {} : { start: props.start }),
      ...(props.back === undefined ? {} : { back: props.back }),
      ...(props.elbow === undefined ? {} : { elbow: props.elbow }),
      ...(props.recourse === undefined ? {} : { recourse: props.recourse }),
      ...(props.beneath === undefined ? {} : { beneath: props.beneath }),
    });
  const approached: ReturnType<typeof arm> = arm(stages);
  if (!approached.success) return finish(approached);
  warnings.push(...(approached.warnings ?? []));
  const approach: IAutoMovieMotionHumanReach.IPreparedArm = approached.value;
  const joined: (arm: IAutoMovieMotionHumanReach.IPreparedArm) => IAutoMovieMotionHumanPreparedPart = ({ base, part }: IAutoMovieMotionHumanReach.IPreparedArm): IAutoMovieMotionHumanPreparedPart =>
    joinHumanParts([...base, part]);
  let fitted = joined(approach);
  if (
    verifyAcquisition &&
    attached &&
    velocity === undefined &&
    grasp.goal.freedom?.type === "fixed" &&
    grasp.colliders?.length
  ) {
    const candidate: ReturnType<typeof prepareAcquisition> = prepareAcquisition(context, props, grasp, closed);
    const verified: ReturnType<typeof candidate> = candidate(fitted);
    if (!verified.success) return finish(verified);
    warnings.push(...(verified.warnings ?? []));
    const reached: IGrasp | undefined = verified.value;
    function bind(chosen: IGrasp): IAutoMovieResult<IAutoMovieMotionHumanReach.IStage<Instant>[], IAutoMovieMotionError, null> {
      const value: IAutoMovieMotionHumanReach.IStage<Instant>[] = [];
      for (const [index, stage] of stages.entries()) {
        if (index === before.length && stage.type === "goal") {
          value.push({ ...stage, goal: chosen.goal, fixedWrist: true });
          continue;
        }
        const original: (typeof later)[number] | undefined = later[index - before.length - 1];
        if (original?.type !== "goal" || !moves(original)) {
          value.push(stage);
          continue;
        }
        const prepared: ReturnType<typeof prepareRigid> = prepareRigid(context, chosen, original.goal, index, closed);
        if (!prepared.success) return prepared;
        value.push({ ...original, goal: prepared.value });
      }
      return { success: true, value };
    }
    if (reached === undefined) {
      const pinches: ReturnType<typeof prepareBoxAcquisitions> = prepareBoxAcquisitions(
        context,
        props,
        prop!,
        grasp,
        closed,
      );
      if (!pinches.success) return finish(pinches);
      warnings.push(...(pinches.warnings ?? []));
      let placed: IGrasp | undefined;
      for (const pinch of pinches.value) {
        const bound: ReturnType<typeof bind> = bind(pinch);
        if (!bound.success) return finish(bound);
        const prepared: ReturnType<typeof arm> = arm(bound.value);
        if (!prepared.success) {
          if (prepared.errors.every((finding) => finding.kind === "reach")) continue;
          return finish(prepared);
        }
        const trial: ReturnType<typeof joined> = joined(prepared.value);
        const received: ReturnType<typeof candidate> = prepareAcquisition(context, props, pinch, closed)(trial);
        if (!received.success) return finish(received);
        placed = received.value;
        if (placed === undefined) continue;
        warnings.push(...(bound.warnings ?? []), ...(prepared.warnings ?? []), ...(received.warnings ?? []));
        fitted = trial;
        break;
      }
      if (placed === undefined) {
        const bound: ReturnType<typeof bind> = bind(grasp);
        if (!bound.success) return finish(bound);
        const prepared: ReturnType<typeof arm> = arm(bound.value);
        if (!prepared.success) return finish(prepared);
        warnings.push(...(prepared.warnings ?? []));
        fitted = joined(prepared.value);
        const received: ReturnType<typeof candidate> = candidate(fitted);
        if (!received.success) return finish(received);
        warnings.push(...(received.warnings ?? []));
        placed = received.value;
        if (placed === undefined) return finish(refuseAcquisition(context, props.target.site, closed));
      }
      grasp = placed;
    } else {
      const planned = grasp.socket!;
      grasp = reached;
      const displayed = reached.socket!;
      if (
        later.some(moves) &&
        (AutoMovieEngineVector3.distance(planned.position, displayed.position) >
          AutoMovieEngineFilmTolerance.REFINEMENT ||
          (AutoMovieEngineQuaternion.angle(planned.rotation, displayed.rotation) * 180) /
            Math.PI > AutoMovieEngineRomTolerance)
      ) {
        // Keep the body that admitted the receipt while binding the carry.
        const acquired: IGrasp = {
          ...grasp,
          goal: { ...grasp.goal, margin: { type: "share", share: 1 } },
        };
        const bound: ReturnType<typeof bind> = bind(acquired);
        if (!bound.success) return finish(bound);
        const carried = arm(
          bound.value,
          AutoMovieMotionHumanAuthoring.over(context, approach.base),
        );
        if (!carried.success) return finish(carried);
        warnings.push(...(carried.warnings ?? []));
        fitted = joinHumanParts([
          ...approach.base,
          ...carried.value.base,
          carried.value.part,
        ]);
        const held: ReturnType<typeof candidate> = candidate(fitted);
        if (!held.success) return finish(held);
        warnings.push(...(held.warnings ?? []));
        if (held.value === undefined) return finish(refuseAcquisition(context, props.target.site, closed));
        grasp = held.value;
      }
    }
  }
  const gripFit: IAutoMovieMotionHumanActionContext =
    velocity === undefined || props.beneath === undefined
      ? context
      : AutoMovieMotionHumanAuthoring.over(context, [props.beneath]);
  let reach: IAutoMovieMotionHumanPreparedPart = fitted;
  if (velocity !== undefined) {
    const tracks: IAutoMovieMotionHumanPreparedTrack[] = [];
    for (const track of fitted.tracks) {
      if (track.type !== "limb" || track.limb !== `${props.side}Arm`) {
        tracks.push(track);
        continue;
      }
      const brakedTrack: ReturnType<typeof setGripArrival> = setGripArrival(gripFit, track, closed, braked!, velocity);
      if (!brakedTrack.success) return finish(brakedTrack);
      warnings.push(...(brakedTrack.warnings ?? []));
      tracks.push(brakedTrack.value);
    }
    reach = { ...fitted, tracks };
  }
  const closedHand: ReturnType<typeof AutoMovieMotionHumanHand.close<Instant>> =
    AutoMovieMotionHumanHand.close(
      AutoMovieMotionHumanAuthoring.over(context, [reach]),
      {
        phases: props.phases,
        side: props.side,
        target: props.target,
        ...(props.grip === undefined ? {} : { grip: props.grip }),
        start: props.time,
        ...(props.release === undefined ? {} : { end: props.release }),
      },
      props.digits?.open === "closure"
        ? { start: start, peakRatio: peak.value, joints: grasp.open }
        : undefined,
    );
  if (!closedHand.success) return finish(closedHand);
  warnings.push(...(closedHand.warnings ?? []));
  const closing: IAutoMovieMotionHumanPreparedPart = closedHand.value;
  const close: IAutoMovieMotionHumanPreparedPart = {
    ...closing,
    tracks: closing.tracks.flatMap(
      (track: IAutoMovieMotionHumanPreparedTrack): IAutoMovieMotionHumanPreparedTrack[] => {
        if (track.type !== "joint") return [track];
        if (bones !== undefined && !bones.includes(track.bone)) return [];
        const held = grasp.fingers?.[track.bone];
        if (held === undefined) return [track];
        const read = prepareReadPreparedVector(track.angles);
        return [
          {
            ...track,
            angles: prepareHumanCurve({
              type: "vector",
              keys: track.angles.times.map(
                (time: number): AutoMovieEngineMotionKeyCurve.IVectorKey => ({
                  type: "stop",
                  time,
                  value: time < closed && track.angles.times.length > 1
                    ? read(time)
                    : { x: held[0], y: held[1], z: held[2] },
                }),
              ),
            }),
          },
        ];
      },
    ),
  };
  const site: string = props.target.site;
  const entity: string = props.target.entity ?? context.subject;
  const claims: readonly IAutoMovieMotionSlot.IClaim[] =
    AutoMovieMotionHumanSlot.claim(context, {
      phases: props.phases,
      entity,
      site,
      role: "grip",
      side: props.side,
      start: props.time,
      end: props.release ?? "after",
    }).claims;
  const placement: ReturnType<typeof prepareHumanCustodyPlaced> | undefined = props.place === undefined
    ? undefined
    : prepareHumanCustodyPlaced(
      context, prop!, props.place.target, props.place.bond, release! / duration, context.offset + release!,
    );
  if (placement?.success === false) return finish(placement);
  if (placement?.warnings !== undefined) warnings.push(...placement.warnings);
  const placed: Pick<IAutoMovieMotionHumanPreparedPart, 'wears' | 'mounts'> = placement?.value ?? { wears: [], mounts: [] };
  const opening: ReturnType<typeof preshape> | undefined = props.digits?.open === "closure"
    ? undefined
    : preshape(context, props.side, grasp, prop, { start, end: closed }, peak.value, reach);
  if (opening?.success === false) return finish(opening);
  warnings.push(...(opening?.warnings ?? []));
  const value: ReturnType<typeof joinHumanParts> = joinHumanParts([
    reach,
    close,
    prepareHumanPart({
      tracks: (opening?.value ?? []).filter((track: IAutoMovieMotionHumanPreparedJoint): boolean =>
              bones === undefined || bones.includes(track.bone),
            ),
      events: [
        { name: "grip", time: closed },
        ...(release === undefined
          ? []
          : [{ name: "release", time: release }]),
      ],
      claims: take
        ? claims.map(
            (claim: IAutoMovieMotionSlot.IClaim): IAutoMovieMotionSlot.IClaim => ({
              ...claim,
              custody: "entity",
            }),
          )
        : claims,
      defaults: [
        peak.use,
        ...(laid === undefined ? [] : [laid.use]),
        ...(grasp.defaults ?? []),
      ],
      variations: grasp.variations ?? [],
      contacts: [
        {
          part: `${props.side}Hand`,
          kind: "grip",
          start: closed / duration,
          end: release === undefined ? 1 : release / duration,
          support:
            prop !== undefined
              ? {
                  kind: "prop",
                  subject: prop,
                  ...(attached ? {} : { carries: false }),
                  // Custody's fitted hand path can stop at the opening of
                  // a hold. A moving arrival needs the displayed tangent.
                  ...(velocity === undefined || reach.inputs.length !== 0
                    ? {}
                    : { followDisplayedHand: true }),
                }
              : {
                  kind: "person",
                  subject: entity,
                  type: "region",
                  region: site as AutoMovieHumanoidRegion,
                },
        },
      ],
      holds: retained
        ? [
            {
              side: props.side,
              prop: prop!,
              start: closed / duration,
              site,
              grip: grasp.kind,
              ...(grasp.axialRoll === undefined
                ? {}
                : { axialRoll: grasp.axialRoll }),
              ...(grasp.fingers === undefined
                ? {}
                : {
                    fingers: bones === undefined
                      ? grasp.fingers
                      : Object.fromEntries(
                          bones.map((bone: AutoMovieHumanoidBone) => [
                            bone,
                            grasp.fingers![bone],
                          ]),
                        ),
                  }),
              ...(props.use === undefined ? {} : { use: props.use }),
            },
          ]
        : [],
      wears: placed.wears,
      mounts: placed.mounts,
    }),
  ]);
  return finish({ success: true, value });

  function finish(
    result: IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null>,
  ): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
    return warnings.length === 0
      ? result
      : { ...result, warnings: [...warnings, ...(result.warnings ?? [])] };
  }
}
