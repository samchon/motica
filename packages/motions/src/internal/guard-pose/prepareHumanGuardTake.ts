import {
  AutoMovieEngineMath,
  AutoMovieEngineVector3,
  type AutoMovieEngineMotionKeyCurve,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanGuard,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedRoot,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanDefaults,
} from "../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import type { IHumanGuardFoot } from "../guard-footwork/IHumanGuardFoot";
import type { IHumanGuardSwing } from "../guard-footwork/IHumanGuardSwing";
import { prepareHumanGuardFoot } from "../guard-footwork/prepareHumanGuardFoot";
import { prepareHumanJointTrack } from "../prepared-tracks/prepareHumanJointTrack";
import { prepareHumanRootTrack } from "../prepared-tracks/prepareHumanRootTrack";
import { HUMAN_GUARD_TURNED_JOINTS } from "./HUMAN_GUARD_TURNED_JOINTS";
import { HUMAN_STANCE_STAY } from "./HUMAN_STANCE_STAY";
import type { IHumanGuardPreparedPrefix } from "./IHumanGuardPreparedPrefix";
import type { IHumanGuardStanceKey } from "./IHumanGuardStanceKey";
import type { IHumanGuardStanceState } from "./IHumanGuardStanceState";
import { prepareHumanGuardStanceRead } from "./prepareHumanGuardStanceRead";
import { prepareHumanStanceFeet } from "./prepareHumanStanceFeet";
import { prepareHumanStanceSink } from "./prepareHumanStanceSink";
import { readHumanGuardBounceTimes } from "./readHumanGuardBounceTimes";
import { readHumanGuardForm } from "./readHumanGuardForm";
import { readHumanGuardHeading } from "./readHumanGuardHeading";
import { readHumanGuardStance } from "./readHumanGuardStance";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Form the guard with its stance, root and joint keys. */
export function prepareHumanGuardTake<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanGuard.ITake<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IHumanGuardPreparedPrefix | null> {
  const start: number = props.phases.time(props.start);
  const formed: number = props.phases.time(props.end);
  const end: number =
    props.holdEnd === undefined
      ? props.phases.end
      : props.phases.time(props.holdEnd);
  if (formed <= start || end < formed)
    return refuseHumanMotion({
      kind: "parameter",
      axis: formed <= start ? "to" : "until",
      value: formed <= start ? props.end : props.holdEnd,
      feasible: {
        kind: "range",
        minimum: formed <= start ? start : formed,
        maximum: null,
        unit: "s",
        ...(formed <= start ? { open: "minimum" as const } : {}),
      },
      reason: `the stance forms from ${start} s to ${formed} s and holds to ${end} s`,
      fix: "set the stance after it starts forming, and hold it no shorter than that",
    }, context.offset + (formed <= start ? formed : end));
  const read: IAutoMovieMotionHumanGuard.IStance = readHumanGuardStance(
    context,
  );
  const entry: IAutoMovieMotionHumanActionContext["entry"] = context.entry;
  const facing: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> | undefined = props.facing === undefined
    ? undefined
    : AutoMovieMotionHumanFrame.prepareAt(context, { target: props.facing })(start);
  if (facing !== undefined && !facing.success) return facing;
  const line: number = readHumanGuardHeading(
    facing === undefined ? read.line : AutoMovieEngineVector3.subtract(facing.value.position, entry.posture.root),
    entry.posture.yaw,
  );
  const clearance: IAutoMovieMotionHumanDefault.INumbered = AutoMovieMotionHumanDefaults.number(
    context,
    { key: "step.clearance" },
  );
  const lead: AutoMovieHumanSide = props.lead ?? read.lead;
  const centre: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    AutoMovieEngineVector3.add(entry.feet.left.ankle, entry.feet.right.ankle),
    0.5,
  );
  // This performer's stance in this take, read once.
  const { form, variations }: ReturnType<typeof readHumanGuardForm> = readHumanGuardForm(context);
  const placed: Record<AutoMovieHumanSide, IAutoMovieMotionHumanFoot.IPlacement> =
    prepareHumanStanceFeet(context.body, lead, form.length)(line, centre);
  const turned: number = line + (lead === "left" ? -form.turn : form.turn);
  const stood: IHumanGuardStanceState = {
    entry: entry.posture,
    start,
    end: formed,
    centre,
    height: prepareHumanStanceSink(context.body, form.knee)(centre, turned, {
      left: placed.left.ankle,
      right: placed.right.ankle,
    }),
    turn: AutoMovieEngineMath.wrapDegrees(turned - entry.posture.yaw),
    facing: Math.max(
      -60,
      Math.min(60, 0.5 * AutoMovieEngineMath.wrapDegrees(turned - line)),
    ),
    form,
    bounce: props.bounce ?? true,
  };
  const stoodAt: (t: number) => IAutoMovieMotionHumanPosture =
    prepareHumanGuardStanceRead(stood);
  const window: { start: number; end: number } = { start, end };
  const closing: readonly number[] = end > formed ? [end] : [];
  const rest: readonly IHumanGuardStanceKey[] = [
    start,
    formed,
    ...readHumanGuardBounceTimes(formed, end, stood.bounce, form.rate),
    ...closing,
  ].map((time: number): IHumanGuardStanceKey => ({ time, posture: stoodAt(time) }));
  const root: IAutoMovieMotionHumanPreparedRoot = prepareHumanRootTrack({
    ...window,
    position: rest.map(
      (key: IHumanGuardStanceKey): AutoMovieEngineMotionKeyCurve.IVectorKey => ({
        type: "stop",
        time: key.time,
        value: key.posture.root,
      }),
    ),
    rotation: rest.map(
      (key: IHumanGuardStanceKey): AutoMovieEngineMotionKeyCurve.IRotationKey => ({
        type: "stop",
        time: key.time,
        value: humanPostureHeading(key.posture),
      }),
    ),
  });
  const held: readonly IHumanGuardStanceKey[] = [start, formed, ...closing].map(
    (time: number): IHumanGuardStanceKey => ({ time, posture: stoodAt(time) }),
  );
  const head: IAutoMovieMotionHumanPreparedTrack[] = HUMAN_GUARD_TURNED_JOINTS.map(
    ({ bone, angles }: (typeof HUMAN_GUARD_TURNED_JOINTS)[number]): IAutoMovieMotionHumanPreparedTrack => {
      const [f, a, w] = angles(entry.posture) ?? [0, 0, 0];
      return prepareHumanJointTrack({
        ...window,
        bone,
        blend: "add",
        angles: held.map(
          (key: IHumanGuardStanceKey): AutoMovieEngineMotionKeyCurve.IVectorKey => {
            const [g, b, u] = angles(key.posture) ?? [0, 0, 0];
            return {
              type: "stop",
              time: key.time,
              value: { x: g - f, y: b - a, z: u - w },
            };
          },
        ),
      });
    },
  );
  // The rear foot steps first so the lead stays a support, unless the entry
  // leaves a foot in the air, which lands first.
  const airborne: AutoMovieHumanSide | undefined = !entry.feet.left.planted
    ? "left"
    : !entry.feet.right.planted
      ? "right"
      : undefined;
  const first: AutoMovieHumanSide =
    airborne ?? (lead === "left" ? "right" : "left");
  const middle: number = (start + formed) / 2;
  const opening: IHumanGuardSwing = { start, end: middle };
  const latter: IHumanGuardSwing = { start: middle, end: formed };
  const feet: readonly (IHumanGuardFoot & { step: IHumanGuardSwing })[] = [
    {
      side: "left",
      leaves: entry.feet.left,
      lands: placed.left,
      step: first === "left" ? opening : latter,
    },
    {
      side: "right",
      leaves: entry.feet.right,
      lands: placed.right,
      step: first === "left" ? latter : opening,
    },
  ];
  const planned: readonly IHumanGuardFoot[] = feet.map(
    ({ side, leaves, lands, step }: (typeof feet)[number]): IHumanGuardFoot =>
      !leaves.planted ||
      AutoMovieEngineVector3.distance(leaves.ankle, lands.ankle) >
        HUMAN_STANCE_STAY
        ? { side, leaves, lands, step }
        : { side, leaves, lands: leaves },
  );
  const duration: number = props.phases.end;
  const feetTracks: ReturnType<typeof prepareHumanGuardFoot>[] = planned.map(
    (foot: IHumanGuardFoot): ReturnType<typeof prepareHumanGuardFoot> =>
      prepareHumanGuardFoot(context, foot, root, clearance.value),
  );
  const errors: IAutoMovieMotionError[] = [];
  const warnings: IAutoMovieMotionError[] = [...(facing?.warnings ?? [])];
  const legs: IAutoMovieMotionHumanPreparedLimb[] = [];
  for (const foot of feetTracks) {
    warnings.push(...(foot.warnings ?? []));
    if (!foot.success) errors.push(...foot.errors);
    if (foot.value !== null) legs.push(foot.value);
  }
  const notices: Pick<ReturnType<typeof prepareHumanGuardFoot>, "warnings"> =
    warnings.length === 0 ? {} : { warnings };
  if (legs.length !== planned.length) return { success: false, value: null, errors, ...notices };
  const through: number = Math.min(end, ...legs.map((track: IAutoMovieMotionHumanPreparedLimb): number => track.end));
  const tracks: IAutoMovieMotionHumanPreparedTrack[] = [root, ...head, ...legs];
  const contacts: IAutoMovieMotionHumanPreparedContact[] = planned.flatMap(
      ({ side, step }: IHumanGuardFoot): IAutoMovieMotionHumanPreparedContact[] => [
        ...(step === undefined || side === airborne || step.start <= 0
          ? []
          : [
              {
                part: `${side}Foot` as const,
                kind: "plant" as const,
                start: 0,
                end: step.start / duration,
                support: { kind: "ground" as const },
              },
            ]),
        {
          part: `${side}Foot`,
          kind: "plant",
          start: (step?.end ?? 0) / duration,
          end: 1,
          support: { kind: "ground" },
        },
      ],
    );
  if (errors.length > 0) {
    if (through <= start) return { success: false, value: null, errors, ...notices };
    const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
      tracks: tracks.filter((track: IAutoMovieMotionHumanPreparedTrack): boolean => track.start < through)
        .map((track: IAutoMovieMotionHumanPreparedTrack): IAutoMovieMotionHumanPreparedTrack => ({ ...track, end: Math.min(track.end, through) })),
      contacts: contacts.filter((contact: IAutoMovieMotionHumanPreparedContact): boolean => contact.start * duration < through)
        .map((contact: IAutoMovieMotionHumanPreparedContact): IAutoMovieMotionHumanPreparedContact => ({ ...contact, start: contact.start * duration / through, end: Math.min(1, contact.end * duration / through) })),
      defaults: [clearance.use],
      variations,
    });
    return { success: false, value: { ...value, end: through }, errors, ...notices };
  }
  return { success: true, value: prepareHumanPart({
    tracks, contacts, defaults: [clearance.use], variations,
  }), ...notices };
}
