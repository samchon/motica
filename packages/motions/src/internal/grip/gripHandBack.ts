import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";

import type { AutoMovieMotionHumanGrip } from "../../authoring/AutoMovieMotionHumanGrip";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { AutoMovieMotionHumanSlot } from "../../authoring/AutoMovieMotionHumanSlot";
import { prepareHandBackTurn } from "./prepareHandBackTurn";

/**
 * Rest the back of an open hand on the performer's own body.
 */
export function gripHandBack<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: AutoMovieMotionHumanGrip.IHandBack<Instant>,
): ReturnType<typeof AutoMovieMotionHumanReach.arm<Instant>> {
  const { phases, side, site, contact, release, back }: AutoMovieMotionHumanGrip.IHandBack<Instant> =
    props;
  const reached: ReturnType<typeof AutoMovieMotionHumanReach.arm<Instant>> =
    AutoMovieMotionHumanReach.arm(context, {
      phases,
      side,
      back,
      ...(props.elbow === undefined ? {} : { elbow: props.elbow }),
      shape: "flat",
      stages: [
        {
          type: "goal",
          start: contact,
          end: release,
          touch: true,
          goal: {
            effector: { type: "hand", side, surface: "handBack" },
            target: { type: "site", site },
            align: "contact",
            offset: {
              position: { x: 0, y: 0, z: 0 },
              rotation: prepareHandBackTurn(props.turn),
            },
          },
        },
      ],
    });
  if (!reached.success) return reached;
  const arm: IAutoMovieMotionHumanPreparedPart = reached.value;
  const start: number = phases.time(contact);
  const end: number = phases.time(release);
  const slot: IAutoMovieMotionHumanPreparedPart =
    AutoMovieMotionHumanSlot.claim(context, {
      phases,
      entity: context.subject,
      site,
      role: "grip",
      side,
      start: contact,
      end: release,
    });
  const value: IAutoMovieMotionHumanPreparedPart = {
    ...arm,
    claims: [...arm.claims, ...slot.claims],
    events: [
      ...arm.events,
      { name: "grip", time: start },
      { name: "release", time: end },
    ],
    contacts: [
      ...arm.contacts,
      {
        part: `${side}Hand`,
        kind: "grip",
        start: start / phases.end,
        end: end / phases.end,
        region: side === "left" ? "handBackLeft" : "handBackRight",
        support: {
          kind: "person",
          subject: context.subject,
          type: "region",
          region: site,
        },
      },
    ],
  };
  return { ...reached, value };
}
