import { refuseFixture } from "../fixtureAdmission-operations/refuseFixture";
import type { IFixtureFinding } from "../fixtureAdmission-operations/IFixtureFinding";
import {
  AutoMovieEngineKeyframeSearch,
  AutoMovieEngineMotionSampling,
} from "@automovie/engine";
import type {
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionFixture,
  IAutoMovieMotionPose,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { admitFixtureRange } from "../fixtureAdmission-operations/admitFixtureRange";
import type { IRock } from "./seesaw-operations/IRock";
import { beamStops } from "./seesaw-operations/beamStops";
import { spaced } from "./seesaw-operations/spaced";

/** Rock a seesaw between its ground stops on a rider's push-off cues. */
export function seesaw<Link extends string>(
  props: IAutoMovieMotionFixture.ISeesawProps<Link>,
): IAutoMovieMotionFixture.IResult<Link> {
  const root: IAutoMovieRigidTransform = props.placement;
  const refused: IFixtureFinding | null =
    beamStops(props) ??
    admitFixtureRange(
      "rock",
      props.rock,
      0,
      null,
      "s",
      props.rock > 0,
    );
  if (refused !== null) return refuseFixture(props, "seesaw", props.settle, refused);
  const spacing = spaced(props);
  const { settle, rock, limit } = props;
  const pushes: readonly number[] = spacing === null ? props.pushes : props.pushes.slice(0, spacing.index);
  // Prepare each rock's starting side. A read needs only the latest rock.
  const rocks: IRock[] = [
    { start: settle, from: 0, to: limit },
    ...pushes.map((start: number, index: number): IRock => {
      const from: number = index % 2 === 0 ? limit : -limit;
      return { start, from, to: -from };
    }),
  ];
  const rocking: ReturnType<
    typeof AutoMovieEngineKeyframeSearch.prepareFirstAfter
  > = AutoMovieEngineKeyframeSearch.prepareFirstAfter(
    rocks.length,
    (index: number): number => rocks[index]!.start,
  );
  const {
    share,
  }: ReturnType<typeof AutoMovieEngineMotionSampling.prepareMinimumJerk> =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  function angle(t: number): number {
    const phase: IRock | undefined = rocks[rocking(t) - 1];
    if (phase === undefined) return 0;
    return (
      phase.from + (phase.to - phase.from) * share((t - phase.start) / rock)
    );
  }
  const value: IAutoMovieMotionEntityPlan<Link> = {
      entity: props.entity,
      start: -Infinity,
      end: spacing === null ? Infinity : (pushes.at(-1) ?? settle) + rock,
      pose: (t: number): IAutoMovieMotionPose<Link> => ({
        root,
        links: {},
        travels: { [props.beam]: angle(t) } as Partial<Record<Link, number>>,
      }),
      rate: (): null => null,
      cycles: [],
      instants: [
        { name: "release", time: settle },
        { name: "landed", time: settle + rock },
        ...pushes.flatMap(
          (at: number, k: number): IAutoMovieMotionEntityPlan.IInstant[] => [
            { name: `push${k + 1}`, time: at },
            { name: `land${k + 1}`, time: at + rock },
          ],
        ),
      ],
  };
  return spacing === null ? { success: true, value } : refuseFixture(props, "seesaw", spacing.value, spacing, value);
}
