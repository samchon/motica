import { AutoMovieArchetypeWheelService } from "@automovie/archetypes";
import { AutoMovieEngineRigidTransform, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionHumanProp,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IScene } from "../structures/IScene";
import { SceneBuild } from "./SceneBuild";

const { act, object, person, scene, to }: typeof SceneBuild = SceneBuild;
const { add, subtract }: typeof AutoMovieEngineVector3 = AutoMovieEngineVector3;
const IDENTITY = { x: 0, y: 0, z: 0, w: 1 };
const HUB_AT: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
const HUB = AutoMovieArchetypeWheelService.createHub();
const JACK = AutoMovieArchetypeWheelService.createJack();
const WHEEL = AutoMovieArchetypeWheelService.createWheel();
const FASTENER = AutoMovieArchetypeWheelService.createFastener();

const HUB_LIFT = HUB.affordance("liftPoint").frame;
const JACK_SADDLE = JACK.affordance("saddle").frame;
const HUB_WHEEL = HUB.affordance("mount").frame;
const HUB_FASTENER = HUB.affordance("fastenerMount").frame;
const JACK_AT: IAutoMovieVector3 = subtract(HUB_LIFT.translation, JACK_SADDLE.translation);
const WHEEL_AT: IAutoMovieVector3 = subtract(HUB_WHEEL.translation, WHEEL.affordance("mount").frame.translation);
const FASTENER_AT: IAutoMovieVector3 = subtract(HUB_FASTENER.translation, FASTENER.affordance("mount").frame.translation);

/** A wrench parked on its side between uses and clear of either work path. */
const WRENCH_PARK: IAutoMovieVector3 = { x: 0.5, y: 0.033, z: -0.48 };
const WRENCH_ROTATION = { x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 };
const WHEEL_MARK = to(0.64, 0);
const JACK_MARK = to(0.22, 0.54);
const WORK = { approachSeconds: 0.65, strokeSeconds: 0.86, returnSeconds: 0.6 };

function socket(entity: string, site: string): Required<IAutoMovieMotionFrameTargetSite> {
  return { type: "site", entity, site };
}

/** Keep the placed root in the carrier's authored material frame. */
function mount(
  position: IAutoMovieVector3,
  prop: string,
  point: string,
  carrier: IAutoMovieVector3,
  site: IAutoMovieTransform,
): IAutoMovieMotionHumanProp.IMounted {
  return {
    prop,
    point,
    offset: AutoMovieEngineRigidTransform.prepareRelative({
      position: add(carrier, site.translation), rotation: site.rotation,
    })({ position, rotation: IDENTITY }),
  };
}

/** One virtual service rig with a visible, reversible custody chain. */
export const SCENE_WHEEL_SERVICE: IScene = scene(
  {
    id: "wheel-service",
    title: "Changing a tyre",
    summary: "A kneeling mechanic loosens the hub fastener, raises the jack and lifts the wheel out with both hands. The mechanic seats it again, lowers the jack and tightens the fastener.",
    setting: "work",
    roles: { mechanic: "mechanic" },
    needs: [],
    view: "three-quarter",
    distance: 3.2,
  },
  "wheel-service",
  [person("mechanic", "m1", WHEEL_MARK.x, WHEEL_MARK.z, 270, [
    act("kneel", { kind: "both", hold: 0.2, rise: false }),
    act("pickUp", { prop: "wrench", hand: "right", handle: "grip", lift: 0.08 }),
    act("turnFastener", {
      ...WORK, fastener: socket("fastener", "drive"), wrench: socket("wrench", "drive"),
      side: "right", angle: -90, clearance: 0.045,
    }, { anchor: "loosen" }),
    act("putDown", { type: "world", prop: "wrench", hand: "right", to: WRENCH_PARK, yaw: 0, rotation: WRENCH_ROTATION }),
    act("getUp"),
    act("walk", { to: JACK_MARK, face: 205 }),
    act("kneel", { kind: "both", hold: 0.2, rise: false }),
    act("crankJack", { ...WORK, side: "right", handle: socket("jack", "handle"), angle: 150 }, { anchor: "raise" }),
    act("getUp"),
    act("walk", { to: WHEEL_MARK, face: 270 }),
    act("kneel", { kind: "both", hold: 0.2, rise: false }),
    act("takeFromCarrier", { prop: "wheel", hand: "right", handle: "gripRight", lift: 0 }),
    act("reseatWheel", {
      hub: socket("hub", "mount"), wheel: socket("wheel", "mount"), lead: "right",
      support: "gripLeft", clearance: 0.082, braceSeconds: 0.6, extractSeconds: 0.7,
      holdSeconds: 0.35, installSeconds: 0.7, releaseSeconds: 0.45,
    }, { anchor: "wheel" }),
    act("getUp"),
    act("walk", { to: JACK_MARK, face: 205 }),
    act("kneel", { kind: "both", hold: 0.2, rise: false }),
    act("crankJack", { ...WORK, side: "right", handle: socket("jack", "handle"), angle: -150 }, { anchor: "lower" }),
    act("getUp"),
    act("walk", { to: WHEEL_MARK, face: 270 }),
    act("kneel", { kind: "both", hold: 0.2, rise: false }),
    act("pickUp", { prop: "wrench", hand: "right", handle: "grip", lift: 0.08 }),
    act("turnFastener", {
      ...WORK, fastener: socket("fastener", "drive"), wrench: socket("wrench", "drive"),
      side: "right", angle: 90, clearance: 0.045,
    }, { anchor: "tighten" }),
    act("putDown", { type: "world", prop: "wrench", hand: "right", to: WRENCH_PARK, yaw: 0, rotation: WRENCH_ROTATION }),
    act("getUp"),
  ])],
  [
    { ...object("jack", "createServiceJack", undefined, JACK_AT.x, JACK_AT.z, 0, JACK_AT.y), fixed: true },
    {
      ...object("hub", "createWheelHub", undefined, HUB_AT.x, HUB_AT.z, 0, HUB_AT.y),
      mounted: mount(HUB_AT, "jack", "saddle", JACK_AT, JACK_SADDLE),
    },
    {
      ...object("wheel", "createServiceWheel", undefined, WHEEL_AT.x, WHEEL_AT.z, 0, WHEEL_AT.y),
      mounted: mount(WHEEL_AT, "hub", "mount", HUB_AT, HUB_WHEEL),
    },
    {
      ...object("fastener", "createWheelFastener", undefined, FASTENER_AT.x, FASTENER_AT.z, 0, FASTENER_AT.y),
      mounted: mount(FASTENER_AT, "hub", "fastenerMount", HUB_AT, HUB_FASTENER),
    },
    {
      ...object("wrench", "createLugWrench", undefined, WRENCH_PARK.x, WRENCH_PARK.z, 0, WRENCH_PARK.y),
      rotation: WRENCH_ROTATION,
    },
  ],
);
