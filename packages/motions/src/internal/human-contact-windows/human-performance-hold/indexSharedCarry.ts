import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanSharedCarry,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { findHumanProp } from "../../action-placement/index";
import { sharedCarryFailure } from "../../assisted-transitions/sharedCarryFailure";
import { refuseHumanMissing } from "../../human-performance-reading/refuseHumanMissing";
import { recordHumanMotionFinding } from "../../human-refusal-diagnostics/recordHumanMotionFinding";
import type { IHumanPerformanceState } from "../../performance-state/IHumanPerformanceState";
import { prepareCopySharedFrame } from "./prepareCopySharedFrame";

/** Index independent paths before the placed actions read them. */
export function indexSharedCarry(
  input: IAutoMovieMotionHumanPerformance.IInput,
  self: Required<Pick<IHumanPerformanceState, "props" | "index" | "diagnostics">>,
): void {
  const cast: readonly string[] = input.performers.map(
    ({ subject }: typeof input.performers[number]): string => subject,
  );
  const carried: Set<IAutoMovieMotionHumanPerformanceState.IPropState> = new Set();
  for (const episode of input.sharedCarry ?? []) {
    const result: ReturnType<typeof index> = index(episode);
    if (!result.success) self.diagnostics.push(...result.errors);
  }
  for (const { prop, sharedCarry: episodes } of carried) {
    episodes.sort((a: typeof episodes[number], b: typeof episodes[number]): number => a.start - b.start);
    let accepted: number = 0;
    for (const episode of episodes) {
      const previous: IAutoMovieMotionHumanSharedCarry.IPreparedEpisode | undefined = episodes[accepted - 1];
      if (previous === undefined || previous.end < episode.start) {
        episodes[accepted++] = episode;
        continue;
      }
      self.diagnostics.push(...sharedCarryFailure(
        episode, "place nonoverlapping episodes on separate intervals", episode.start, prop.frame.position,
      ).errors);
    }
    episodes.length = accepted;
  }

  function index(episode: IAutoMovieMotionHumanSharedCarry.IPreparedEpisode): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
    const state: IAutoMovieMotionHumanPerformanceState.IPropState | undefined =
      findHumanProp(self, episode.prop);
    const axis: string = `sharedCarry.${episode.prop}`;
    if (state === undefined)
      throw refuseHumanMissing("prop", episode.prop, self.props.map(({ prop }: typeof self.props[number]): string => prop.subject), axis);
    for (const role of episode.roles)
      if (!cast.includes(role.subject)) throw refuseHumanMissing("performer", role.subject, cast, axis);
    const prop: IAutoMovieMotionHumanProp = state.prop;
    if (
      prop.fixed ||
      prop.motion !== undefined ||
      prop.soft !== undefined
    )
      return sharedCarryFailure(
        episode,
        "name a movable rigid prop with no independent motion callback",
        episode.start, prop.frame.position,
      );
    const [first, second]: typeof episode.roles = episode.roles;
    if (
      first.subject === second.subject ||
      first.handle === second.handle ||
      first.anchor === second.anchor ||
      episode.roles.some(
        (role: IAutoMovieMotionHumanSharedCarry.IPreparedRole): boolean =>
          !prop.affordances?.some(
            (site: IAutoMovieAffordance): boolean => site.id === role.handle && site.kind === "handle",
          ),
      )
    )
      return sharedCarryFailure(
        episode,
        "name two performers, different handles and separate played anchors",
        episode.start, prop.frame.position,
      );
    if (
      episode.start < 0 ||
      episode.start !== Math.min(first.start, second.start) ||
      episode.end !== Math.max(first.end, second.end) ||
      episode.roles.some(
        (role: IAutoMovieMotionHumanSharedCarry.IPreparedRole): boolean => role.start > episode.settled || role.end < episode.settled,
      ) ||
      Math.max(first.start, second.start) >= Math.min(first.end, second.end)
    )
      return sharedCarryFailure(
        episode,
        "give overlapping grip intervals through settling, with exact first and last seconds",
        episode.start, prop.frame.position,
      );
    const copy: ReturnType<typeof prepareCopySharedFrame> =
      prepareCopySharedFrame(episode);
    const settled: number = episode.settled;
    const rest: ReturnType<typeof copy> = copy(settled);
    if (!rest.success) return rest;
    const settledFrame: IAutoMovieRigidTransform = rest.value;
    const prepared: IAutoMovieMotionHumanSharedCarry.IPreparedEpisode = {
      ...episode,
      roles: [{ ...first }, { ...second }],
      frame: (t: number): IAutoMovieRigidTransform => {
        if (t >= settled)
          return { position: { ...settledFrame.position }, rotation: { ...settledFrame.rotation } };
        const sample: ReturnType<typeof copy> = copy(t);
        if (sample.success) return sample.value;
        for (const finding of sample.errors) recordHumanMotionFinding(self, finding);
        return { position: { ...prop.frame.position }, rotation: { ...prop.frame.rotation } };
      },
    };
    carried.add(state);
    state.sharedCarry.push(prepared);
    return { success: true, value: undefined };
  }
}
