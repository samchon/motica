import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineKinematics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanSegment,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanFoot,
  AutoMovieMotionHumanHandFrame,
  AutoMovieMotionHumanPosture,
} from "@automovie/motions";
import { strict as assert } from "node:assert";
import { Group, type Object3D, PointLight } from "three";

import { requireSceneResult } from "./requireSceneResult";
import type { IPlaygroundComposition } from "../playground/structures/IPlaygroundComposition";
import type { IPlaygroundTimeline } from "../playground/structures/IPlaygroundTimeline";
import { SCENES } from "../scenes/SCENES";
import { SCENE_FPS } from "../scenes/SCENE_FPS";
import { SceneTake } from "../scenes/SceneTake";
import { SceneTrack } from "../scenes/SceneTrack";
import { SceneArchetype } from "../scenes/package/SceneArchetype";
import { scenePracticalLight } from "../scenes/package/scenePracticalLight";
import type { IScene } from "../scenes/structures/IScene";
import { TakeCompute } from "../takes/package/TakeCompute";
import type { ITake } from "../takes/structures/ITake";
import type { checkSceneTakes } from "./checkSceneTakes";

/** How deep the palm may press into the hip's skin, metres. */
const PRESS: number = 0.005;

/** The track's position resolution the light cue is read within, metres. */
const RESOLUTION: number = 0.0005;

/** Fall and Rise's two published body combinations, by their take places. */
const BODIES: readonly number[] = [0, 2];

/**
 * Check the site-rate observations for authored office and recovery actions.
 *
 * Scenarios:
 *
 * 1. Dee's fist rests on her chin while her palm supports the other elbow
 *    after she rises. The office's rocker reaches its native limit and its
 *    lamp follows the press cue at the endpoint and when rewinding.
 * 2. On both published body combinations Dee's first recovery step lands on
 *    both soles, and her rise ends on both feet planted on the floor.
 * 3. Eve's palm holds her hip between the rise and the wipe.
 * 4. Dinner's food stays on the spoon from its loading cue to the mouth.
 * 5. Ike advances on the forefeet, with each heel clear at its landing.
 * 6. Both wrestlers sustain a common clasp and bearings on the table.
 * 7. The pianist depresses a real key. The guitarist keeps the instrument on
 *    the thigh while playing. The writer contacts the paper and held screen.
 * 8. A push far beyond the feet's capture range refuses on the impulse.
 *
 * The filmed scenarios read the office's first take and the two cast
 * combinations for Fall and Rise, Dinner and Sneaking In. The probe reads the refusal.
 */
export namespace checkEverydayScenes {
  /** The takes supplying the displayed contacts. */
  export const READERS: readonly checkSceneTakes.IReader[] = [
    { scene: "office", takes: [0], read: checkOffice },
    { scene: "fall-and-rise", takes: BODIES, read: checkFall },
    { scene: "dinner", takes: BODIES, read: checkDinner },
    { scene: "sneaking-in", takes: BODIES, read: checkTiptoe },
    { scene: "arm-wrestle", takes: BODIES, read: checkArmWrestle },
    { scene: "fingers", takes: BODIES, read: checkFingers },
    { scene: "grappling", takes: BODIES, read: checkGrappling },
  ];

  /** The balance refusal on both body combinations. */
  export function probe(): void {
    const fall: IScene = SCENES.find(
      (scene: IScene): boolean => scene.id === "fall-and-rise",
    )!;
    for (const index of BODIES) {
      const choice: IScene.ITake = fall.takes[index]!;
      const composition: IPlaygroundComposition = SceneTake.apply(
        fall.composition!,
        choice,
      );
      composition.performers
        .find(
          (person: IPlaygroundComposition.IPerformer): boolean =>
            person.subject === "dee",
        )!
        .actions.find(
          (action: IPlaygroundComposition.IAction): boolean =>
            action.name === "balanceRecovery",
        )!.params = {
        impulse: { x: 0, y: 0, z: 1500 },
        wait: 0.2,
        recover: 1,
      };
      const refused: ReturnType<typeof TakeCompute.take> = TakeCompute.take(
        composition,
        SCENE_FPS,
      );
      assert(
        !("track" in refused) &&
          refused.act === "balanceRecovery" &&
          refused.axis === "impulse",
        choice.label + " refuses the push beyond capture",
      );
    }
  }
}

/** The rehearsed reactions share a clock and keep the actors on separate marks. */
function checkGrappling({ performance }: checkSceneTakes.IPlayed): void {
  const first = performance.segments("ari").filter(({ name }) => name === "grapple");
  const second = performance.segments("bez").filter(({ name }) => name === "grapple");
  assert.equal(first.length, 2);
  assert.equal(second.length, first.length);
  const actors = ["ari", "bez"].map((subject) => performance.bones(subject));
  const hips = AutoMovieEngineBoneIndex.hips;
  for (const [index, action] of first.entries()) {
    const other = second[index]!;
    for (const event of ["accent", "settled"]) {
      const time = cue(action, event);
      assert(Math.abs(time - cue(other, event)) <= 1e-9);
      const [a, b] = actors.map((read) => read(time)[hips]!.worldPosition);
      assert(AutoMovieEngineVector3.distance(a!, b!) > 1, "the reactions stay on each actor's own mark");
    }
    assert(
      [...action.motion.contacts, ...other.motion.contacts].every(({ support }) => support.kind !== "person"),
      "both actors perform the scripted response independently",
    );
  }
}

/** Both elbows bear while the displayed clasp travels with the theatrical pin. */
function checkArmWrestle({ performance }: checkSceneTakes.IPlayed): void {
  const challenger = named(performance.segments("tad"), "armWrestle");
  const champion = named(performance.segments("uri"), "armWrestle");
  const go = cue(challenger, "go");
  const pin = cue(challenger, "pin");
  assert(Math.abs(go - cue(champion, "go")) <= 1e-9);
  assert(Math.abs(pin - cue(champion, "pin")) <= 1e-9);
  assert(pin > go);
  for (const [action, partner] of [[challenger, "uri"], [champion, "tad"]] as const)
    for (const time of [go, pin]) {
      const share = (time - action.offset) / action.motion.end;
      const held = action.motion.contacts.filter(({ start, end }) => start <= share && share < end);
      assert(held.some(({ kind, part, support }) =>
        kind === "bear" && part === "rightLowerArm" && support.kind === "prop" && support.subject === "table",
      ));
      assert(held.some(({ kind, part, support }) =>
        kind === "grip" && part === "rightHand" && support.kind === "person" && support.subject === partner,
      ));
    }
  const elbow: number = AutoMovieEngineBoneIndex.rightLowerArm;
  const subjects = ["tad", "uri"] as const;
  const palms = subjects.map((subject) =>
    AutoMovieMotionHumanHandFrame.prepareAt(performance, subject, "right", "palm", "flat"),
  );
  const bones = subjects.map((subject) => performance.bones(subject));
  const set = cue(challenger, "set");
  const bearings = bones.map((read) => read(set)[elbow]!.worldPosition);
  const turn = cue(challenger, "turn");
  for (const time of [set, go, turn, pin]) {
    assert(
      AutoMovieEngineVector3.distance(palms[0]!(time).point, palms[1]!(time).point) <=
        AutoMovieEngineFilmTolerance.SITE,
      "the displayed right palms stay clasped",
    );
    for (const [index, read] of bones.entries())
      assert(
        AutoMovieEngineVector3.distance(read(time)[elbow]!.worldPosition, bearings[index]!) <=
          AutoMovieEngineFilmTolerance.SITE,
        "the displayed right elbow stays on the tabletop",
      );
  }
}

/** Read the displayed paper, pen, piano key and held screen at contact. */
function checkFingers({ performance }: checkSceneTakes.IPlayed): void {
  const write = requireSceneResult(performance.time({ of: "written-mark", event: "strokeStart" }));
  const paper: IAutoMovieRigidTransform = requireSceneResult(performance.site("paper", "face")(write));
  const nib: IAutoMovieRigidTransform = requireSceneResult(performance.site("pen", "face")(write));
  const normal = (rotation: typeof paper.rotation) =>
    AutoMovieEngineQuaternion.rotateVector(rotation, { x: 0, y: 1, z: 0 });
  const onPlane = (point: typeof paper.position, site: typeof paper): boolean =>
    Math.abs(AutoMovieEngineVector3.dot(
      AutoMovieEngineVector3.subtract(point, site.position),
      normal(site.rotation),
    )) <= AutoMovieEngineFilmTolerance.SITE;
  assert(onPlane(nib.position, paper), "the pen nib lands on the writing surface");
  const start = requireSceneResult(performance.time({ of: "pen-turn", event: "start" }));
  const turned = requireSceneResult(performance.time({ of: "pen-turn", event: "regrasped" }));
  const prop: ReturnType<typeof performance.site> = performance.site("pen", "face");
  const before: IAutoMovieRigidTransform["rotation"] = requireSceneResult(prop(start)).rotation;
  const after: IAutoMovieRigidTransform["rotation"] = requireSceneResult(prop(turned)).rotation;
  assert(
    Math.abs(AutoMovieEngineQuaternion.dot(before, after)) < 1 - 1e-6,
    "the held pen changes its displayed orientation during the regrasp",
  );

  const note = requireSceneResult(performance.time({ of: "piano-phrase", event: "note1" }));
  assert(performance.state("piano")(note + 0.125).key40! > 0, "the stock middle C key moves");
  const guitar = named(performance.segments("gui"), "play");
  const phrase = cue(guitar, "note1");
  const thigh = guitar.context.body.surfaces.regions.thighFrontLeft;
  const thighPoint = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(thigh);
  const thighBone = AutoMovieEngineBoneIndex[thigh.bone];
  const lap: IAutoMovieRigidTransform = requireSceneResult(performance.site("guitar", "lap")(phrase));
  const posedThigh = performance.bones("gui")(phrase)[thighBone]!;
  assert(
    AutoMovieEngineVector3.distance(lap.position, thighPoint(posedThigh)) <= AutoMovieEngineFilmTolerance.SITE,
    "the displayed guitar rim rests on the playing actor's thigh",
  );
  const thumb = AutoMovieMotionHumanHandFrame.prepareAt(performance, "wri", "right", "thumbPad");
  const screen: ReturnType<typeof performance.site> = performance.site("phone", "screen");
  for (const event of ["tap1", "tap2", "tap3"]) {
    const time = requireSceneResult(performance.time({ of: "text-reply", event }));
    assert(onPlane(thumb(time).point, requireSceneResult(screen(time))), "the displayed thumb reaches the held phone");
  }
}

/** Check the posed foot at every numbered forefoot landing. */
function checkTiptoe({ performance }: checkSceneTakes.IPlayed): void {
  const tiptoe = named(performance.segments("ike"), "tiptoe");
  const arrived = cue(tiptoe, "arrive");
  const bones = performance.bones("ike");
  for (const side of ["left", "right"] as const) {
    const read = AutoMovieMotionHumanFoot.prepareDisplayedSockets(tiptoe.context.body, side);
    const strikes = tiptoe.motion.events.filter(({ name }) => name.startsWith(`${side}ForefootStrike`));
    assert(strikes.length > 0, `${side} foot has a forefoot landing`);
    for (const { time } of strikes) {
      const second = tiptoe.offset + time;
      assert(second <= arrived, `${side} foot lands before arrival`);
      const [heel, ball, toe] = read(bones(second));
      assert(heel!.point.y > AutoMovieMotionHumanFoot.BEARING, `${side} heel stays above the floor`);
      assert(Math.min(Math.abs(ball!.point.y), Math.abs(toe!.point.y)) <= AutoMovieMotionHumanFoot.BEARING);
    }
  }
}

/** Read the loaded spoon and mounted portion at the loading and mouth cues. */
function checkDinner({ performance }: checkSceneTakes.IPlayed): void {
  const segments = performance.segments("cam");
  const scoop = segments.find(({ name }) => name === "scoop");
  const eating = segments.find(({ name }) => name === "handToFace");
  assert.ok(scoop && eating, "Cam scoops the portion and brings it to the mouth");
  const loaded = scoop.motion.events.find(({ name }) => name === "scooped");
  const mouth = eating.motion.events.find(({ name }) => name === "atMouth");
  assert.ok(loaded && mouth, "the loading and mouth cues are present");
  const portion = performance.prop("morsel");
  const spoon: ReturnType<typeof performance.site> = performance.site("spoon", "face");
  const loadTime: number = scoop.offset + loaded.time;
  const mouthTime: number = eating.offset + mouth.time;
  for (const time of [loadTime, mouthTime])
    assert.ok(
      AutoMovieEngineVector3.distance(portion(time).position, requireSceneResult(spoon(time)).position) <=
        AutoMovieEngineFilmTolerance.SITE,
      "the portion stays on the displayed spoon bowl",
    );
  assert.ok(
    portion(mouthTime).position.y - portion(loadTime).position.y > AutoMovieEngineFilmTolerance.SITE,
    "lifting the spoon carries the portion off the plate",
  );
}

/** Dee's recovery and Eve's hip hold on one Fall and Rise take. */
function checkFall(played: checkSceneTakes.IPlayed): void {
  checkRecovery(played.performance, played.take.label);
  checkHipHold(played.performance, played.take.label);
}

/**
 * The office rocker's travel and the lamp it switches, read from the baked
 * track.
 */
function checkOffice(played: checkSceneTakes.IPlayed): void {
  checkThinkingHold(played.performance);
  const office: IScene = played.scene;
  const composition: IPlaygroundComposition = played.composition;
  const take: ITake = played.baked;
  const pressed: number = take.timeline.tracks
    .find(
      (track: IPlaygroundTimeline.ITrack): boolean => track.subject === "eli",
    )!
    .spans.find(
      (span: IPlaygroundTimeline.ISpan): boolean => span.name === "operate",
    )!
    .events.find(
      (event: IPlaygroundTimeline.IEvent): boolean => event.name === "stroke",
    )!.seconds;
  const propIndex: number = take.figures.length + take.props.indexOf("switch");
  function faceAt(seconds: number): SceneTrack.IPlacement {
    return SceneTrack.sample(take.track, seconds)[propIndex]!.find(
      (part: SceneTrack.IPlacement): boolean =>
        part.bone === SceneTrack.PROP_PART + "face",
    )!;
  }
  const limit: number = SceneArchetype.model(
    object(composition, "switch"),
  ).affordance("press").travel!;
  assert(
    Math.abs(
      faceAt(0).position.z - faceAt(take.duration).position.z - limit,
    ) < 1e-7,
    "the visible face must travel exactly to the switch's limit",
  );
  assert(
    Math.abs(faceAt(0).position.z - faceAt(pressed).position.z - limit) <=
      RESOLUTION,
    "the visible face must reach the limit at the light cue, within track resolution",
  );

  const light: IScene.IPracticalLight = office.practicalLights![0]!;
  const group: Group = new Group();
  const lighting = scenePracticalLight(
    group,
    SceneArchetype.model(object(composition, light.prop)),
    take.timeline,
    light,
  );
  assert(lighting.success);
  const seekLight = lighting.value;
  const bulb: Object3D | undefined = group.children[0];
  assert(bulb instanceof PointLight);
  seekLight(pressed - 1e-6);
  assert.equal(bulb.intensity, 0);
  seekLight(pressed);
  assert.equal(bulb.intensity, light.intensity);
  seekLight(take.duration);
  assert.equal(bulb.intensity, light.intensity);
  seekLight(0);
  assert.equal(bulb.intensity, 0);
}

/** Dee keeps both sites in contact throughout the standing thinking hold. */
function checkThinkingHold(
  performance: IAutoMovieMotionHumanPerformance.IView,
): void {
  const dee = performance.segments("dee");
  const thinking = named(dee, "thinking");
  const placed = cue(thinking, "placed");
  assert(named(dee, "rise").end <= thinking.entryTime, "Dee rises before thinking");
  assert(thinking.entryTime < placed && placed < thinking.end, "Dee reaches before holding");
  assert(Math.abs(thinking.end - placed - 1.5) < 1e-9, "Dee holds for the authored 1.5 seconds");

  const { sockets, regions } = thinking.context.body.surfaces;
  const pairs = [
    { name: "fist on chin", hand: locate(sockets.fistRight), support: locate(regions.chin) },
    { name: "palm under elbow", hand: locate(sockets.palmLeft), support: locate(regions.elbowRight) },
  ];
  const bonesAt = performance.bones("dee");
  const times = new Set([placed, thinking.end]);
  for (let frame = Math.ceil(placed * SCENE_FPS); frame < thinking.end * SCENE_FPS; ++frame)
    times.add(frame / SCENE_FPS);
  const ordered = [...times].sort((a, b) => a - b);
  const forward = ordered.map(observe);
  for (let index = ordered.length - 1; index >= 0; --index)
    assert.deepEqual(observe(ordered[index]!), forward[index], "thinking contacts survive reverse seek");
  assert.deepEqual(observe(placed), forward[0], "thinking contacts replay at placement");

  function observe(time: number) {
    const bones = bonesAt(time);
    return pairs.map(({ name, hand, support }) => {
      const from = hand(bones);
      const to = support(bones);
      const gap = AutoMovieEngineVector3.distance(from, to);
      assert(gap <= AutoMovieEngineFilmTolerance.SITE, `${name} misses by ${gap} m at ${time} s`);
      return [from, to];
    });
  }

  function locate(surface: IAutoMovieHumanoidSurfaces.IFrame) {
    const place = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(surface);
    const index = AutoMovieEngineBoneIndex[surface.bone];
    return (bones: IAutoMovieResolvedBones) => place(bones[index]!);
  }
}

/** Dee is caught by her recovery steps and stands again on both soles. */
function checkRecovery(
  performance: IAutoMovieMotionHumanPerformance.IView,
  label: string,
): void {
  const dee: readonly IAutoMovieMotionHumanSegment[] =
    performance.segments("dee");
  const recovery: IAutoMovieMotionHumanSegment = named(dee, "balanceRecovery");
  const rise: IAutoMovieMotionHumanSegment = named(dee, "getUp");
  const feet = (["left", "right"] as const).map((side) => ({
    side,
    read: AutoMovieMotionHumanFoot.prepareDisplayedSockets(
      recovery.context.body,
      side,
    ),
  }));
  for (const [seconds, beat] of [
    [cue(recovery, "capture1"), "caught"],
    [rise.end, "risen"],
  ] as const) {
    const bones: IAutoMovieResolvedBones =
      performance.bones("dee")(seconds);
    for (const { side, read } of feet)
      assert(
        read(bones).some(
          (socket: IAutoMovieMotionHumanFoot.ISocket): boolean =>
            Math.abs(socket.point.y) <= AutoMovieMotionHumanFoot.BEARING,
        ),
        `${label}: Dee's ${side} sole bears on the floor when ${beat}`,
      );
  }
}

/** Eve's right palm stays on her own hip from the touch's ready to its relax. */
function checkHipHold(
  performance: IAutoMovieMotionHumanPerformance.IView,
  label: string,
): void {
  const eve: readonly IAutoMovieMotionHumanSegment[] =
    performance.segments("eve");
  const touch: IAutoMovieMotionHumanSegment = named(eve, "touch");
  const body: IAutoMovieMotionHumanBody = touch.context.body;
  const ready: number = cue(touch, "ready");
  const relax: number = cue(touch, "relax");
  assert(named(eve, "kneel").end <= ready, label + " touches after the kneel");
  assert(named(eve, "wipe").entryTime > relax, label + " wipes after the touch");
  const surface = body.surfaces.regions.hipRight;
  const locate = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(surface);
  const colliders = AutoMovieMotionHumanPosture.prepareColliderDistance(body);
  const posed = performance.bones("eve");
  for (
    let frame: number = Math.ceil(ready * SCENE_FPS);
    frame < relax * SCENE_FPS;
    frame++
  ) {
    const bones: IAutoMovieResolvedBones =
      posed(frame / SCENE_FPS);

    // The visible hip is a physical patch. Read its central skin point on
    // the posed pelvis independently of the aim used to bring the hand in.
    const hand = AutoMovieEngineBoneIndex.rightHand;
    const selected: IAutoMovieResolvedBones = Object.assign([], { [hand]: bones[hand] });
    const point = locate(bones[AutoMovieEngineBoneIndex[surface.bone]]!);
    const distance: number = colliders(selected)(point, point).distance;
    assert(
      distance <= 0 && distance >= -PRESS,
      `${label}: palm-to-hip distance ${distance} m`,
    );
  }
}

/** The first segment of an action. */
function named(
  segments: readonly IAutoMovieMotionHumanSegment[],
  name: string,
): IAutoMovieMotionHumanSegment {
  const segment: IAutoMovieMotionHumanSegment | undefined = segments.find(
    (candidate: IAutoMovieMotionHumanSegment): boolean =>
      candidate.name === name,
  );
  assert(segment, name + " is performed");
  return segment;
}

/** The film second of a segment's named event. */
function cue(segment: IAutoMovieMotionHumanSegment, name: string): number {
  const event: IAutoMovieMotionEvent | undefined = segment.motion.events.find(
    (candidate: IAutoMovieMotionEvent): boolean => candidate.name === name,
  );
  assert(event, segment.name + " supplies " + name);
  return segment.offset + event.time;
}

/** A composition's placed object by its scene id. */
function object(
  composition: IPlaygroundComposition,
  subject: string,
): IPlaygroundComposition.IObject {
  return composition.objects!.find(
    (candidate: IPlaygroundComposition.IObject): boolean =>
      candidate.subject === subject,
  )!;
}
