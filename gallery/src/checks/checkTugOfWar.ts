import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type { IAutoMovieMotionHumanSegment, IAutoMovieVector3 } from "@automovie/interface";
import { strict as assert } from "node:assert";

import { playgroundRefusal } from "../playground/package/playgroundRefusal";
import type { checkSceneTakes } from "./checkSceneTakes";

/** Observe the cord, hand contact and both actors on the baked rehearsal. */
export const checkTugOfWar: checkSceneTakes.IReader = {
  scene: "tug-of-war",
  takes: [0, 2],
  read({ baked, performance }): void {
    const rope = baked.textiles?.find(({ subject }) => subject === "tug-rope");
    assert(rope?.part === "line" && rope.status === "solved");
    const routes = ["ari", "bez"].map((subject) => {
      const action = performance.segments(subject).find(({ name }) => name === "pullRope");
      assert(action, `${subject} plays the material draw`);
      return action;
    });
    const grasped = cue(routes[0]!, "grasped");
    const pulled = cue(routes[0]!, "pulled");
    const released = cue(routes[0]!, "released");
    assert(Math.abs(grasped - 0.9) <= 1e-9);
    assert(Math.abs(pulled - 1.62) <= 1e-9);
    assert(Math.abs(released - 2.07) <= 1e-9);
    assert(Math.abs(cue(routes[1]!, "grasped") - grasped) <= 1e-9);
    assert(Math.abs(cue(routes[1]!, "pulled") - pulled) <= 1e-9);
    assert(Math.abs(cue(routes[1]!, "released") - released) <= 1e-9);

    const index = Math.ceil(pulled * baked.track.fps);
    const heldTime = index / baked.track.fps;
    assert(heldTime < released, "the baked take samples both grips before release");
    const drawn = rope.frames[index]?.mesh.positions;
    const opening = rope.frames[0]?.mesh.positions;
    assert(drawn && opening && drawn.length === 31 * 3);
    assert(opening[45]! - drawn[45]! > AutoMovieEngineFilmTolerance.SITE,
      "the rope's middle actually travels toward the pulling end");

    for (const [i, subject] of ["ari", "bez"].entries()) {
      const actor = performance.performers.find((actor) => actor.subject === subject);
      assert(actor);
      const action = routes[i]!;
      assert(action.motion.contacts.every(({ support }) => support.kind !== "person"));
      const bones = performance.bones(subject);
      const feetAtGrasp = bones(grasped);
      const held = bones(heldTime);
      for (const [side, particle] of [["Left", i === 0 ? 30 : 0], ["Right", i === 0 ? 28 : 2]] as const) {
        const lower = side === "Left" ? "left" : "right";
        const grip = action.motion.contacts.find(({ part, kind }) => part === `${lower}Hand` && kind === "grip");
        assert(grip?.support.kind === "prop" && grip.support.subject === "tug-rope");
        assert.equal(grip.support.materialParticle, particle);
        assert(heldTime < action.offset + grip.end * action.motion.end);

        const hand = held[AutoMovieEngineBoneIndex[`${lower}Hand`]]!;
        const socket = actor.body.surfaces.sockets[`grip${side}`];
        const gripPosition = AutoMovieEngineVector3.add(hand.worldPosition,
          AutoMovieEngineQuaternion.rotateVector(hand.worldRotation, socket.point));
        const material: IAutoMovieVector3 = { x: drawn[3 * particle]!, y: drawn[3 * particle + 1]!, z: drawn[3 * particle + 2]! };
        assert(AutoMovieEngineVector3.distance(material, gripPosition) <= AutoMovieEngineFilmTolerance.SITE,
          `${subject}'s ${lower} hand keeps the baked material contact`);

        const foot = AutoMovieEngineBoneIndex[`${lower}Foot`];
        assert(AutoMovieEngineVector3.distance(feetAtGrasp[foot]!.worldPosition, held[foot]!.worldPosition)
          <= AutoMovieEngineFilmTolerance.SITE, `${subject} stays planted through the draw`);
      }
      assert((["left", "right"] as const).some((side) => {
        const reader = performance.softLoad("tug-rope", subject, side);
        if (!reader.success) assert.fail(playgroundRefusal(reader.errors, reader.warnings).message);
        const load = reader.value(heldTime);
        return load.x ** 2 + load.y ** 2 + load.z ** 2 > 0;
      }), `${subject} receives material load through the rope`);
    }
  },
};

/** Read the cue on the action's placed film clock. */
function cue(action: IAutoMovieMotionHumanSegment, name: string): number {
  const event = action.motion.events.find((event) => event.name === name);
  assert(event, `${action.name} publishes ${name}`);
  return action.offset + event.time;
}
