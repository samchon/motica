import type { ISailLawName } from "../../playground/package/playgroundSail";
import type {
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieMotionTrajectory,
  IAutoMovieVector3,
} from "@automovie/interface";
import type { IPlaygroundComposition } from "../../playground/structures/IPlaygroundComposition";
import type { IPlaygroundEntityGroupLaw } from "../../playground/structures/IPlaygroundEntityGroupLaw";
import type { IPlaygroundEntityLaw } from "../../playground/structures/IPlaygroundEntityLaw";
import type { IPlaygroundWaterLaw } from "../../playground/structures/IPlaygroundWaterLaw";
import type { IScene } from "../structures/IScene";
import { SceneBuild } from "./SceneBuild";

const ZERO: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
const IDENTITY: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
const GROUND: IAutoMovieRigidTransform = { position: ZERO, rotation: IDENTITY };
const SURFACE = { point: ZERO, normal: { x: 0, y: 1, z: 0 }, friction: 0.2, resistance: 0.02 };
const WING = {
  mode: "flapBound" as const,
  mass: 0.25,
  span: 0.647,
  area: 0.064,
  frequency: 2,
  amplitude: 75,
  duty: 0.5,
  shoulders: { left: "leftShoulder", right: "rightShoulder" },
  folds: {
    left: { link: "leftWrist", folded: 60 },
    right: { link: "rightWrist", folded: 60 },
  },
};
const BIRD_COURSE = {
  start: { time: 0.25, position: { x: 0, y: 1.5, z: -2.75 }, heading: 0, climb: 0, speed: 4 },
  legs: [{ type: "climb" as const, length: 5.5, angle: 0, speed: 4 }],
  acceleration: 2,
  deceleration: 2,
};
const HINGE = { type: "minimum-jerk" as const, from: 0, to: 25, start: 0.25, end: 2.75 };
const FLUTTER = {
  chord: 0.18,
  thickness: 0.004,
  density: 600,
  from: { position: { x: 0, y: 1.7, z: 0 }, rotation: IDENTITY },
  velocity: ZERO,
  spin: 30,
  start: 0.25,
  ground: 0,
};
const WIND = { mean: { x: 0, y: 0, z: 3 } };
const GUSTS = { ...WIND, gusts: { seed: "garden", intensity: 0.28, length: 1.8 } };
const STEM = { length: 0.36, radius: 0.003, tip: 0.003, stiffness: 1e7, density: 600, leaves: 0, damping: 0.2 };
const ORBIT = { semiMajor: 20, eccentricity: 0, inclination: 0, node: 0, periapsis: 0, anomaly: 0 };
const MU: number = 160;
const DOG = { mass: 22 };
const RAIL_LENGTH: number = 75 * 0.3048;
const RAIL_PATH = { points: [{ x: 0, y: 0, z: -55 }, { x: 0, y: 0, z: -5 }, { x: 15, y: 0, z: 45 }] };
const ROAD: IAutoMovieMotionTrajectory.ITrajectory = {
  start: { x: 0, z: -10, heading: 0 },
  time: 0,
  cruise: 3,
  startSpeed: 3,
  endSpeed: 3,
  legs: [{ kind: "straight", length: 24 }],
};
const SLIP = { from: 8, to: 16, ramp: 2, friction: 0.85, peak: 10, front: 1.2 };
// Staged loading and hydrostatics for the stock two-person Feva hull.
const SAIL = {
  payload: 146,
  hull: { wetted: 4.2, metacentre: 0.4, keel: 0.29, depth: 0.45, vanishing: 70 },
  sails: [{ area: 5.5, height: 1.8 }],
  wind: { x: 0, y: 0, z: 4 },
  heading: 135,
};

type ModelChoice = Pick<IPlaygroundComposition.IObject, "kind" | "params">;

type LawInput = {
  [Law in IPlaygroundEntityLaw as Law["name"]]: Omit<Law, "subject">;
}[IPlaygroundEntityLaw["name"]];

const FLOCK = {
  agents: [
    { at: { x: 0, y: 1.5, z: 0 }, velocity: { x: 0.5, y: 0, z: 0.5 } },
    { at: { x: 0.3, y: 1.65, z: 0.05 }, velocity: { x: -0.5, y: 0.1, z: 0.5 } },
    { at: { x: -0.18, y: 1.45, z: 0.1 }, velocity: { x: 0, y: -0.1, z: 0.5 } },
  ],
  repulsion: 0.14, orientation: 0.4, attraction: 0.9,
  vision: 300, speed: 1, turn: 180, noise: 5, seed: "entity-study",
};

/** Read a named SDK law on a stock entity through a serializable composition. */
function study(
  id: string,
  title: string,
  summary: string,
  producer: string,
  law: LawInput,
  end: number,
  model: ModelChoice = {},
): IScene {
  return {
    id: `entity-${id}`,
    title,
    summary,
    setting: "entity",
    cast: [],
    composition: {
      version: 3,
      seed: id,
      performers: [],
      mutuals: [],
      objects: [{ subject: "model", producer, x: 0, z: 0, yaw: 0, ...model }],
      entityMotion: { end, laws: [{ ...law, subject: "model" }] },
    },
    takes: [{ label: "Staged take" }],
    camera: { view: "three-quarter" },
    needs: [],
  };
}

function groupStudy(
  id: string,
  title: string,
  summary: string,
  producer: string,
  group: IPlaygroundEntityGroupLaw,
  end: number,
  model: ModelChoice = {},
): IScene {
  const objects: IPlaygroundComposition.IObject[] = group.subjects.map((subject) =>
    ({ subject, producer, x: 0, z: 0, yaw: 0, ...model }),
  );
  return {
    id: `entity-${id}`,
    title,
    summary,
    setting: "entity",
    cast: [],
    composition: {
      version: 3, seed: id, performers: [], mutuals: [], objects,
      entityMotion: { end, laws: [], groups: [group] },
    },
    takes: [{ label: "Staged take" }],
    camera: { view: "three-quarter" },
    needs: [],
  };
}

/** A dynamic surface uses the stock pool's rectangular footprint. */
function waterStudy(
  id: string,
  title: string,
  summary: string,
  law: IPlaygroundWaterLaw,
): IScene {
  return {
    id: `entity-${id}`,
    title,
    summary,
    setting: "entity",
    cast: [],
    composition: {
      version: 3,
      seed: id,
      performers: [],
      mutuals: [],
      objects: [SceneBuild.object(law.subject, "createPoolWater", undefined, 0, 0, 0, 0, {
        width: 3.5, length: 5,
      })],
      entityMotion: { end: 3, laws: [], water: [law] },
    },
    takes: [{ label: "Staged take" }],
    camera: { view: "three-quarter" },
    needs: [],
  };
}

/** Sail the stock hull on an authored patch of water. */
function sailingStudy(
  id: string,
  title: string,
  summary: string,
  law: Extract<LawInput, ISailLawName>,
  end: number,
): IScene {
  const water: IPlaygroundWaterLaw[] | undefined = law.name === "AutoMovieMotionSail.plane"
    ? [{ name: "AutoMovieMotionSail.prepareWake", subject: "water", params: {
        hull: "dinghy", speed: law.params.speed, height: 0.08,
      } }]
    : undefined;
  return {
    id: `entity-${id}`,
    title, summary, setting: "entity", cast: [],
    composition: {
      version: 3, seed: id, performers: [], mutuals: [],
      objects: [
        SceneBuild.object("dinghy", "createDinghy", undefined, 0, 0),
        SceneBuild.object("water", "createPoolWater", undefined, 0, water === undefined ? 0 : 6, 0, 0, {
          width: 10, length: 21,
        }),
      ],
      entityMotion: { end, laws: [{ ...law, subject: "dinghy" }], ...(water === undefined ? {} : { water }) },
    },
    takes: [{ label: "Staged take" }],
    camera: { view: "three-quarter" },
    needs: [],
  };
}

/** Entity motions that the gallery prepares and the website bakes. */
export const SCENES_ENTITY: readonly IScene[] = [
  {
    id: "entity-cloth-capsule",
    title: "Rounded prop lifts a pinned towel",
    summary: "A stock pike's padded tip lifts the center of a towel held at its four corners. The cloth reacts to the rounded contact and slows the prop.",
    setting: "entity",
    cast: [],
    composition: {
      version: 3, seed: "capsule-cloth", performers: [], mutuals: [],
      objects: [
        SceneBuild.object("towel", "createCloth", "towel", 0, 0, 0, 2.12, {
          width: 0.65, length: 1.25,
        }),
        SceneBuild.object("pike", "createStageWeaponProp", "pike", 0.04, 0),
      ],
      entityMotion: {
        end: 1.5, laws: [],
        cloth: {
          name: "AutoMovieMotionCloth.capsuleExchange",
          subject: "towel", capsule: "pike", velocity: { x: 0, y: 0.52, z: 0 },
        },
      },
    },
    takes: [{ label: "Staged take" }],
    camera: { view: "three-quarter" },
    needs: [],
  },
  waterStudy("ocean", "Crossing gravity waves", "Two waves cross a stretch of water with different wavelengths and speeds.", {
    name: "AutoMovieMotionWave.ocean", subject: "water",
    params: {
      type: "gerstner", level: 0,
      waves: [
        { amplitude: 0.16, length: 2.8, direction: { x: 0.4, y: 0, z: 1 }, steepness: 0.28 },
        { amplitude: 0.06, length: 1.35, direction: { x: 1, y: 0, z: 0.2 }, steepness: 0.12 },
      ],
    },
  }),
  waterStudy("water-spray", "Water spray above a still basin", "A seeded fountain follows the film clock over the stock water surface.", {
    name: "AutoMovieMotionWave.spray", subject: "water",
    params: {
      id: "nozzle", rate: 100, lifetime: 0.78, speed: 3.6,
      direction: { x: 0.18, y: 1, z: 0.1 }, spread: 0.17,
      size: 0.027, seed: 129, maxParticles: 100, lodDistance: 35,
    },
  }),
  sailingStudy("sailing-steady", "Dinghy on a steady reach", "Wind loads the sail and heels the hull as it makes leeway.", {
    name: "AutoMovieMotionSail.steady", params: { ...SAIL, end: 4 },
  }, 4),
  sailingStudy("sailing-tack", "Dinghy tacks through the wind", "The hull turns through the wind line and its boom crosses on the tack clock.", {
    name: "AutoMovieMotionSail.turn", params: { before: SAIL, heading: 225, start: 0.2, rate: 30, acceleration: 45 },
  }, 4),
  sailingStudy("sailing-wake", "Planing hull and wake", "The dinghy rises onto its planing trim and leaves a wake behind the moving hull.", {
    name: "AutoMovieMotionSail.plane", params: { payload: SAIL.payload, deadrise: 12, draft: 0.2, centre: 1.65, speed: 4.8, end: 3 },
  }, 3),
  {
    id: "entity-horse-cart",
    title: "Horse draws a cart",
    summary: "A harnessed horse pulls a two-wheeled cart around a gentle turn. The shaft stays on its hitch while the cart's wheels follow the turn.",
    setting: "entity",
    cast: [],
    composition: {
      version: 3,
      seed: "horse-cart",
      performers: [],
      mutuals: [],
      objects: [
        SceneBuild.object("horse", "createHorse", undefined, 0, 0, 0, 0, { tack: "harness" }),
        SceneBuild.object("cart", "createCart", "cart", 0, 0),
      ],
      entityMotion: {
        end: 5,
        laws: [],
        groups: [{
          name: "AutoMovieMotionVehicle.tow",
          subjects: ["horse", "cart"],
          params: {
            trajectory: {
              start: { x: 0, z: -3, heading: 0 },
              time: 0, cruise: 1.8, startSpeed: 1.8, endSpeed: 1.8,
              legs: [
                { kind: "straight", length: 3 },
                { kind: "turn", radius: 8, angle: 35 },
              ],
            },
          },
        }],
      },
    },
    takes: [{ label: "Staged take" }],
    camera: { view: "three-quarter" },
    needs: [],
  },
  study("aircraft-climb", "Propeller aircraft climb", "A stock aircraft climbs on a straight course with its propeller turning.", "createAircraft", {
    name: "AutoMovieMotionAircraft.flight",
    params: {
      propeller: "propeller",
      course: {
        start: { time: 0, position: { x: 0, y: 3, z: -12 }, heading: 0, climb: 3, speed: 15 },
        legs: [{ type: "climb", length: 24, angle: 6, speed: 16 }],
        acceleration: 2, deceleration: 2,
      },
    },
  }, 1.8),
  study("aircraft-bank", "Banked aircraft pass", "A powered aircraft banks into a curved pass.", "createAircraft", {
    name: "AutoMovieMotionAircraft.along",
    params: {
      propeller: "propeller", bank: 30,
      trajectory: {
        start: { x: 0, z: -10, heading: 0 }, time: 0, cruise: 8,
        startSpeed: 8, endSpeed: 8, legs: [{ kind: "turn", radius: 16, angle: 65 }],
      },
    },
  }, 2.4),
  study("helicopter-autorotation", "Helicopter autorotation", "The helicopter flares, levels and settles onto its skids while its main rotor turns.", "createHelicopter", {
    name: "AutoMovieMotionRotorcraft.autorotate",
    params: {
      rotor: "mainRotor",
      descent: {
        position: { x: -3, y: 5, z: 0 }, velocity: { x: 2, y: -1, z: 0 },
        time: 0, ground: 0, heading: 90, pitch: 0, speed: 3,
        spin: "clockwise", flare: 2, sink: 1,
        keys: [
          { time: 2, position: { x: 1, y: 2, z: 0 }, velocity: { x: 2, y: -2, z: 0 }, pitch: -20, speed: 5 },
          { time: 3, position: { x: 2.5, y: 0.5, z: 0 }, velocity: { x: 1, y: -1, z: 0 }, pitch: -8, speed: 7 },
          { time: 4, position: { x: 3, y: 0, z: 0 }, velocity: { x: 0, y: -0.25, z: 0 }, pitch: 0, speed: 1 },
        ],
      },
    },
  }, 4.5),
  study("bird-flight", "Bounding bird flight", "The bird alternates wing beats and tucked bounds as it crosses the shot.", "createBird", {
    name: "AutoMovieMotionBird.flight", params: { course: BIRD_COURSE, wings: WING },
  }, 2),
  study("bird-wing-binding", "Wings on a prepared course", "The prepared course carries the bird as both wings beat.", "createBird", {
    name: "AutoMovieMotionBird.bindWings", params: { course: BIRD_COURSE, wings: { ...WING, mode: "flap" } },
  }, 2),
  study("bird-walk", "Pigeon walking", "The pigeon alternates its two contacts along a straight course.", "createBird", {
    name: "AutoMovieMotionBird.walk", params: {
      trajectory: {
        start: { x: 0, z: -0.12, heading: 0 },
        legs: [{ kind: "straight", length: 0.24 }],
        cruise: 0.15, startSpeed: 0.15, endSpeed: 0.15,
      },
      gait: {
        // A 0.4 s stride with the walk's 62.5% duty factor holds for 0.25 s.
        rows: [{ speed: 0.15, stride: 0.4, deviation: 0, stance: 0.25 }],
        bob: 0, nod: { range: 0, timing: "bob" }, fold: { legs: 0 }, lift: { legs: 0.1 },
      },
    },
  }, 1.6),
  study("fish-tail", "Body and tail wave", "A lateral wave grows toward the fish's tail while the snout stays in place.", "createFish", {
    name: "AutoMovieMotionFish.bodyTailPose",
    params: { tailAmplitude: 0.1, frequency: 3, start: 0, end: 3 },
  }, 3),
  study("snake-serpentine", "Serpentine body wave", "The snake's articulated body carries a wave from head to tail.", "createSnake", {
    name: "AutoMovieMotionSnake.serpentinePose",
    params: { wavelength: 2 / 3, frequency: 1, winding: 40, start: 0, end: 3 },
  }, 3),
  groupStudy("flock", "Birds align in a flock", "The birds turn toward a shared destination while keeping space between neighbours.", "createBird", {
    name: "AutoMovieMotionFlock.plan", subjects: ["lead", "left", "right"],
    params: { ...FLOCK, goal: { x: 0, y: 1.5, z: 6 }, start: 0, end: 4 },
  }, 4),
  groupStudy("guided-flock", "Birds follow a guide", "Three birds follow the course of a moving guide.", "createBird", {
    name: "AutoMovieMotionFlock.birds", subjects: ["lead", "left", "right"],
    params: { ...FLOCK, guide: BIRD_COURSE },
  }, 2),
  groupStudy("fish-school", "Fish school between two depths", "The moving school stays between the riverbed and its surface.", "createFish", {
    name: "AutoMovieMotionFlock.school", subjects: ["lead", "left", "right"],
    params: { ...FLOCK, bottom: 1, surface: 2, start: 0, end: 4 },
  }, 4),
  groupStudy("insect-swarm", "Bees in a swarm", "Bees attract and avoid one another without aligning their headings.", "createInsect", {
    name: "AutoMovieMotionFlock.swarm", subjects: ["lead", "left", "right"],
    params: { ...FLOCK, start: 0, end: 4 },
  }, 4),
  study("insect-wings", "Insect wing sweep", "The bee's coupled wing pairs sweep forward and back on their root hinges.", "createInsect", {
    name: "AutoMovieMotionInvertebrate.insectWings", params: { end: 1, wings: {
      mode: "hover", mass: 0.0001, span: 0.025, area: 0.00012, amplitude: 70, frequency: 4,
    } },
  }, 1),
  study("flower-wind", "Flower bending in wind", "The flower's stem bends downwind at its own hinge.", "createFlower", {
    name: "AutoMovieMotionProp.vegetationPose",
    params: { link: "stem", branch: STEM, wind: GUSTS, start: 0, end: 3 },
  }, 3),
  study("shrub-wind", "Shrub in wind", "Separate branches respond to a common wind at their own rest hinges.", "createShrub", {
    name: "AutoMovieMotionProp.vegetationSiblingPose",
    params: { branches: [
      { link: "stem0", branch: { ...STEM, length: 0.55, radius: 0.009, tip: 0.006 } },
      { link: "stem1", branch: { ...STEM, length: 0.45, radius: 0.008, tip: 0.005 } },
      { link: "stem2", branch: { ...STEM, length: 0.51, radius: 0.009, tip: 0.006 } },
    ], wind: GUSTS, start: 0, end: 3 },
  }, 3),
  study("hinge", "Articulated throwing arm", "A joint profile raises the trebuchet's arm and its mechanical followers.", "createSiegeEngine", {
    name: "AutoMovieMotionProp.articulate", params: { tracks: [{ link: "arm", profile: HINGE }] },
  }, 3, { kind: "trebuchet" }),
  study("mechanism", "Motor-driven arm", "The motor moves between two rests on a jerk-limited stroke.", "createSiegeEngine", {
    name: "AutoMovieMotionMachine.stroke", params: { motor: "arm", stroke: {
      from: 0, to: 35, start: 0, rate: 30, acceleration: 45, jerk: 80,
    } },
  }, 3, { kind: "trebuchet" }),
  study("rolling-ball", "Rolling ball", "The ball rolls forward and slows from rolling resistance.", "createSphericalBall", {
    name: "AutoMovieMotionProp.roll", params: { motion: {
      from: { position: { x: 0, y: 0.12, z: -2 }, rotation: IDENTITY },
      radius: 0.12, gyration: 2 / 3, velocity: { x: 0, y: 0, z: 1.6 },
      surface: SURFACE, start: 0, end: 3,
    } },
  }, 3),
  study("sliding-puck", "Sliding puck", "The puck slides without rotating until friction brings it to rest.", "createPuck", {
    name: "AutoMovieMotionProp.slide", params: { motion: {
      from: GROUND, velocity: { x: 0, y: 0, z: 1.2 }, surface: SURFACE, start: 0, end: 2,
    } },
  }, 2),
  study("spinning-disc", "Disc spin-down", "The disc precesses around its contact and settles flat.", "createDiscus", {
    name: "AutoMovieMotionProp.spinDown", params: { motion: {
      tilt: 18, point: ZERO, surface: SURFACE, start: 0,
    } },
  }, 4, { kind: "women" }),
  study("flutter", "Falling plate", "The plate turns and swings in still air before landing.", "createTablet", {
    name: "AutoMovieMotionProp.flutter", params: { motion: FLUTTER },
  }, 3),
  study("wind-flutter", "Plate falling across the wind", "The same model falls with the wind applied during preparation.", "createTablet", {
    name: "AutoMovieMotionProp.flutterInWind", params: { motion: FLUTTER, wind: WIND },
  }, 3),
  study("tram", "Tram follows its track", "The tram's front and rear reference points follow one curved track.", "createRailCarriage", {
    name: "AutoMovieMotionRail.tram", params: {
      path: RAIL_PATH, length: RAIL_LENGTH,
      run: { from: 30, to: 75, start: 0, rate: 8, acceleration: 3, jerk: 8 },
    },
  }, 10),
  groupStudy("train", "Train follows its track", "Two coupled carriages follow one track and keep their order through the turn.", "createRailCarriage", {
    name: "AutoMovieMotionRail.train", subjects: ["front", "rear"], params: {
      path: RAIL_PATH,
      cars: [{ length: RAIL_LENGTH }, { length: RAIL_LENGTH }],
      run: { from: 47, to: 88, start: 0, rate: 8, acceleration: 3, jerk: 8 },
    },
  }, 9),
  groupStudy("traffic", "Two cars share a lane", "A following car adjusts its speed to the one ahead on the street.", "createCar", {
    name: "AutoMovieMotionTraffic.street", subjects: ["front", "rear"], params: {
      lanes: [{ id: "through", width: 3, limit: 5, trajectory: ROAD }],
      vehicles: [
        { id: "front", lane: "through", distance: 10, speed: 2, start: 0, length: 4.4, width: 1.75 },
        { id: "rear", lane: "through", distance: 3, speed: 3, start: 0, length: 4.4, width: 1.75 },
      ], start: 0, end: 2.5,
    },
  }, 2.5, { kind: "sedan" }),
  study("vehicle-drift", "Car countersteers through a slide", "The chassis yaws across the route while the wheels keep rolling.", "createCar", {
    name: "AutoMovieMotionVehicle.drift", params: { trajectory: ROAD, slide: { ...SLIP, angle: 15 } },
  }, 8, { kind: "sedan" }),
  study("vehicle-skid", "Car skids in a straight line", "The rear wheels lock over a named stretch of road without yawing the chassis.", "createCar", {
    name: "AutoMovieMotionVehicle.skid", params: { trajectory: ROAD, slide: SLIP },
  }, 8, { kind: "sedan" }),
  study("vehicle-handbrake", "Car turns under the handbrake", "The rear wheels lock while the chassis turns through the slide.", "createCar", {
    name: "AutoMovieMotionVehicle.handbrakeTurn", params: { trajectory: ROAD, slide: { ...SLIP, angle: 20 } },
  }, 8, { kind: "sedan" }),
  study("spacecraft-slew", "Spacecraft attitude change", "The spacecraft turns between two still orientations without changing its position.", "createSpacecraft", {
    name: "AutoMovieMotionSpacecraft.slew", params: { position: ZERO, turn: {
      from: IDENTITY, to: { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 },
      start: 0.2, rate: 35, acceleration: 50, jerk: 100,
    } },
  }, 4),
  study("spacecraft-orbit", "Orbit from elements", "The spacecraft follows an authored circular arc around the origin.", "createSpacecraft", {
    name: "AutoMovieMotionSpacecraft.orbit", params: { course: { elements: ORBIT, epoch: 0, mu: MU } },
  }, 7),
  study("spacecraft-orbit-state", "Orbit from an entry state", "The same circular arc is authored with position and velocity.", "createSpacecraft", {
    name: "AutoMovieMotionSpacecraft.orbitFromState", params: {
      epoch: 0, mu: MU, state: { position: { x: 0, y: 0, z: 20 }, velocity: { x: Math.sqrt(MU / 20), y: 0, z: 0 } },
    },
  }, 7),
  study("spacecraft-launch", "Spacecraft launch", "The craft lifts vertically and pitches over during its first burn.", "createSpacecraft", {
    name: "AutoMovieMotionSpacecraft.launch", params: { course: {
      pad: ZERO, start: 0.25, stages: [{ dry: 1_000, propellant: 100, thrust: 20_000, impulse: 100 }],
      payload: 20, heading: 90, pitchTime: 1, pitch: 15,
    } },
  }, 4),
  study("spacecraft-land", "Spacecraft powered landing", "The craft brakes its descent and settles onto the pad.", "createSpacecraft", {
    name: "AutoMovieMotionSpacecraft.land", params: { course: {
      from: { position: { x: 0, y: 3, z: 0 }, velocity: { x: 0, y: -2, z: 0 } },
      start: 0, pad: ZERO, touchdown: 3, sink: 0, minimum: 0, maximum: 20, tilt: 20, gravity: 9.81,
    } },
  }, 3.5),
  study("spacecraft-dock", "Spacecraft docking approach", "The spacecraft aligns with the port and closes along its approach axis.", "createSpacecraft", {
    name: "AutoMovieMotionSpacecraft.dock", params: { course: {
      rate: 0.001, from: { position: { x: 2, y: 0, z: -14 }, velocity: ZERO },
      port: ZERO, axis: { x: 0, y: 0, z: -1 }, corridor: 5, contact: 0.25,
      start: 0, corridorTime: 5, end: 12,
    } },
  }, 12),
  study("quadruped-pose", "Quadruped posture keys", "The dog bends its head and returns through declared posture keys.", "createDog", {
    name: "AutoMovieMotionLegged.pose", params: { keys: [
      { time: 0, posture: "stand" },
      { time: 1.5, posture: "stand", turns: { head: [12, 0, 0] } },
      { time: 3, posture: "stand" },
    ] },
  }, 3, { params: DOG }),
  study("quadruped-sit", "Dog sits", "The dog settles onto its haunches.", "createDog", {
    name: "AutoMovieMotionQuadruped.sit", params: { start: 0.25, end: 3.25 },
  }, 3.5, { params: DOG }),
  study("quadruped-stand", "Dog stands", "The seated dog rises from its haunches and holds a square stance.", "createDog", {
    name: "AutoMovieMotionQuadruped.stand", params: { start: 0.25, end: 3.25 },
  }, 3.5, { params: DOG }),
  study("quadruped-attend", "Dog turns toward a cue", "The dog holds its stance and turns its head when the cue arrives.", "createDog", {
    name: "AutoMovieMotionQuadruped.attend", params: { start: 0, cue: 0.5, focused: 1.5, turns: { head: [0, 12, 0] } },
  }, 2, { params: DOG }),
  study("quadruped-shake", "Dog shakes in place", "The dog shakes its head and returns to rest with its feet planted.", "createDog", {
    name: "AutoMovieMotionQuadruped.shake", params: { window: {
      start: 0.25, end: 1.5, links: ["head"], rate: 3, amplitude: 9,
    } },
  }, 2, { params: DOG }),
];
