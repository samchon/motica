import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanHostageHold,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanCustody } from "../../authoring/AutoMovieMotionHumanCustody";
import { AutoMovieMotionHumanDominance } from "../../authoring/AutoMovieMotionHumanDominance";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { AutoMovieMotionHumanStep } from "../../authoring/AutoMovieMotionHumanStep";
import { prepareHumanSupportedAction } from "../base/prepareHumanSupportedAction";
import { walkOrigin } from "../step-authoring/prepare-step-locomotion/walkOrigin";

/**
 * Hold a hostage from behind, with or without a weapon presented, and walk
 * backward with them.
 */
export function hostageHold(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanHostageHold.IParams>,
): ReturnType<typeof prepareHumanSupportedAction> {
  const { partner, arm, weapon, back, speed, duration } = context.params;
  // The weapon hand, the dominant one when unnamed; the other arm holds.
  const armed: AutoMovieHumanSide = AutoMovieMotionHumanDominance.hand(
    context,
    weapon?.hand,
  );
  const holding: AutoMovieHumanSide = AutoMovieMotionHumanDominance.other(
    armed,
  );
  const distance: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareDistance>> =
    AutoMovieMotionHumanFrame.prepareDistance(context, {
      from: {
        type: "link",
        link: `${holding}Hand`,
      },
      to: { type: "site", entity: partner, site: "sternum" },
    })(0);
  if (!distance.success) return distance;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"reach" | "held" | "loosed">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      {
        name: "reach",
        length: {
          type: "transport",
          reach: distance.value,
        },
        event: false,
      },
      { name: "held", length: duration ?? 3, still: true, fixed: true },
      { name: "loosed", length: 0.5 },
    ],
  });
  if (!clock.success) return withContactWarnings(clock, distance);
  const phases: IAutoMovieMotionHumanPhases<"start" | "reach" | "held" | "loosed" | "end"> = clock.value;
  const support: Parameters<typeof prepareHumanSupportedAction>[2] =
    back === undefined || back === 0
      ? { success: true as const, value: AutoMovieMotionHumanBase.entered(context, { phases }) }
      : AutoMovieMotionHumanStep.locomote(context, {
          phases,
          mode: "backpedal",
          path: [
            AutoMovieEngineVector3.add(
              walkOrigin(context.entry),
              AutoMovieEngineVector3.scale(
                AutoMovieEngineVector3.fromHeading(context.entry.posture.yaw),
                -back,
              ),
            ),
          ],
          ...(speed !== undefined ? { speed } : {}),
          start: "held",
          end: "loosed",
        });
  return prepareHumanSupportedAction(context, phases, withContactWarnings(support, distance, clock), (base: IAutoMovieMotionHumanPreparedPart): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> => {
  const readPartner: ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt> = AutoMovieMotionHumanFrame.prepareAt(context, {
    target: { type: "root", entity: partner },
  });
  const retreats: boolean = back !== undefined && back !== 0;
  const held: ReturnType<typeof readPartner> | undefined = retreats ? readPartner(phases.time("held")) : undefined;
  if (held?.success === false) return held;
  const loosed: ReturnType<typeof readPartner> | undefined = retreats ? readPartner(phases.time("loosed")) : undefined;
  if (loosed?.success === false) return withContactWarnings(loosed, held);
  const partnerMoves: boolean = held !== undefined && loosed !== undefined &&
    AutoMovieEngineVector3.distance(held.value.position, loosed.value.position) > 1e-6;
  const tracking: Partial<Pick<Parameters<typeof AutoMovieMotionHumanReach.arm>[1], "beneath" | "keep">> =
    partnerMoves
      ? { beneath: base, keep: { subjects: [] as const } }
      : back !== undefined && back !== 0
        ? { keep: { subjects: [] as const } }
        : {};
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    // Once the arms let go, the holder may leave for anything.
    interrupts: {
      any: [
        { window: { start: "loosed", end: 1 }, kind: "inertialize", entry: 0 },
      ],
    },
    phases,
    base,
    parts: [
      AutoMovieMotionHumanReach.arm(context, {
        phases,
        ...tracking,
        side: holding,
        stages: [
          {
            type: "goal",
            goal: {
              effector: {
                type: "hand",
                side: holding,
                surface: "palm",
              },
              target: {
                type: "site",
                entity: partner,
                site: arm === "neck" ? "throat" : "sternum",
              },
              offset: {
                position: { x: 0, y: 0, z: 0 },
                rotation: AutoMovieEngineQuaternion.prepareAxisAngle({
                  x: 0,
                  y: 1,
                  z: 0,
                })(armed === "left" ? -90 : 90),
              },
              track: "live",
            },
            start: "held",
            end: "loosed",
          },
        ],
        back: "end",
      }),
      ...(weapon === undefined
        ? []
        : [
            AutoMovieMotionHumanCustody.prepareCarry(context, {
              phases,
              prop: weapon.prop,
              sides: [armed],
              start: "start",
              end: "end",
            }),
            AutoMovieMotionHumanReach.arm(context, {
              phases,
              ...tracking,
              side: armed,
              stages: [
                {
                  type: "goal",
                  goal: {
                    effector: {
                      type: "held",
                      prop: weapon.prop,
                      site: weapon.point,
                    },
                    target: {
                      type: "site",
                      entity: partner,
                      site: weapon.region ?? "templeRight",
                    },
                    track: "live",
                  },
                  start: "held",
                  end: "loosed",
                },
              ],
              back: "end",
            }),
          ]),
    ],
    decisive: "held",
  }), held, loosed);
  });
}
