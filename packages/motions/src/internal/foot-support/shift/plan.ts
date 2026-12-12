import {
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanShift,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanPostureHeading } from "../../body-kinematics/humanPostureHeading";
import { prepareArms as seatedHandsPrepareArms } from "../../body-kinematics/seated-hands/prepareArms";
import { contact as humanSupportFrameContact } from "../../carrier-support/human-support-frame/contact";
import { floor as humanSupportFrameFloor } from "../../carrier-support/human-support-frame/floor";
import type { ISeat as IPrepareSeatedMaterialSeat } from "../../material-contact/geometry/prepare-seated-material/ISeat";
import { refusal as prepareSeatedMaterialRefusal } from "../../material-contact/geometry/prepare-seated-material/refusal";
import { prepareSeatedMaterial } from "../../material-contact/geometry/prepareSeatedMaterial";
import { prepareHumanSampledTrajectory } from "../../posture-curves/sampling/prepareHumanSampledTrajectory";
import { prepareHumanFramePoint } from "../../reference-frames/prepareHumanFramePoint";
import { offset as seatedOffset } from "../../seated-placement/seated/offset";
import { preparePerched as seatedPreparePerched } from "../../seated-placement/seated/preparePerched";
import { prepareSocket as seatedPrepareSocket } from "../../seated-placement/seated/prepareSocket";
import { HUMAN_FOOT_BEARING } from "../HUMAN_FOOT_BEARING";
import { prepareStandFeet } from "../prepareStandFeet";
import { prepareStandingLegs } from "../prepareStandingLegs";
import { UNWEIGHT as SHIFT_UNWEIGHT } from "./UNWEIGHT";
import { slideSeconds } from "./slideSeconds";
import { travel as shiftTravel } from "./travel";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";

/*
 * Shifting along a bench while seated: the seat socket slides sideways along
 * the seat by the requested distance, while the feet stay planted and the hands
 * stay on the thighs.
 *
 * The goal is the socket's path; the root follows with the seated pitch kept,
 * and the legs and hands are solved by inverse kinematics. A seated person
 * edges along by unweighting the buttocks, not by lifting them off: the seat
 * bears throughout, sliding, so the body never stands on its feet alone with
 * its centre of mass behind them, and the socket keeps to the seat on the
 * slide's minimum-jerk share `s`; the slide lasts `0.6 + |d|` seconds for `d`
 * metres (provisional). The feet do not step, so a shift is limited to what the
 * planted legs allow sideways: 0.35 thigh lengths, which turns each thigh about
 * 19 degrees in abduction or adduction, inside their 30 degree range
 * (provisional); a longer shift is refused and takes several shifts, as people
 * edge along a bench a few tens of centimetres at a time.
 *
 * On a seat above 1.2 of the popliteal height, where a foot is off the floor,
 * the shift is refused: getting off and sitting down again moves the body
 * there.
 *
 * Events `seatOff` (the buttocks unweighted as the slide starts) and
 * `seatContact` (bearing fully again as it ends).
 */

/**
 * Plan a shift.
 * Parameter context: The action's context.
 * Returns: The plan.
 * When the shift exceeds the planted legs' side reach.
 */
export function plan(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanShift.IParams>,
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, null> {
  const body: IAutoMovieMotionHumanBody = context.body;
  const admitted = shiftTravel(body.measure.thigh, context.params.by);
  if (!admitted.success) return admitted;
  const by = admitted.value;
  const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
  const origin: IAutoMovieVector3 = seatedPrepareSocket(body)(entry);
  const offset: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    humanPostureHeading(entry),
    seatedOffset(body),
  );
  const under: number = humanSupportFrameFloor(body, context.entry);

  // The shift pushes off the feet planted on the floor, which a high seat takes off it.
  if (seatedPreparePerched(body)(context.entry, origin, under))
    return refuseHumanMotion({
      kind: "base",
      axis: "base",
      value: "a high seat",
      feasible: { kind: "alternatives", values: ["rise", "sit"] },
      reason: `a seated shift edges along on both planted feet, and this seat holds a foot off the floor`,
      fix: "get off the seat and sit down again where the shift would end",
    }, context.entry.time, origin);
  const goal: IAutoMovieVector3 = prepareHumanFramePoint({
    origin,
    yaw: entry.yaw,
  })({ x: by, y: 0, z: 0 });
  const travelX: number = goal.x - origin.x;
  const travelZ: number = goal.z - origin.z;
  const slide: number = slideSeconds(by);
  const duration: number = slide + (context.params.hold ?? 0.5);
  const { share }: AutoMovieEngineMotionSampling.IMinimumJerk =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const feet: Record<AutoMovieHumanSide, IAutoMovieVector3> =
    prepareStandFeet(body)(context.entry, entry.yaw).flat;
  const legged: ReturnType<ReturnType<typeof prepareStandingLegs>> =
    prepareStandingLegs(body)(entry.yaw);
  const lift: number = SHIFT_UNWEIGHT * slide;
  const set: number = (1 - SHIFT_UNWEIGHT) * slide;
  const free: ReturnType<typeof seatedHandsPrepareArms> =
    seatedHandsPrepareArms(body);
  const entered: IAutoMovieMotionHumanEntryState.ISupport | undefined =
    context.entry.supports.find(
      (contact: IAutoMovieMotionHumanEntryState.ISupport): boolean =>
        contact.part === "seat",
    );
  const support: IAutoMovieMotionHumanContactWindow.ISupport =
    entered?.support ?? humanSupportFrameContact(context, "seat");
  const materialSeat: ReturnType<typeof prepareSeatedMaterial> | undefined =
    support.kind === "prop" && support.point !== undefined
      ? prepareSeatedMaterial(context, {
          at: origin,
          yaw: entry.yaw,
          carrier: support.subject,
          point: support.point,
        })
      : undefined;
  if (materialSeat?.success === false) return materialSeat;
  const named: IPrepareSeatedMaterialSeat | undefined = materialSeat?.value;
  const warnings: IAutoMovieMotionError[] = [...(materialSeat?.warnings ?? [])];
  let failure: ReturnType<typeof refuseHumanMotion> | undefined;
  const correction: ((t: number) => number[]) | undefined =
    named === undefined
      ? undefined
      : prepareHumanSampledTrajectory({
          start: 0,
          end: slide,
          marks: [lift, set],
          sample: (t: number): readonly number[] => {
            if (failure !== undefined) return [0];
            const posture: IAutoMovieMotionHumanPosture = raw(t);
            const reading: ReturnType<IPrepareSeatedMaterialSeat["bearing"]> =
              named.bearing(posture, context.offset + t);
            if (!reading.success) {
              failure = reading;
              return [0];
            }
            warnings.push(...(reading.warnings ?? []));
            const bearing: IAutoMovieMotionHumanContactWindow.IMaterial | undefined = reading.value;
            if (bearing === undefined) {
              failure = refuseHumanMotion(prepareSeatedMaterialRefusal(
                "seat",
                support.kind === "prop" ? support.point : undefined,
              ), context.offset + t, posture.root);
              return [0];
            }
            return [-bearing.clearance / named.vertical];
          },
          tolerance: { kind: "absolute", absolute: 0.0005 },
          step: 1 / 120,
        });
  if (failure !== undefined) return withContactWarnings(failure, { warnings });
  const terminal: IAutoMovieMotionHumanPosture | undefined = named === undefined ? undefined : placed(slide);
  const reading: ReturnType<IPrepareSeatedMaterialSeat["bearing"]> | undefined =
    terminal === undefined ? undefined : named!.bearing(terminal, context.offset + slide);
  if (reading?.success === false) return withContactWarnings(reading, { warnings });
  warnings.push(...(reading?.warnings ?? []));
  const end: IAutoMovieMotionHumanContactWindow.IMaterial | undefined =
    reading?.value;
  if (
    named !== undefined &&
    (end === undefined || Math.abs(end.clearance) > HUMAN_FOOT_BEARING)
  )
    return withContactWarnings(refuseHumanMotion(prepareSeatedMaterialRefusal(
      "seat",
      support.kind === "prop" ? support.point : undefined,
    ), context.offset + slide, terminal?.root), { warnings });
  const value: IAutoMovieMotionHumanActionPlan = {
    end: duration,
    // A shift slides along the seat it was entered on and stays seated on
    // it (a base transition declares the base it ends in).
    base:
      context.entry.base.kind === "seated"
        ? context.entry.base
        : { kind: "seated" },
    events: [
      { name: "seatOff", time: lift },
      { name: "seatContact", time: set },
    ],
    contacts: [
      {
        part: "leftFoot",
        kind: "plant",
        start: 0,
        end: 1,
        support: humanSupportFrameContact(context, "leftFoot"),
      },
      {
        part: "rightFoot",
        kind: "plant",
        start: 0,
        end: 1,
        support: humanSupportFrameContact(context, "rightFoot"),
      },
      {
        part: "seat",
        kind: "seat",
        start: 0,
        end: end === undefined ? 1 : slide / duration,
        support,
      },
      ...(end === undefined
        ? []
        : [
            {
              part: "seat" as const,
              kind: "seat" as const,
              start: slide / duration,
              end: 1,
              support,
              material: end,
            },
          ]),
    ],
    posture: (t: number): IAutoMovieMotionHumanPosture => read(free, t),
  };
  return withContactWarnings({ success: true, value }, { warnings });

  /**
   * Socket and leg goals before the finite seat's height correction.
   */
  function raw(t: number): IAutoMovieMotionHumanPosture {
    return placed(t, false);
  }

  /**
   * Keep the ankles placed while the hull follows the receiving surface.
   */
  function placed(
    t: number,
    corrected: boolean = true,
  ): IAutoMovieMotionHumanPosture {
    const u: number = share(t / slide);
    const socket: IAutoMovieVector3 = {
      x: origin.x + travelX * u,
      y: origin.y + (corrected ? (correction?.(t)[0] ?? 0) : 0),
      z: origin.z + travelZ * u,
    };
    const root: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      socket,
      offset,
    );
    return { ...entry, root, limbs: legged(root, feet) };
  }

  /**
   * Follow the authored socket and observe the current legs at their plants.
   */
  function read(
    arms: ReturnType<typeof seatedHandsPrepareArms>,
    t: number,
  ): IAutoMovieMotionHumanPosture {
    const clamped: number = Math.min(duration, Math.max(0, t));
    return arms(placed(clamped), 1);
  }
}
