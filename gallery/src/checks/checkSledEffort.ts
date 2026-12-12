import { AutoMovieEngineBoneIndex, AutoMovieEngineFilmTolerance, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieMotionHumanSegment } from "@automovie/interface";
import { strict as assert } from "node:assert";

import { requireSceneResult } from "./requireSceneResult";
import type { checkSceneTakes } from "./checkSceneTakes";

/** Read the distinct planted press and moving drag in the published takes. */
export const checkSledEffort: readonly checkSceneTakes.IReader[] = [
  { scene: "stuck-sled", takes: [0, 2], read: press },
  { scene: "trailing-sled", takes: [0, 2], read: drag },
  { scene: "sled-and-carry", takes: [0, 2], read: workout },
  { scene: "heavy-push", takes: [0, 2], read: heavyHaul },
];

function press({ performance }: checkSceneTakes.IPlayed): void {
  const acts = performance.segments("ath").filter(({ name }) => name === "pushPull");
  assert.equal(acts.length, 3);
  const sled = performance.prop("sled");
  const standing = performance.bones("ath");
  const start = sled(0);
  for (const [index, id] of ["push-light", "push-firm", "pull-light"].entries()) {
    const contact = requireSceneResult(performance.time({ of: id, event: "press" }));
    const release = requireSceneResult(performance.time({ of: id, event: "release" }));
    assert(release > contact, `${id} bears before releasing`);
    const middle = (contact + release) / 2;
    const action = acts[index]!;
    handPair(action, middle, "bear");
    for (const time of [contact, middle, release]) {
      assert.deepEqual(sled(time), start, `${id} leaves the sled at rest`);
      for (const part of ["leftFoot", "rightFoot"] as const) {
        const bone = AutoMovieEngineBoneIndex[part];
        const drift = AutoMovieEngineVector3.distance(
          standing(time)[bone]!.worldPosition,
          standing(contact)[bone]!.worldPosition,
        );
        assert(drift <= AutoMovieEngineFilmTolerance.SITE, `${part} slips during ${id}`);
      }
    }
  }
}

function drag({ performance }: checkSceneTakes.IPlayed): void {
  const roll = requireSceneResult(performance.time({ of: "drag", event: "roll" }));
  const release = requireSceneResult(performance.time({ of: "drag", event: "release" }));
  assert(release > roll, "the loaded sled travels before release");
  const sled = performance.prop("sled");
  const left: ReturnType<typeof performance.site> = performance.site("sled", "right");
  const right: ReturnType<typeof performance.site> = performance.site("sled", "left");
  const hips = performance.bones("ath");
  const action = performance.segments("ath").find(({ name }) => name === "pushPull");
  assert(action);
  const middle = (roll + release) / 2;
  handPair(action, middle, "grip");
  for (const time of [roll, middle, release]) {
    const hip = hips(time)[AutoMovieEngineBoneIndex.hips]!.worldPosition;
    assert(requireSceneResult(left(time)).position.z < hip.z && requireSceneResult(right(time)).position.z < hip.z, "both handles trail the hips");
  }
  assert(sled(release).position.z - sled(roll).position.z > 1, "the sled follows the athlete down the lane");
  assert.deepEqual(sled(performance.end), sled(release), "the floor load rests at release");
}

function handPair(
  action: IAutoMovieMotionHumanSegment,
  at: number,
  expected: "bear" | "grip",
  prop: string = "sled",
): void {
  const share = (at - action.offset) / action.motion.end;
  const hands = action.motion.contacts.filter(({ start, end, kind, support }) =>
    start <= share && share < end && kind === expected && support.kind === "prop" && support.subject === prop,
  );
  assert.deepEqual(hands.map(({ part }) => part).sort(), ["leftHand", "rightHand"]);
}

/** The cargo stays mounted and the worker grips the resistant door throughout the swing. */
function heavyHaul({ performance }: checkSceneTakes.IPlayed): void {
  const time = (of: string, event: string): number => requireSceneResult(performance.time({ of, event }));
  const cart = performance.prop("cart");
  const cargo = performance.prop("cart-crate");
  const basket: ReturnType<typeof performance.site> = performance.site("cart", "load");
  for (const [actor, anchor] of [["ivy", "cart-first"], ["mel", "cart-second"]] as const) {
    const roll = time(anchor, "roll");
    const stop = time(anchor, "stop");
    const action = performance.segments(actor).find(({ name }) => name === "pushCart");
    assert(action);
    const middle = (roll + stop) / 2;
    handPair(action, middle, "grip", "cart");
    assert(cart(stop).position.z - cart(roll).position.z >= 0.75);
    for (const second of [roll, middle, stop])
      assert(AutoMovieEngineVector3.distance(cargo(second).position, requireSceneResult(basket(second)).position) <=
        AutoMovieEngineFilmTolerance.SITE);
  }
  const start = time("crate-drag", "roll");
  const end = time("crate-drag", "release");
  const crate = performance.prop("skid-crate");
  const deck: ReturnType<typeof performance.site> = performance.site("skid", "deck");
  assert(crate(end).position.z - crate(start).position.z > 1);
  for (const second of [start, end])
    assert(AutoMovieEngineVector3.distance(crate(second).position, requireSceneResult(deck(second)).position) <=
      AutoMovieEngineFilmTolerance.SITE);
  const swing = time("door-hinge", "strokeStart");
  const opened = time("door-hinge", "strokeEnd");
  // The scene's 45 kg door and 35 N pull budget take over a second for 20°.
  assert(opened - swing > 1, "the loaded hinge extends the opening stroke");
  const operation = performance.segments("mel").find(({ name }) => name === "operate");
  assert(operation);
  const middle = ((swing + opened) / 2 - operation.offset) / operation.motion.end;
  assert(operation.motion.contacts.some(({ start, end, kind, support }) =>
    start <= middle && middle < end && kind === "grip" &&
    support.kind === "prop" && support.subject === "door"));
  const hinge = performance.state("door");
  assert.deepEqual(
    hinge(opened),
    hinge(performance.end),
    "the driven leaf remains open after release",
  );
  assert(
    Math.abs((hinge(opened)["hinge"] ?? 0) - 20) <= AutoMovieEngineFilmTolerance.SITE_ATTITUDE,
    "the native hinge reaches the authored opening",
  );
}

function workout({ performance }: checkSceneTakes.IPlayed): void {
  const roll = requireSceneResult(performance.time({ of: "heavy-sled", event: "roll" }));
  const release = requireSceneResult(performance.time({ of: "heavy-sled", event: "release" }));
  assert(release > roll, "both hands keep hold during the push");
  const action = performance.segments("yul").find(({ name }) => name === "pushPull");
  assert(action);
  const middle = (roll + release) / 2;
  handPair(action, middle, "grip");
  const sled = performance.prop("sled");
  const load = performance.prop("sled-load");
  const deck: ReturnType<typeof performance.site> = performance.site("sled", "deck");
  assert(sled(release).position.z - sled(roll).position.z > 1.5, "the loaded sled moves down the lane");
  for (const time of [roll, middle, release, performance.end])
    assert(AutoMovieEngineVector3.distance(load(time).position, requireSceneResult(deck(time)).position) <= AutoMovieEngineFilmTolerance.SITE);
  assert.deepEqual(sled(performance.end), sled(release), "the sled stays where it was released");
}
