import { AutoMovieEngineMotionHop } from "@automovie/engine";
import type {
  IAutoMovieMotionPose,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { AutoMovieMotionFixture } from "../../../entity/AutoMovieMotionFixture";
import { holdEntityPlan } from "../../nonhuman-transport/holdEntityPlan";
import { admitFixtureRange } from "../fixtureAdmission-operations/admitFixtureRange";
import { refuseFixture } from "../fixtureAdmission-operations/refuseFixture";

/**
 * Bounce a pogo stick repeatedly against one fixed ground point.
 *
 * @see {@link AutoMovieEngineMotionHop.prepare} for the spring and flight phases.
 * @see {@link https://github.com/erincatto/box2d/blob/178495ba35695aefe9c321e569d2277f06db3b90/src/prismatic_joint.c | Box2D's axial spring and joint limits, MIT}
 * @see {@link https://github.com/ethz-adrl/towr/blob/d6c6787aba07302b44cb6e19b9356abdb34be594/towr/src/monoped_gait_generator.cc | TOWR's alternating support and flight, BSD-3-Clause}
 */
export function pogo<Link extends string>(
  props: AutoMovieMotionFixture.IPogo<Link>,
): AutoMovieMotionFixture.IPogoResult<Link> {
  const { entity, tip, start, hop }: AutoMovieMotionFixture.IPogo<Link> = props;
  const entry: IAutoMovieRigidTransform | null = hop.ground === undefined && hop.leg > 0
    ? { position: { ...hop.origin, y: hop.origin.y + hop.leg }, rotation: { x: 0, y: 0, z: 0, w: 1 } }
    : null;
  const joint = entity.rig.bones.find(({ bone }) => bone === tip)?.joint;
  if (
    joint?.type !== "prismatic" ||
    joint.coupling !== undefined ||
    joint.interlock !== undefined
  ) {
    const reason: string = "The tip requires an independent prismatic joint.";
    const fix: string = "Name a free prismatic tip link with travel along +Y.";
    if (entry !== null)
      return refuseFixture({ entity, placement: entry }, "pogo", start,
        { axis: "tip", value: tip, feasible: null, reason, fix });
    return {
      success: false,
      value: null,
      errors: [{
        domain: "motion", kind: "affordance", severity: "error", performer: entity.id, act: "pogo", instance: 0,
        axis: "tip", path: "$input.tip", value: tip, feasible: null, reason, expected: fix, fix,
        location: { subject: entity.id, filmTime: start },
      }],
    };
  }
  const result = AutoMovieEngineMotionHop.prepare({
    ...hop,
    direction: { x: 0, y: 0, z: 1 },
    distance: 0,
  });
  if (!result.success)
    return {
      ...result, value: entry === null ? null : holdEntityPlan(entity, entry, start),
      errors: result.errors.map((error) => ({
        ...error, location: { subject: entity.id, filmTime: start, ...(entry === null ? {} : { point: entry.position }), ...error.location },
      })),
    };
  const { end, hops, instants, at, sample } = result.value;
  const { min, max } = joint.limit;
  const compression: number = hops[0]!.compression;
  const travelRefusal =
    admitFixtureRange("tip.limit.min", min, null, 0, "m", min <= 0) ??
    admitFixtureRange(
      "tip.limit.max", max, compression, null, "m", max >= compression,
    );
  if (travelRefusal !== null)
    return refuseFixture({ entity, placement: sample(0).frame.transform }, "pogo", start, travelRefusal);
  const length: number = hop.leg;
  const endTime: number = start + end;
  const cues = instants.map(({ time, label }) => ({
    time: start + time,
    name: label,
  }));
  if (cues.some(({ time }, index) => index > 0 && time <= cues[index - 1]!.time))
    return refuseFixture({ entity, placement: sample(0).frame.transform }, "pogo", start, {
      axis: "start",
      value: start,
      feasible: null,
      reason: "The placed hop cues cannot be distinguished on the film clock.",
      fix: "Use a start closer to zero.",
    });
  const local = (t: number): number => (t === endTime ? end : t - start);
  return {
    ...result,
    value: {
      entity,
      start,
      end: endTime,
      cycles: [],
      instants: cues,
      pose: (t: number): IAutoMovieMotionPose<Link> => {
        const { frame, leg } = sample(local(t));
        return {
          root: frame.transform,
          links: {},
          travels: { [tip]: length - leg } as IAutoMovieMotionPose<Link>["travels"],
        };
      },
      rate: (t: number) => at(local(t)),
    },
  };
}
