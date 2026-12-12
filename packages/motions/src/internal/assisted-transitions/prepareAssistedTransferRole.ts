import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidRegion,
  IAutoMovieMotionFrameTargetOffset,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAssistedTransfer,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanGrip } from "../../authoring/AutoMovieMotionHumanGrip";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { GET_UP_POSES } from "../../internal/floor-support/recovery/GET_UP_POSES";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareHumanSupportedAction } from "../base/prepareHumanSupportedAction";
import { standQuietKey } from "../locomotion/standQuietKey";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { IDENTITY } from "../reference-frames/IDENTITY";
import { SIDES } from "../reference-frames/SIDES";
import { EVENTS } from "./prepare-assisted-transfer-role/EVENTS";
import type { ISeat } from "./prepare-assisted-transfer-role/ISeat";
import { PHASE } from "./prepare-assisted-transfer-role/PHASE";
import { STEPS } from "./prepare-assisted-transfer-role/STEPS";
import type { Step } from "./prepare-assisted-transfer-role/Step";
import type {
  TransferInstant,
} from "./prepare-assisted-transfer-role/TransferInstant";
import { at } from "./prepare-assisted-transfer-role/at";
import { local } from "./prepare-assisted-transfer-role/local";
import { offset } from "./prepare-assisted-transfer-role/offset";
import { seated } from "./prepare-assisted-transfer-role/seated";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/**
 * One role of a helped transfer from one seat to another, a chair to a care
 * seat: the helped person rises, pivots on its feet and sits on the second
 * seat while holding the helper's hand; the helper stands facing it and holds
 * the reached palm.
 *
 * The helped body is carried from stance to stance by its supports
 * (`AutoMovieMotionHumanBase.hang`): seated on the first seat with both feet
 * on the floor, standing on the feet alone, the leading foot then the other
 * set before the second seat as the body turns to its heading, and seated on
 * the second seat, each new support bearing before the old one lets go. Its
 * hand reaches the stated clasp point by `clasped` and holds it in front of
 * its trunk until `destinationSupported`: the clasp is fixed in the chest's
 * frame where it lies at the action's start, so it moves with the trunk
 * through the stand, the pivot and the sit (`AutoMovieMotionHumanReach.arm`;
 * the palm-to-palm clasp at the front of the gait belt of an assisted
 * stand-pivot transfer, QCHF Restorative Nursing trajectory), and the helper's
 * hand grips that palm where it is at every second, with the palms opposed
 * and the helper free to turn within the plane of the clasp
 * (`AutoMovieMotionHumanGrip.on`). The paired measurements of Riccoboni et
 * al. (2021, https://pubmed.ncbi.nlm.nih.gov/33070065/) observe the helper
 * and the occupant separately over the same motion, as these two roles do.
 *
 * Seven phases of `duration` each (0.55 s when absent), their instants the
 * events `sourceSupported`, `clasped`, `standingTogether`, `leadingFoot`,
 * `destinationFeet`, `destinationSupported` and `released`. The helped act
 * ends seated on the second seat.
 *
 * Refused: `duration` not above 0 (`parameter`); a seat the prop does not
 * declare as a bounded seat, one not level or above 0.4 of the stature, a
 * station past the seat's edge (`affordance` on `from` or `to`); the same
 * prop for both seats, or a helped person not seated on the first
 * (`affordance` on `to` or `from`).
 */
export function prepareAssistedTransferRole(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanAssistedTransfer.IRoleParams>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const params: IAutoMovieMotionHumanAssistedTransfer.IRoleParams =
    context.params;
  const phaseLength: number = params.duration ?? PHASE;
  if (phaseLength <= 0)
    return {
      success: false,
      value: null,
      errors: [toHumanMotionError({
        kind: "parameter",
        axis: "duration",
        value: phaseLength,
        reason: "The transfer's phases require a positive duration.",
        fix: "Give each phase a duration greater than zero.",
        feasible: { kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum" },
      }, context.offset)],
    };
  const side: AutoMovieHumanSide = params.hand ?? "right";
  const palm: AutoMovieHumanoidRegion =
    side === "left" ? "palmLeft" : "palmRight";
  const clock: IAutoMovieResult<IAutoMovieMotionHumanPhases<TransferInstant>, IAutoMovieMotionError, null> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: STEPS.map((name: Step): IAutoMovieMotionHumanPhases.IPhase<Step> => ({
        name,
        length: phaseLength,
        fixed: true,
      })),
      names: EVENTS,
    });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<TransferInstant> = clock.value;
  if (params.role === "helper")
    return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: AutoMovieMotionHumanBase.entered(context, { phases }),
      parts: [
        AutoMovieMotionHumanGrip.on(context, {
          phases,
          target: { type: "site", entity: params.partner, site: palm },
          side,
          freedom: {
            type: "slab",
            normal: context.body.surfaces.sockets[palm].normal,
          },
          time: "stand",
          release: "release",
          back: "end",
        }),
      ],
    }), clock);

  const sourceSeat: ReturnType<typeof seated> = seated(context, "from");
  const destinationSeat: ReturnType<typeof seated> = seated(context, "to");
  const warnings: IAutoMovieMotionError[] = [
    ...(clock.warnings ?? []),
    ...(sourceSeat.warnings ?? []), ...(destinationSeat.warnings ?? []),
  ];
  if (!sourceSeat.success || !destinationSeat.success)
    return {
      success: false,
      value: null,
      errors: [
        ...(sourceSeat.success ? [] : sourceSeat.errors),
        ...(destinationSeat.success ? [] : destinationSeat.errors),
      ],
      ...(warnings.length === 0 ? {} : { warnings }),
    };
  const from: ISeat = sourceSeat.value;
  const to: ISeat = destinationSeat.value;
  if (from.site.entity === to.site.entity)
    return refuse(
      "to",
      params.to.prop,
      "the destination must be a distinct staged seat",
    );
  // The seat the helped person sits on, read where the pelvis already bears.
  type Observation = ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>>;
  const pelvis: Observation = AutoMovieMotionHumanFrame.prepareAt(context, {
    target: { type: "site", site: "seat" },
  })(0);
  if (!pelvis.success) return withContactWarnings(pelvis, { warnings });
  warnings.push(...(pelvis.warnings ?? []));
  const sitting: IAutoMovieVector3 = pelvis.value.position;
  if (
    context.entry.base.kind !== "seated" ||
    context.entry.base.seat === undefined ||
    AutoMovieEngineVector3.distance(context.entry.base.seat.at, from.edge) >
      0.01
  )
    return refuse(
      "from",
      params.from.point,
      "the helped person must already be seated on the named source seat",
    );
  const soles: IAutoMovieVector3[] = [];
  for (const foot of SIDES) {
    const sole: Observation = AutoMovieMotionHumanFrame.prepareAt(context, {
      target: { type: "site", site: foot === "left" ? "soleLeft" : "soleRight" },
    })(0);
    if (!sole.success) return withContactWarnings(sole, { warnings });
    warnings.push(...(sole.warnings ?? []));
    soles.push(sole.value.position);
  }
  const feet: readonly IAutoMovieMotionHumanBase.IHold[] = SIDES.map(
    (foot: AutoMovieHumanSide, i: number): IAutoMovieMotionHumanBase.IHold => ({
      effector: { type: "foot", side: foot },
      target: { type: "surface", under: soles[i]! },
    }),
  );
  // The feet before the second seat keep the entry's stance width.
  const spacing: number =
    AutoMovieEngineVector3.distance(soles[0]!, soles[1]!) / 2;
  const landed: readonly IAutoMovieMotionHumanBase.IHold[] = SIDES.map(
    (foot: AutoMovieHumanSide): IAutoMovieMotionHumanBase.IHold => ({
      effector: { type: "foot", side: foot },
      target: {
        type: "surface",
        under: at(
          to.frame,
          {
            x: to.along + (foot === "left" ? spacing : -spacing),
            y: 0,
            z: to.station,
          },
        ),
      },
    }),
  );
  const source: IAutoMovieMotionHumanBase.IHold = {
    effector: { type: "pelvis" },
    target: offset(from.site, local(from.frame, sitting)),
  };
  const destination: IAutoMovieMotionHumanBase.IHold = {
    effector: { type: "pelvis" },
    target: offset(to.site, { x: to.along, y: 0, z: -to.station }),
  };
  const stood: IAutoMovieMotionHumanBase.IHangStance<TransferInstant>["prefer"] =
    standQuietKey(context.body);
  const sit: IAutoMovieMotionHumanBase.IHangStance<TransferInstant>["prefer"] =
    GET_UP_POSES.sit;
  const turn: number = to.turn;
  // The clasp rides the helped trunk once it is made: held at the front of
  // the body through the stand, the step and pivot and the sit, as the
  // caregiver grasps the resident's hand "palm to palm" with "the front of
  // the gait belt" and they "step/pivot toward the surface" (Quality Care
  // Health Foundation, Restorative Nursing Program Certification Trajectory,
  // Medicine LibreTexts 3.7.3.2 "Assist and Dependent Transfers", public
  // domain). The hand's goal is the clasp fixed in the chest's frame where
  // it lies at the action's start, read live as an attached body rides its
  // link (moveit2 5399d2990c18, moveit_core/robot_state/src/attached_body.cpp),
  // so the clasp moves with the trunk and the helper's grip follows the palm.
  const torso: Observation = AutoMovieMotionHumanFrame.prepareAt(
    context,
    { target: { type: "link", link: "chest" } },
  )(0);
  if (!torso.success) return withContactWarnings(torso, { warnings });
  warnings.push(...(torso.warnings ?? []));
  const chest: IAutoMovieRigidTransform = torso.value;
  const inverse: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
    chest.rotation,
  );
  const clasp: IAutoMovieMotionFrameTargetOffset = {
    type: "offset",
    of: { type: "link", link: "chest" },
    transform: {
      position: AutoMovieEngineQuaternion.rotateVector(
        inverse,
        AutoMovieEngineVector3.subtract(params.clasp, chest.position),
      ),
      rotation: AutoMovieEngineQuaternion.multiply(inverse, IDENTITY),
    },
  };
  const support: ReturnType<typeof AutoMovieMotionHumanBase.hang> = AutoMovieMotionHumanBase.hang(context, {
    phases,
    stances: [
      { time: "clasp", holds: [source, ...feet] },
      { time: "stand", holds: [source, ...feet] },
      { time: "lead", holds: [...feet], prefer: stood },
      { time: "follow", holds: [landed[0]!, feet[1]!], turn, prefer: stood },
      { time: "sit", holds: [...landed], turn, prefer: stood },
      { time: "release", holds: [destination, ...landed], turn, prefer: sit },
      { time: "end", holds: [destination, ...landed], turn, prefer: sit },
    ],
  });
  return withContactWarnings(prepareHumanSupportedAction(context, phases, support.success
    ? { ...support, value: { ...support.value, ends: { kind: "seated", seat: to.seat } } }
    : support, placeClasp), { warnings });

  function placeClasp(base: IAutoMovieMotionHumanPreparedPart): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
    const arm: ReturnType<typeof AutoMovieMotionHumanReach.arm> = AutoMovieMotionHumanReach.arm(context, {
      phases,
      side,
      stages: [
        {
          type: "goal",
          goal: {
            effector: { type: "hand", side },
            target: clasp,
            track: "live",
          },
          start: "stand",
          end: "release",
        },
      ],
      back: "end",
    });
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: arm.success ? [
        arm,
        prepareHumanPart({
          contacts: [
            {
              part: `${side}Hand`,
              kind: "grip",
              start: phases.time("stand") / phases.end,
              end: phases.time("release") / phases.end,
              support: {
                kind: "person",
                subject: params.partner,
                type: "region",
                region: palm,
              },
            },
          ],
        }),
      ] : [arm],
      yields: ["head"],
    });
  }

  function refuse(axis: string, value: unknown, reason: string): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
    return {
      success: false,
      value: null,
      ...(warnings.length === 0 ? {} : { warnings }),
      errors: [toHumanMotionError({
        kind: "affordance",
        performer: context.subject,
        axis,
        value,
        reason,
        fix: "stage a level chair and care seat with named bounded seats, the helped person seated on the first",
      }, context.offset)],
    };
  }
}
