import { AutoMovieEngineText } from "@automovie/engine";
import type {
  AutoMovieMotionHumanChannel,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanSegment,
} from "@automovie/interface";

import { findHumanPersonSlot } from "../action-placement/findHumanPersonSlot";
import { prepareReadHumanDisplay } from "../frame-composition/prepareReadHumanDisplay";
import { refuseHumanMissing } from "../human-performance-reading/refuseHumanMissing";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";

/** Bind already placed trajectories without demanding any unplaced action. */
export function prepareTravelPeers(
  self: IHumanPerformanceState,
  subject: string,
): NonNullable<IAutoMovieMotionHumanActionContext["prepareTravelPeers"]> {
  let prepared: Map<string, IAutoMovieMotionHumanActionContext.ITravelPeer | null> | undefined;
  return (asked: readonly string[] | "all"): readonly IAutoMovieMotionHumanActionContext.ITravelPeer[] => {
    const names: readonly string[] = asked === "all"
      ? self.people.map(({ performer }: IAutoMovieMotionHumanSegment.IPerson): string => performer.subject)
      : asked;
    const peers: IAutoMovieMotionHumanActionContext.ITravelPeer[] = [];
    const saved: Map<string, IAutoMovieMotionHumanActionContext.ITravelPeer | null> =
      prepared ??= new Map();
    for (const name of [...new Set(names)].sort(AutoMovieEngineText.compareCodeUnits)) {
      if (name === subject) continue;
      const cached: IAutoMovieMotionHumanActionContext.ITravelPeer | null | undefined =
        saved.get(name);
      if (cached !== undefined) {
        if (cached !== null) peers.push(cached);
        continue;
      }
      const index: number = findHumanPersonSlot(self, name);
      if (index === -1)
        throw refuseHumanMissing(
          "performer",
          name,
          self.people.map(({ performer }: IAutoMovieMotionHumanSegment.IPerson): string => performer.subject),
          "avoid.subjects",
        );
      const person: IAutoMovieMotionHumanSegment.IPerson = self.people[index]!;
      if (person.segments.length === 0 && person.intended.length !== 0) {
        saved.set(name, null);
        continue;
      }
      self.placement?.active?.readPerformers.add(name);
      const channels: readonly AutoMovieMotionHumanChannel[] = ["root"];
      const read: (t: number) => IAutoMovieMotionHumanActionContext.IRoot = prepareReadHumanDisplay({
        ...person,
        segments: person.segments.map(
          (segment: IAutoMovieMotionHumanSegment): IAutoMovieMotionHumanSegment => ({ ...segment }),
        ),
        ready: undefined,
        entered: undefined,
      }, (t, segment): IAutoMovieMotionHumanActionContext.IRoot => {
        const posture: IAutoMovieMotionHumanPosture =
          segment?.composed.read(t, channels).posture ?? person.initial;
        return { position: posture.root, yaw: posture.yaw };
      });
      const knots: number[] = person.segments.flatMap(
        (segment: IAutoMovieMotionHumanSegment): number[] => [
          segment.entryTime,
          segment.end,
          ...segment.motion.events.map(({ time }): number => segment.offset + time),
          ...segment.motion.tracks.flatMap((track): number[] =>
            track.type === "root"
              ? track.position.times.map((time): number => segment.offset + time)
              : [],
          ),
        ],
      );
      const peer: IAutoMovieMotionHumanActionContext.ITravelPeer = { subject: name, body: person.performer.body, root: read, knots };
      saved.set(name, peer);
      peers.push(peer);
    }
    return peers;
  };
}
