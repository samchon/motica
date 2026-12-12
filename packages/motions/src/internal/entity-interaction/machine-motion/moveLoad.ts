import {
  AutoMovieEngineEntity,
  AutoMovieEngineMotionFrame,
} from "@automovie/engine";
import type {
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionPose,
  IAutoMovieMotionProp,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { AutoMovieMotionMachine } from "../../../entity/AutoMovieMotionMachine";
import { articulate } from "../prop-motion/articulate";
import { holdEntityPlan } from "../../nonhuman-transport/holdEntityPlan";

/** Place the authored drives and bind the load to the displayed holder. */
export function moveLoad<Machine extends string, Load extends string>(
  props: AutoMovieMotionMachine.IHandling<Machine, Load>,
): AutoMovieMotionMachine.IHandlingResult<Machine, Load> {
  const { entity, placement, start, approach, carry, retreat } = props;
  const phases: readonly AutoMovieMotionMachine.IHandlingPhase<Machine>[] = [
    approach,
    ...carry,
    retreat,
  ];
  const result:
    IAutoMovieMotionProp.IArticulateResult<Machine> = articulate({
      entity,
      placement,
      tracks: phases.flatMap(
        ({ end, moves }, index): IAutoMovieMotionProp.ITrack<Machine>[] =>
          moves.map(
            ({ link, from, to }): IAutoMovieMotionProp.ITrack<Machine> => ({
              link,
              profile: {
                type: "minimum-jerk",
                start: phases[index - 1]?.end ?? start,
                end,
                from,
                to,
              },
            }),
          ),
      ),
    });
  function heldLoad(): IAutoMovieMotionEntityPlan<Load> {
    return holdEntityPlan(props.load, props.loadPlacement, start);
  }
  if (!result.success)
    return {
      ...result,
      value: { machine: result.value, load: heldLoad() },
    };
  const grip: number = approach.end;
  const release: number = carry.at(-1)!.end;
  const instants: IAutoMovieMotionEntityPlan.IInstant[] = [
    { name: "grip", time: grip },
    { name: "release", time: release },
  ];
  const initial: IAutoMovieRigidTransform = {
    position: { ...props.loadPlacement.position },
    rotation: { ...props.loadPlacement.rotation },
  };
  const mounted: ReturnType<typeof AutoMovieEngineMotionFrame.attach> =
    AutoMovieEngineMotionFrame.attach({
      child: (): IAutoMovieRigidTransform => initial,
      time: grip,
      parents: [
        {
          frame: AutoMovieEngineEntity.prepareReader(result.value).link(
            props.holder,
          ),
          weight: (): number => 1,
        },
      ],
    });
  if (!mounted.success)
    return { ...mounted, value: { machine: result.value, load: heldLoad() } };
  const attached = mounted.value;
  const placed: IAutoMovieRigidTransform = attached.transform(release);
  return {
    success: true,
    value: {
      machine: { ...result.value, instants },
      load: {
        entity: props.load,
        start: grip,
        end: release,
        cycles: [],
        instants: [...instants],
        rate: (): null => null,
        pose: (t: number): IAutoMovieMotionPose<Load> => ({
          root:
            t <= grip
              ? initial
              : t >= release
                ? placed
                : attached.transform(t),
          links: {},
          travels: {},
        }),
      },
    },
  };
}
