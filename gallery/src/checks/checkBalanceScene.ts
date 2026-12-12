import { AutoMovieEngineBoneIndex, AutoMovieEngineFilmTolerance, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieMotionHumanSegment } from "@automovie/interface";
import { strict as assert } from "node:assert";

import { requireSceneResult } from "./requireSceneResult";
import type { checkSceneTakes } from "./checkSceneTakes";

/** Read distinct response plans, planted slip support and the bus's real cue. */
export const checkBalanceScene: checkSceneTakes.IReader = {
  scene: "shove-and-topple",
  takes: [0, 2],
  read({ performance }): void {
    const track = performance.segments("walker");
    const slip = track.find(({ name }) => name === "slipOnIce");
    assert(slip);
    const start = cue(slip, "slipped");
    const caught = cue(slip, "caught");
    const pose = performance.bones("walker");
    const travel = (part: "leftFoot" | "rightFoot"): number => {
      const index = AutoMovieEngineBoneIndex[part];
      return AutoMovieEngineVector3.distance(pose(start)[index]!.worldPosition, pose(caught)[index]!.worldPosition);
    };
    assert(travel("leftFoot") > AutoMovieEngineFilmTolerance.SITE);
    assert(travel("rightFoot") <= AutoMovieEngineFilmTolerance.SITE);
    assert(cue(slip, "recovered") > caught);
    const responses = track.filter(({ name }) => name === "perturb");
    assert.equal(responses.length, 3);
    for (const [index, event] of ["peak", "caught", "down"].entries())
      assert(cue(responses[index]!, event) >= responses[index]!.offset);

    const brake = requireSceneResult(performance.time({ of: "bus:trajectory", event: "brake" }));
    const aisle: ReturnType<typeof performance.site> = performance.site("bus", "aisle");
    for (const subject of ["near", "far"]) {
      const segments = performance.segments(subject);
      const ride = segments.find(({ name }) => name === "ride");
      const reaction = segments.find(({ name }) => name === "perturb");
      assert(ride && reaction);
      assert(Math.abs(reaction.offset - brake - 0.01) <= 1e-9);
      assert(reaction.motion.events.some(({ name }) =>
        name === "peak" || name === "caught" || name === "down",
      ));
      const riding = cue(ride, "riding");
      const beforeBrake = brake - 0.1;
      const read = performance.bones(subject);
      const hips = AutoMovieEngineBoneIndex.hips;
      const at = (time: number) => read(time)[hips]!.worldPosition;
      assert(beforeBrake > riding);
      assert(at(beforeBrake).z - at(riding).z > 1, "the passenger moves with the actual bus");
      assert(Math.abs(
        at(beforeBrake).z - requireSceneResult(aisle(beforeBrake)).position.z -
        (at(riding).z - requireSceneResult(aisle(riding)).position.z),
      ) <= AutoMovieEngineFilmTolerance.SITE, "the standing marker follows the aisle's world frame");
    }
  },
};

/** An exact event on the actual actor's film clock. */
function cue(segment: IAutoMovieMotionHumanSegment, name: string): number {
  const event = segment.motion.events.find((event) => event.name === name);
  assert(event, `${segment.name} supplies ${name}`);
  return segment.offset + event.time;
}
