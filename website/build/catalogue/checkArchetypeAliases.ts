import {
  AutoMovieArchetype,
  AutoMovieArchetypeBicycle,
  AutoMovieArchetypeBoat,
  AutoMovieArchetypeCamera,
  AutoMovieArchetypeCar,
  AutoMovieArchetypeCarriage,
  AutoMovieArchetypeChariot,
  AutoMovieArchetypeDinghy,
  AutoMovieArchetypeDiscus,
  AutoMovieArchetypeFrame,
  AutoMovieArchetypeHammerThrow,
  AutoMovieArchetypeHorseCart,
  AutoMovieArchetypeJavelin,
  AutoMovieArchetypeKayak,
  AutoMovieArchetypeLimber,
  AutoMovieArchetypeMotorcycle,
  AutoMovieArchetypeOvalBall,
  AutoMovieArchetypePhone,
  AutoMovieArchetypePuck,
  AutoMovieArchetypeQuadruped,
  AutoMovieArchetypeRemote,
  AutoMovieArchetypeRickshaw,
  AutoMovieArchetypeShoppingTrolley,
  AutoMovieArchetypeShot,
  AutoMovieArchetypeShuttlecock,
  AutoMovieArchetypeSphericalBall,
  AutoMovieArchetypeTablet,
  AutoMovieArchetypeWagon,
  AutoMovieArchetypeWheelbarrow,
} from "@automovie/archetypes";
import * as archetypes from "@automovie/archetypes";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionObstacleAperture,
  IAutoMovieModelPart,
  IAutoMovieTransform,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { compileFunction } from "node:vm";
import ts from "typescript";

import {
  ArchetypeRegistry,
  PlaygroundAddress,
  SCENES,
  SCENES_BLADES,
  SCENES_PARTNER,
  formatSceneChain,
  SceneArchetype,
  sceneTrajectoryBuilder,
} from "@automovie/gallery";
import type { IPlaygroundComposition } from "@automovie/gallery";
import {
  PlaygroundObjects,
  playgroundVehicleTrajectory,
  SceneStatus,
} from "@automovie/gallery/compute";
import { GalleryAddress } from "../../src/gallery/GalleryAddress";
import { GalleryArchetype } from "../../src/gallery/package/GalleryArchetype";
import { GalleryCatalogue } from "../../src/gallery/package/GalleryCatalogue";
import { SceneChainNames } from "../../src/scenes/package/SceneChainNames";

/** A version-two composition encoded by the original lz-string writer. */
const SAVED_LINK: string =
  "#c=N4IgbgpgTgzglgewHYgFwCYA0IYQgEzRwENJ8BaGAYwiQhGwAdoAzBKAW2hjQG0BdbBwCuAF2HEANj1QDsCAEYArCFVEzeoGMOWrRRSbRjkWcAB7io9JlAT5hNKESpXioiABEIYODQYgAazgkQlQQKmIuKGJ-XAIiAHZ-MzQARmwATzQABgA6AA5sAC80LBAM4gB3NABObIBfTC0dFTUiAjhRckliRlEERn9GW3tHZ1d3AGkIDIUEYihCbCCQg17+wew40JAk7BTUcnTytOLT8qq0-OzsUzN41FEoYQhG5t02sJhSAnJGAAtkNYQMM7A5oOMIG5PN5fMCVjsAUChgtIjJQJU4PhRP8crlsgljv8IHAAOb-fSoPKpACsxxxvgCdBgMjy2Wy+UaIAONxOVNyNLOh2OFWqqAALDT6vx6kA";

/** Check the site's saved links, seeded animal samples and restored objects. */
export function checkArchetypeAliases(): void {
  function checkedArchetype(request: Parameters<typeof GalleryArchetype.build>[0]): GalleryCatalogue.Model {
    const built: ReturnType<typeof GalleryArchetype.build> = GalleryArchetype.build(request);
    assert(built.success, request.subject);
    return built.value.archetype;
  }
  const families: readonly ArchetypeRegistry.IFamily[] =
    ArchetypeRegistry.families();
  const registeredRoots: ArchetypeRegistry.IFactory[] = families.flatMap(
    (family: ArchetypeRegistry.IFamily): readonly ArchetypeRegistry.IFactory[] =>
      family.factories,
  );
  assert.deepEqual(
    ArchetypeRegistry.rootIds(),
    registeredRoots.map((root: ArchetypeRegistry.IFactory): string => root.id),
  );
  for (const root of registeredRoots)
    assert.deepEqual(ArchetypeRegistry.get(root.id), root);
  const boat: ArchetypeRegistry.IFactory | undefined =
    ArchetypeRegistry.get("createBoat");
  assert.ok(boat);
  boat.id = "modified";
  assert.equal(ArchetypeRegistry.get("createBoat")?.id, "createBoat");
  assert.equal(ArchetypeRegistry.get("createCar.toString"), undefined);
  assert.equal(ArchetypeRegistry.get("constructor"), undefined);
  assert.equal(sceneTrajectoryBuilder("createCar"), "AutoMovieMotionVehicle.drive");
  assert.equal(
    ArchetypeRegistry.get("createBoat.rowboat")?.expression,
    "archetypes.AutoMovieArchetypeRowboat.create",
  );
  assert.throws(
    () => sceneTrajectoryBuilder("constructor"),
    /"constructor" does not supply a vehicle trajectory\./,
  );
  const bench: IPlaygroundComposition.IObject = {
    subject: "bench",
    producer: "createSeat",
    kind: "bench",
    x: 0,
    z: 0,
    yaw: 0,
    trajectory: { legs: [{ kind: "straight", length: 1 }], cruise: 1 },
  };
  const seat: SceneArchetype.Model = SceneArchetype.model(bench);
  const trajectory = playgroundVehicleTrajectory(bench, seat);
  assert.equal(trajectory.success, false);
  if (trajectory.success) throw new Error("A stationary bench accepted a vehicle trajectory");
  assert.equal(trajectory.value, null);
  assert.equal(trajectory.errors[0]?.path, "trajectory.producer");
  assert.equal(trajectory.errors[0]?.location?.subject, bench.subject);

  const catalogue = GalleryCatalogue.catalogue();
  const listed = catalogue.groups.flatMap((group) =>
    group.subjects.map((subject) => subject.id),
  );
  assert.equal(
    listed.length,
    374,
    "the gallery preserves its visible root IDs",
  );
  const aliases: readonly NonNullable<typeof catalogue.aliases>[number][] =
    catalogue.aliases ?? [];
  assert.equal(aliases.length, 34, "the gallery preserves dispatcher aliases");
  assert.equal(listed.length + aliases.length, 408);
  assert.equal(listed.filter((id) => id === "createGolfTee").length, 1);
  for (const id of ["createWheelHub", "createServiceWheel", "createWheelFastener", "createLugWrench", "createServiceJack"])
    assert.equal(listed.filter((subject) => subject === id).length, 1, id);
  const wheelService = SCENES.find(({ id }) => id === "wheel-service")?.composition;
  assert(wheelService, "the public scene includes the stock service rig");
  const sharedWheel = PlaygroundAddress.decode(PlaygroundAddress.encode(wheelService));
  assert(sharedWheel);
  const wheelProps = PlaygroundObjects.props(sharedWheel.objects!, sharedWheel.performers);
  assert(wheelProps.success);
  const installedWheel = wheelProps.value.props?.find(({ subject }) => subject === "wheel");
  assert(installedWheel?.mounted);
  assert.equal(installedWheel.mounted.prop, "hub");
  assert.equal(installedWheel.mounted.point, "mount");
  assert.match(
    formatSceneChain(sharedWheel, SceneChainNames.read(sharedWheel)),
    /mounted: \{\s*prop: "hub",\s*point: "mount",/,
  );
  assert.equal(listed.filter((id) => id === "createCar").length, 1);
  assert.equal(listed.filter((id) => id === "createBicycle").length, 1);
  assert.equal(listed.filter((id) => id === "createMotorcycle").length, 1);
  assert.equal(listed.filter((id) => id === "createDinghy").length, 1);
  assert.equal(listed.filter((id) => id === "createKayak").length, 1);
  assert.equal(listed.filter((id) => id === "createPhone").length, 1);
  assert.equal(listed.filter((id) => id === "createCamera").length, 1);
  assert.equal(listed.filter((id) => id === "createRemote").length, 1);
  assert.equal(listed.filter((id) => id === "createTablet").length, 1);
  // v0.4.3 saved these IDs; the namespace owners must keep resolving them by name.
  for (const [id, expression] of [
    ["createBowlingPin", "archetypes.AutoMovieArchetypeBowlingPin.create"],
    ["createCymbal", "archetypes.AutoMovieArchetypeInstrument.createCymbal"],
    [
      "createDrumstick",
      "archetypes.AutoMovieArchetypeInstrument.createDrumstick",
    ],
    [
      "createViolinBow",
      "archetypes.AutoMovieArchetypeInstrument.createViolinBow",
    ],
    [
      "createRailPlatform",
      "archetypes.AutoMovieArchetypeRailCarriage.createPlatform",
    ],
  ] as const) {
    assert.equal(ArchetypeRegistry.get(id)?.expression, expression);
    assert.equal(listed.filter((listedId) => listedId === id).length, 1);
  }
  assert.equal(
    ArchetypeRegistry.get("createScenicContainer")?.expression,
    "archetypes.AutoMovieArchetypeScenicContainer.create",
  );
  assert(
    catalogue.groups
      .find((group) => group.name === "vehicles")!
      .subjects.some((subject) => subject.id === "createCar"),
  );
  const vehicleSubjects: readonly string[] = catalogue.groups
    .find((group) => group.name === "vehicles")!
    .subjects.map((subject) => subject.id);
  assert(vehicleSubjects.includes("createBicycle"));
  assert(vehicleSubjects.includes("createMotorcycle"));
  const factories: string[] = ArchetypeRegistry.factoryIds();
  assert.equal(factories.length, 602);
  assert.equal(new Set(factories).size, 602);
  const roots: string[] = ArchetypeRegistry.rootIds();
  assert.equal(roots.length, 408);
  assert.equal(new Set(roots).size, 408);
  assert.equal(Object.hasOwn(archetypes, "createCar"), false);
  assert.equal(Object.hasOwn(archetypes, "createBicycle"), false);
  assert.equal(Object.hasOwn(archetypes, "createMotorcycle"), false);
  assert.equal(Object.hasOwn(archetypes, "createBoat"), false);
  assert.equal(Object.hasOwn(archetypes, "createDinghy"), false);
  assert.equal(Object.hasOwn(archetypes, "createKayak"), false);
  assert.equal(Object.hasOwn(archetypes, "createPhone"), false);
  assert.equal(Object.hasOwn(archetypes, "createCamera"), false);
  assert.equal(Object.hasOwn(archetypes, "createRemote"), false);
  assert.equal(Object.hasOwn(archetypes, "createTablet"), false);
  assert.equal(Object.hasOwn(archetypes, "createCarriage"), false);
  assert.equal(Object.hasOwn(archetypes, "createChariot"), false);
  assert.equal(Object.hasOwn(archetypes, "createHorseCart"), false);
  assert.equal(Object.hasOwn(archetypes, "createLimber"), false);
  assert.equal(Object.hasOwn(archetypes, "createRickshaw"), false);
  assert.equal(Object.hasOwn(archetypes, "createShoppingTrolley"), false);
  assert.equal(Object.hasOwn(archetypes, "createWagon"), false);
  assert.equal(Object.hasOwn(archetypes, "createWheelbarrow"), false);
  assert.equal(Object.hasOwn(archetypes, "createDiscus"), false);
  assert.equal(Object.hasOwn(archetypes, "createHammerThrow"), false);
  assert.equal(Object.hasOwn(archetypes, "createJavelin"), false);
  assert.equal(Object.hasOwn(archetypes, "createOvalBall"), false);
  assert.equal(Object.hasOwn(archetypes, "createPuck"), false);
  assert.equal(Object.hasOwn(archetypes, "createShot"), false);
  assert.equal(Object.hasOwn(archetypes, "createShuttlecock"), false);
  assert.equal(Object.hasOwn(archetypes, "createSphericalBall"), false);
  assert.equal(
    ArchetypeRegistry.get("createCar")?.call,
    AutoMovieArchetypeCar.create,
  );
  assert.equal(
    ArchetypeRegistry.get("createCar")?.expression,
    "archetypes.AutoMovieArchetypeCar.create",
  );
  assert.deepEqual(ArchetypeRegistry.get("createCar")?.variant, {
    key: "kind",
    values: AutoMovieArchetypeCar.KINDS,
  });
  assert.equal(
    ArchetypeRegistry.get("createBicycle")?.call,
    AutoMovieArchetypeBicycle.create,
  );
  assert.equal(
    ArchetypeRegistry.get("createBicycle")?.expression,
    "archetypes.AutoMovieArchetypeBicycle.create",
  );
  assert.deepEqual(ArchetypeRegistry.get("createBicycle")?.variant, {
    key: "",
    values: [],
  });
  assert.equal(
    ArchetypeRegistry.get("createMotorcycle")?.call,
    AutoMovieArchetypeMotorcycle.create,
  );
  for (const [id, owner, create] of [
    [
      "createCarriage",
      "AutoMovieArchetypeCarriage",
      AutoMovieArchetypeCarriage.create,
    ],
    [
      "createChariot",
      "AutoMovieArchetypeChariot",
      AutoMovieArchetypeChariot.create,
    ],
    [
      "createHorseCart",
      "AutoMovieArchetypeHorseCart",
      AutoMovieArchetypeHorseCart.create,
    ],
    [
      "createLimber",
      "AutoMovieArchetypeLimber",
      AutoMovieArchetypeLimber.create,
    ],
    [
      "createRickshaw",
      "AutoMovieArchetypeRickshaw",
      AutoMovieArchetypeRickshaw.create,
    ],
    [
      "createShoppingTrolley",
      "AutoMovieArchetypeShoppingTrolley",
      AutoMovieArchetypeShoppingTrolley.create,
    ],
    ["createWagon", "AutoMovieArchetypeWagon", AutoMovieArchetypeWagon.create],
    [
      "createWheelbarrow",
      "AutoMovieArchetypeWheelbarrow",
      AutoMovieArchetypeWheelbarrow.create,
    ],
  ] as const) {
    assert.equal(ArchetypeRegistry.get(id)?.call, create);
    assert.equal(ArchetypeRegistry.get(id)?.validates, true, id);
    assert.equal(
      ArchetypeRegistry.get(id)?.expression,
      "archetypes." + owner + ".create",
    );
    assert.equal(listed.filter((listedId) => listedId === id).length, 1);
  }
  assert.equal(ArchetypeRegistry.get("createCart")?.validates, true);
  for (const id of [
    "createBoat", "createCanoe", "createCanoePaddle", "createDinghy",
    "createKayak", "createKayakPaddle", "createPullingBoat", "createRowboat",
    "createScenicShip",
  ]) assert.equal(ArchetypeRegistry.get(id)?.validates, true, id);
  assert.equal(
    ArchetypeRegistry.get("createMotorcycle")?.expression,
    "archetypes.AutoMovieArchetypeMotorcycle.create",
  );
  assert.deepEqual(ArchetypeRegistry.get("createMotorcycle")?.variant, {
    key: "kind",
    values: AutoMovieArchetypeMotorcycle.KINDS,
  });
  assert.equal(
    ArchetypeRegistry.get("createBoat")?.call,
    AutoMovieArchetypeBoat.create,
  );
  assert.equal(
    ArchetypeRegistry.get("createBoat")?.expression,
    "archetypes.AutoMovieArchetypeBoat.create",
  );
  assert.deepEqual(ArchetypeRegistry.get("createBoat")?.variant, {
    key: "kind",
    values: AutoMovieArchetypeBoat.KINDS,
  });
  assert.equal(
    ArchetypeRegistry.get("createDinghy")?.call,
    AutoMovieArchetypeDinghy.create,
  );
  assert.equal(
    ArchetypeRegistry.get("createDinghy")?.expression,
    "archetypes.AutoMovieArchetypeDinghy.create",
  );
  assert.deepEqual(ArchetypeRegistry.get("createDinghy")?.variant, {
    key: "",
    values: [],
  });
  assert.equal(
    ArchetypeRegistry.get("createKayak")?.call,
    AutoMovieArchetypeKayak.create,
  );
  assert.equal(
    ArchetypeRegistry.get("createKayak")?.expression,
    "archetypes.AutoMovieArchetypeKayak.create",
  );
  assert.deepEqual(ArchetypeRegistry.get("createKayak")?.variant, {
    key: "",
    values: [],
  });
  for (const [id, kind, ownerName, create] of [
    [
      "createPhone",
      "phone",
      "AutoMovieArchetypePhone",
      AutoMovieArchetypePhone.create,
    ],
    [
      "createCamera",
      "camera",
      "AutoMovieArchetypeCamera",
      AutoMovieArchetypeCamera.create,
    ],
    [
      "createRemote",
      "remote",
      "AutoMovieArchetypeRemote",
      AutoMovieArchetypeRemote.create,
    ],
    [
      "createTablet",
      "tablet",
      "AutoMovieArchetypeTablet",
      AutoMovieArchetypeTablet.create,
    ],
  ] as const) {
    assert.equal(ArchetypeRegistry.get(id)?.call, create);
    assert.equal(
      ArchetypeRegistry.get(id)?.expression,
      `archetypes.${ownerName}.create`,
    );
    assert.deepEqual(ArchetypeRegistry.get(id)?.variant, {
      key: "",
      values: [],
    });
    assert.equal(ArchetypeRegistry.get(`createDevice.${kind}`)?.call, create);
  }
  assert.equal(
    new Set(listed).size,
    listed.length,
    "every displayed producer has exactly one catalogue entry",
  );
  const savedCar: IPlaygroundComposition = {
    version: 3,
    seed: "saved-car",
    performers: [],
    mutuals: [],
    objects: [
      {
        subject: "car",
        producer: "createCar",
        kind: "sedan",
        seed: 3,
        x: 0,
        z: 0,
        yaw: 0,
      },
    ],
  };
  assert.deepEqual(SceneStatus.lacks(savedCar), []);
  const stockSedan = AutoMovieArchetypeCar.create({ kind: "sedan" }, 3);
  assert(stockSedan.success);
  assert.deepEqual(
    SceneArchetype.model(savedCar.objects![0]!),
    stockSedan.value,
  );
  const savedCarCode: string = formatSceneChain(
    savedCar,
    SceneChainNames.read(savedCar),
  );
  assert.match(savedCarCode, /archetypes\.AutoMovieArchetypeCar\.create\(/);
  assert.doesNotMatch(savedCarCode, /archetypes\.createCar\(/);
  const savedVehicles: IPlaygroundComposition = {
    version: 3,
    seed: "saved-vehicles",
    performers: [],
    mutuals: [],
    objects: [
      {
        subject: "bicycle",
        producer: "createBicycle",
        seed: 3,
        x: -1,
        z: 0,
        yaw: 0,
      },
      {
        subject: "motorcycle",
        producer: "createMotorcycle",
        kind: "motorcycle",
        seed: 5,
        x: 1,
        z: 0,
        yaw: 0,
      },
      {
        subject: "rowboat",
        producer: "createBoat",
        kind: "rowboat",
        seed: 7,
        x: 0,
        z: 2,
        yaw: 0,
      },
      {
        subject: "dinghy",
        producer: "createDinghy",
        seed: 7,
        x: 0,
        z: 4,
        yaw: 0,
      },
      {
        subject: "kayak",
        producer: "createKayak",
        seed: 7,
        x: 0,
        z: 6,
        yaw: 0,
      },
    ],
  };
  assert.deepEqual(SceneStatus.lacks(savedVehicles), []);
  const bicycle = AutoMovieArchetypeBicycle.create({}, 3);
  assert(bicycle.success);
  assert.deepEqual(SceneArchetype.model(savedVehicles.objects![0]!), bicycle.value);
  const motorcycle = AutoMovieArchetypeMotorcycle.create({ kind: "motorcycle" }, 5);
  assert(motorcycle.success);
  assert.deepEqual(
    SceneArchetype.model(savedVehicles.objects![1]!),
    motorcycle.value,
  );
  for (const [index, result] of [
    [2, AutoMovieArchetypeBoat.create({ kind: "rowboat" }, 7)],
    [3, AutoMovieArchetypeDinghy.create({}, 7)],
    [4, AutoMovieArchetypeKayak.create({}, 7)],
  ] as const) {
    assert(result.success);
    assert.deepEqual(SceneArchetype.model(savedVehicles.objects![index]!), result.value);
  }
  const savedVehiclesCode: string = formatSceneChain(
    savedVehicles,
    SceneChainNames.read(savedVehicles),
  );
  assert.match(
    savedVehiclesCode,
    /archetypes\.AutoMovieArchetypeBicycle\.create\(/,
  );
  assert.match(
    savedVehiclesCode,
    /archetypes\.AutoMovieArchetypeMotorcycle\.create\(/,
  );
  assert.match(
    savedVehiclesCode,
    /archetypes\.AutoMovieArchetypeBoat\.create\(/,
  );
  assert.match(
    savedVehiclesCode,
    /archetypes\.AutoMovieArchetypeDinghy\.create\(/,
  );
  assert.match(
    savedVehiclesCode,
    /archetypes\.AutoMovieArchetypeKayak\.create\(/,
  );
  const savedDevices: IPlaygroundComposition = {
    version: 3,
    seed: "saved-devices",
    performers: [],
    mutuals: [],
    objects: [
      {
        subject: "phone",
        producer: "createPhone",
        seed: 11,
        x: 0,
        z: 0,
        yaw: 0,
      },
      {
        subject: "camera",
        producer: "createCamera",
        seed: 12,
        x: 1,
        z: 0,
        yaw: 0,
      },
      {
        subject: "remote",
        producer: "createRemote",
        seed: 13,
        x: 2,
        z: 0,
        yaw: 0,
      },
      {
        subject: "tablet",
        producer: "createTablet",
        seed: 14,
        x: 3,
        z: 0,
        yaw: 0,
      },
    ],
  };
  assert.deepEqual(SceneStatus.lacks(savedDevices), []);
  for (const [index, made] of [
    [0, AutoMovieArchetypePhone.create({}, 11)],
    [1, AutoMovieArchetypeCamera.create({}, 12)],
    [2, AutoMovieArchetypeRemote.create({}, 13)],
    [3, AutoMovieArchetypeTablet.create({}, 14)],
  ] as const) {
    assert(made.success);
    assert.deepEqual(SceneArchetype.model(savedDevices.objects![index]!), made.value);
  }
  const savedDevicesCode: string = formatSceneChain(
    savedDevices,
    SceneChainNames.read(savedDevices),
  );
  for (const owner of [
    "AutoMovieArchetypePhone",
    "AutoMovieArchetypeCamera",
    "AutoMovieArchetypeRemote",
    "AutoMovieArchetypeTablet",
  ])
    assert.match(
      savedDevicesCode,
      new RegExp(`archetypes\\.${owner}\\.create\\(`),
    );
  const aliased = new Set(aliases.map((alias) => alias.id));
  assert(aliased.has("createBoat"));
  assert(
    listed.every((id) => !aliased.has(id)),
    "no saved dispatcher is also listed beside its named forms",
  );
  const animals = {
    horse: "createHorse",
    pony: "createPony",
    donkey: "createDonkey",
    mule: "createMule",
    dog: "createDog",
    cat: "createCat",
    ox: "createOx",
    camel: "createCamel",
    deer: "createDeer",
  } as const;
  const devices = [
    ["createDevice", "phone", "createPhone"],
    ["createDevice", "camera", "createCamera"],
    ["createDevice", "remote", "createRemote"],
    ["createDevice", "tablet", "createTablet"],
    ["createDevice", "walkieTalkie", "createRadio"],
    ["createKeyboard", "keyboard", "createDesktopKeyboard"],
    ["createKeyboard", "laptop", "createLaptop"],
  ] as const;
  for (const [legacy, variant, subject] of [
    ...Object.entries(animals).map(
      ([kind, id]) => ["createQuadruped", kind, id] as const,
    ),
    ...devices,
  ]) {
    assert.deepEqual(
      listed.filter((id) => id === subject),
      [subject],
    );
    assert(!listed.includes(legacy));
    assert.equal(typeof GalleryCatalogue.producer(legacy)?.call, "function");
    const request = GalleryAddress.decode(
      `?subject=${legacy}&variant=${variant}&seed=7&affordances=0&move.hinge=63`,
      catalogue,
    );
    assert.deepEqual(request, {
      subject,
      variant: "",
      seed: 7,
      state: { hinge: 63 },
      affordances: false,
    });
    assert.equal(
      new URLSearchParams(GalleryAddress.encode(request)).get("subject"),
      subject,
    );
  }
  assert.equal(
    GalleryAddress.decode("?subject=createQuadruped", catalogue).subject,
    "createHorse",
  );
  assert.equal(
    GalleryAddress.decode("?subject=createDoor&variant=hinged", catalogue)
      .variant,
    "hinged",
  );
  assert(
    Object.is(
      GalleryCatalogue.producer("createQuadruped")?.call,
      AutoMovieArchetypeQuadruped.create,
    ),
  );
  for (const subject of ["createQuadruped", "createFoal", ...Object.values(animals)])
    assert.equal(GalleryCatalogue.producer(subject)?.validates, true, subject);
  for (const subject of ["createBird", "createFish", "createSnake", "createInsect", "createFlower", "createGrass", "createShrub"])
    assert.equal(GalleryCatalogue.producer(subject)?.validates, true, subject);
  const quadruped = ArchetypeRegistry.get("createQuadruped");
  assert(quadruped);
  const invalid = ArchetypeRegistry.construct(quadruped, { kind: "bird" });
  assert(!invalid.success && invalid.value === null);
  assert(invalid.errors.some((finding) => finding.path === "kind" && finding.value === "bird"));

  const ballAlias = aliases.find((alias) => alias.id === "createBall");
  assert(ballAlias, "createBall preserves its saved dispatcher route");
  const basketball: ArchetypeRegistry.IFactory | undefined =
    ArchetypeRegistry.get("createBall.basketball");
  assert.equal(
    basketball?.expression,
    "archetypes.AutoMovieArchetypeSphericalBall.create",
  );
  assert.deepEqual(basketball?.variant, {
    key: "kind",
    values: AutoMovieArchetypeSphericalBall.KINDS,
  });
  const savedBasketball = GalleryAddress.decode(
    "?subject=createBall&variant=basketball&seed=7",
    catalogue,
  );
  assert.equal(savedBasketball.subject, "createSphericalBall");
  assert.equal(savedBasketball.variant, "basketball");
  assert.deepEqual(
    ballAlias.variants.map((variant) => variant.id),
    [
      "football",
      "futsal",
      "basketball",
      "volleyball",
      "handball",
      "tennis",
      "tableTennis",
      "padel",
      "squash",
      "baseball",
      "softball",
      "golf",
      "cricket",
      "bowling",
      "pool",
      "rugby",
      "americanFootball",
      "fieldHockey",
      "lacrosse",
      "puck",
    ],
  );

  const cartAlias = aliases.find((alias) => alias.id === "createCart");
  assert(cartAlias, "createCart preserves its saved dispatcher route");
  assert.deepEqual(
    cartAlias.variants.map((variant) => variant.id),
    [
      "trolley",
      "wheelbarrow",
      "cart",
      "rickshaw",
      "chariot",
      "limber",
      "wagon",
      "carriage",
    ],
  );
  const sportProjectileOwners = [
    [
      "createDiscus",
      "AutoMovieArchetypeDiscus",
      AutoMovieArchetypeDiscus.create,
    ],
    [
      "createHammerThrow",
      "AutoMovieArchetypeHammerThrow",
      AutoMovieArchetypeHammerThrow.create,
    ],
    [
      "createJavelin",
      "AutoMovieArchetypeJavelin",
      AutoMovieArchetypeJavelin.create,
    ],
    [
      "createOvalBall",
      "AutoMovieArchetypeOvalBall",
      AutoMovieArchetypeOvalBall.create,
    ],
    ["createPuck", "AutoMovieArchetypePuck", AutoMovieArchetypePuck.create],
    ["createShot", "AutoMovieArchetypeShot", AutoMovieArchetypeShot.create],
    [
      "createShuttlecock",
      "AutoMovieArchetypeShuttlecock",
      AutoMovieArchetypeShuttlecock.create,
    ],
    [
      "createSphericalBall",
      "AutoMovieArchetypeSphericalBall",
      AutoMovieArchetypeSphericalBall.create,
    ],
  ] as const;
  for (const [id, owner, create] of sportProjectileOwners) {
    assert.equal(ArchetypeRegistry.get(id)?.call, create);
    assert.equal(
      ArchetypeRegistry.get(id)?.expression,
      "archetypes." + owner + ".create",
    );
    assert.equal(listed.filter((listedId) => listedId === id).length, 1);
  }
  for (const id of ["createDiscus", "createHammerThrow", "createJavelin"])
    assert.equal(ArchetypeRegistry.get(id)?.validates, true, id);
  for (const legacy of [
    "createInstrument",
    "createGoal",
    "createStick",
    "createClub",
    "createBall",
    "createTool",
    "createLongTool",
    "createCareItem",
    "createStationery",
    "createWearable",
    "createSmoking",
    "createAppliance",
    "createMachine",
    "createSanitary",
    "createStreetFixture",
    "createObstacle",
    "createMobilityAid",
    "createBed",
    "createStorage",
    "createVessel",
    "createTray",
    "createLight",
    "createScenicContainer",
    "createCart",
    "createBoat",
    "createStageWeaponProp",
    "createStageBladeProp",
    "createBow",
    "createHolster",
    "createProjectile",
    "createArmour",
  ]) {
    const alias = catalogue.aliases?.find((item) => item.id === legacy);
    assert(alias, `${legacy} has a gallery alias`);
    assert(
      !listed.includes(legacy),
      `${legacy} is represented by its named forms`,
    );
    assert.deepEqual(
      alias.variants.map((item) => item.id),
      GalleryCatalogue.variants(GalleryCatalogue.producer(legacy)!).list,
    );
    for (const replacement of alias.variants) {
      const request = GalleryAddress.decode(
        `?subject=${legacy}&variant=${replacement.id}&seed=7&affordances=0`,
        catalogue,
      );
      assert.equal(request.subject, replacement.subject);
      assert.equal(request.variant, replacement.variant);
      assert.equal(request.seed, 7);
      assert.equal(request.affordances, false);
      const original: GalleryCatalogue.Model = checkedArchetype({
        ...request,
        subject: legacy,
        variant: replacement.id,
      });
      const named: GalleryCatalogue.Model = checkedArchetype(request);
      const label = `${legacy}/${replacement.id}`;
      // A named form keeps the legacy geometry and every legacy affordance; it
      // may add affordances, as the cargo pod adds its mount.
      const { affordances, ...model } = named;
      const { affordances: originalContacts, ...originalModel } = original;
      assert.deepEqual(model, originalModel, `${label} retains its geometry`);
      for (const contact of originalContacts ?? [])
        assert.deepEqual(
          affordances?.find((each: GalleryCatalogue.Model["affordances"][number]): boolean => each.id === contact.id),
          contact,
          `${label} retains its ${contact.id} affordance`,
        );
      assert.deepEqual(
        named.dimensions,
        original.dimensions,
        `${label} seeded dimensions`,
      );
    }
  }

  for (const [legacy, kind, subject, variant] of [
    ["createClub", "bat", "createBaseballBat", ""],
    ["createGoal", "iceHockeyGoal", "createFieldGoal", "iceHockeyGoal"],
    ["createBall", "americanFootball", "createOvalBall", "americanFootball"],
    ["createStationery", "paper", "createPaper", "sheet"],
    ["createStationery", "map", "createPaper", "foldedMap"],
  ] as const) {
    const oldRequest = {
      subject: legacy,
      variant: kind,
      seed: 7,
      state: {},
      affordances: true,
    };
    const request = GalleryAddress.decode(
      GalleryAddress.encode(oldRequest),
      catalogue,
    );
    assert.deepEqual(request, { ...oldRequest, subject, variant });
    assert.deepEqual(
      checkedArchetype(request),
      checkedArchetype(oldRequest),
      `${legacy}/${kind} retains its displayed geometry`,
    );
  }
  assert(
    catalogue.groups
      .find((group) => group.name === "sport")!
      .subjects.some((subject) => subject.id === "createBaseballBat"),
  );
  const paper = {
    subject: "map",
    producer: "createPaper",
    kind: "foldedMap",
    seed: 7,
    x: 0,
    z: 0,
    yaw: 0,
  };
  assert.deepEqual(
    SceneArchetype.model(paper),
    SceneArchetype.model({
      ...paper,
      producer: "createStationery",
      kind: "map",
    }),
  );
  const mapScene: IPlaygroundComposition = {
    version: 3,
    seed: "map",
    performers: [],
    mutuals: [],
    objects: [paper],
  };
  assert.match(
    formatSceneChain(mapScene, SceneChainNames.read(mapScene)),
    /archetypes\.AutoMovieArchetypePaper\.create\(\{\s*format:\s*"foldedMap"/,
    "the emitted scene uses the producer's actual format parameter",
  );
  checkFormattedArchetypes(mapScene, ["map"]);
  const carEntry: IPlaygroundComposition = SCENES_PARTNER.find(
    ({ id }) => id === "into-a-car",
  )!.composition!;
  assert.match(
    formatSceneChain(carEntry, SceneChainNames.read(carEntry)),
    /AutoMovieMotionHumanObject\.prepareApertures\(car\)\(carAt\)\.find\(\(o\) => o\.id === "driverAperture"\)/,
  );
  const entry = PlaygroundObjects.resolve(
    { through: { $aperture: "car", id: "driverAperture" } },
    carEntry.objects!,
  );
  assert(entry.success);
  assert.equal((entry.value.through as IAutoMovieMotionObstacleAperture).id, "driverAperture");

  const sheathed: IPlaygroundComposition = SCENES_BLADES.find(
    ({ id }) => id === "sword-drill",
  )!.composition!;
  assert.match(
    formatSceneChain(sheathed, SceneChainNames.read(sheathed)),
    /AutoMovieMotionProp\.sheathe\(props\[/,
  );
  const withScabbard = PlaygroundObjects.props(
    sheathed.objects!,
    sheathed.performers,
  );
  assert(withScabbard.success);
  assert.equal(
    withScabbard.value.props?.find(({ subject }) => subject === "swordA")?.mounted?.prop,
    "scabbardA",
  );

  const cavalry: IPlaygroundComposition = SCENES_PARTNER.find(
    ({ id }) => id === "cavalry-charge",
  )!.composition!;
  const mountedCode: string = formatSceneChain(
    cavalry,
    SceneChainNames.read(cavalry),
  );
  assert.match(
    mountedCode,
    /declare const h0Ride: archetypes\.AutoMovieArchetypeRide\.IRide<string, string>;/,
  );
  assert.match(mountedCode, /cues\["h0:gaits"\] = h0Gaits/);
  assert.match(mountedCode, /^\s+cues,$/m);
  const fitted: GalleryCatalogue.Model = checkedArchetype(
    GalleryAddress.decode(
      "?subject=createStageFittedCarrier&seed=7",
      catalogue,
    ),
  );
  assert(fitted.affordance("mouth"));
  assert(fitted.affordance("seated"));

  for (const [kind, gait, speed] of [
    ["horse", "trot", 3.5],
    ["dog", "walk", 0.75],
  ] as const) {
    const request = {
      subject: "createQuadruped",
      variant: kind,
      seed: 7,
      state: {},
      affordances: true,
    };
    const legacy: GalleryCatalogue.Model = checkedArchetype(request);
    const named: GalleryCatalogue.Model = checkedArchetype(
      GalleryAddress.decode(GalleryAddress.encode(request), catalogue),
    );
    assert.deepEqual(
      named.dimensions,
      legacy.dimensions,
      `${kind} seeded dimensions`,
    );
    assert.deepEqual(
      named.affordances,
      legacy.affordances,
      `${kind} rest contacts`,
    );
    assert(legacy.body !== null && named.body !== null);
    const trajectory: AutoMovieArchetypeQuadruped.IRideTrajectory = {
      start: { x: 0, z: 0, heading: 0 },
      legs: [{ kind: "straight", length: 9 }],
      cruise: speed,
      startSpeed: speed,
      endSpeed: speed,
    };
    const oldAdmission =
      AutoMovieArchetypeQuadruped.ride(
        legacy as AutoMovieArchetype,
        trajectory,
        gait,
      );
    const newAdmission =
      AutoMovieArchetypeQuadruped.ride(
        named as AutoMovieArchetype,
        trajectory,
        gait,
      );
    assert(oldAdmission.success && newAdmission.success);
    const oldRide = oldAdmission.value;
    const newRide = newAdmission.value;
    assert.deepEqual(newRide.instants, oldRide.instants, `${kind} gait events`);
    const landings = newRide.instants.filter(
      (event) => event.label === "leftForeOn" && event.time > 0,
    );
    const landing = landings[0]!.time;
    const sample = newRide.at(landing);
    assert.deepEqual(
      sample.archetype.parts,
      oldRide.at(landing).archetype.parts,
      `${kind} posed rig at a forefoot landing`,
    );
    assert(
      Math.abs(
        terminalSole(
          sample.archetype.parts.find((part) => part.id === "leftForePastern")!,
          sample.placement,
        ),
      ) <= 0.001,
      `${kind} forefoot reaches the ground at landing`,
    );
    if (kind === "dog") {
      // Seed 7 gives this tempo. Light et al. 2010 Table 1
      // supplies the pooled mean and standard deviation in seconds.
      const expected = 1.11 + 0.7686978130595332 * 0.13;
      assert(
        Math.abs(landings[1]!.time - landing - expected) <= 1e-9,
        "the seeded dog's actual stride uses its recorded tempo",
      );
    }
  }

  const dog = GalleryAddress.decode(
    "?subject=createQuadruped&variant=dog&seed=7",
    catalogue,
  );
  const collared = {
    mass: 22,
    collar: {
      width: 0.02,
      thickness: 0.003,
      leadLength: 0.6,
      leadRadius: 0.004,
    },
  };
  const oldLead = ArchetypeRegistry.build(
    "createQuadruped",
    { ...collared, kind: "dog" },
    dog.seed ?? undefined,
  ).affordance("lead");
  const newLead = ArchetypeRegistry.build(
    dog.subject,
    collared,
    dog.seed ?? undefined,
  ).affordance("lead");
  assert.deepEqual(newLead, oldLead, "the named dog's lead retains its frame");

  const restored = PlaygroundAddress.decode(SAVED_LINK)!;
  assert.equal(restored.version, 2);
  assert.deepEqual(
    restored.objects?.map((object) => object.seed),
    [7, 7, undefined],
  );
  assert.deepEqual(
    PlaygroundAddress.decode(PlaygroundAddress.encode(restored)),
    restored,
  );
  const savedObjects: readonly IPlaygroundComposition.IObject[] =
    restored.objects!;
  assert.deepEqual(
    savedObjects.map(
      (object: IPlaygroundComposition.IObject): string => object.producer,
    ),
    ["createDevice", "createKeyboard", "createDevice"],
  );
  const names = ["createCamera", "createLaptop", "createPhone"] as const;
  const canonical: IPlaygroundComposition = {
    ...restored,
    version: 3,
    objects: savedObjects.map((object, index) => ({
      ...object,
      producer: names[index]!,
      kind: undefined,
    })),
  };
  const named: IPlaygroundComposition = PlaygroundAddress.decode(
    PlaygroundAddress.encode(canonical),
  )!;
  const namedObjects: readonly IPlaygroundComposition.IObject[] =
    named.objects!;
  assert.equal(named.version, 3);
  assert.deepEqual(
    namedObjects.map(
      (object: IPlaygroundComposition.IObject): string => object.producer,
    ),
    names,
  );
  /*
   * Scenarios:
   * 1. The saved v2 dispatcher calls and v3 canonical names emit usable SDK
   *    imports and create the same objects as the site restores.
   * 2. The v3 paper fixture above uses the paper namespace and authored format.
   */
  const bindings: readonly string[] = [
    "lens_fixture",
    "edit_laptop",
    "saved_phone",
  ];
  checkFormattedArchetypes(restored, bindings);
  checkFormattedArchetypes(named, bindings);
  const placedResult = PlaygroundObjects.props(savedObjects, restored.performers);
  const namedResult = PlaygroundObjects.props(
    namedObjects,
    restored.performers,
  );
  assert(placedResult.success && namedResult.success);
  const placed = placedResult.value.props!;
  const namedPlaced = namedResult.value.props!;
  assert.deepEqual(
    placed.map((prop) => prop.subject),
    ["lens-fixture", "edit-laptop", "saved-phone"],
  );
  assert.deepEqual(placed[0]!.frame.position, { x: 1, y: 0.8, z: 2 });
  assert(Math.abs(placed[0]!.frame.rotation.y - Math.SQRT1_2) <= 1e-9);
  assert(Math.abs(placed[0]!.frame.rotation.w - Math.SQRT1_2) <= 1e-9);
  assert.equal(placed[1]!.fixed, true);
  assert.deepEqual(placed[1]!.frame.position, { x: -1, y: 1, z: 1 });
  assert(Math.abs(placed[1]!.frame.rotation.y - 1) <= 1e-9);
  assert(Math.abs(placed[1]!.frame.rotation.w) <= 1e-9);
  const phone = SceneArchetype.model(savedObjects[2]!);
  assert(phone instanceof AutoMovieArchetype);
  assert.equal(phone.dimensions.width, 0.071);
  assert.equal(phone.dimensions.height, 0.151);
  assert.equal(phone.dimensions.thickness, 0.008);
  for (const [index, contact] of ["support", "homeRow", "screen"].entries()) {
    const oldProp = placed[index]!;
    const newProp = namedPlaced[index]!;
    assert.equal(newProp.subject, oldProp.subject);
    assert.deepEqual(newProp.frame, oldProp.frame);
    assert(oldProp.points[contact] !== undefined);
    assert.deepEqual(newProp.points[contact], oldProp.points[contact]);
    const savedModel: SceneArchetype.Model = SceneArchetype.model(
      savedObjects[index]!,
    );
    const namedModel: SceneArchetype.Model = SceneArchetype.model(
      namedObjects[index]!,
    );
    if (namedObjects[index]!.producer === "createLaptop")
      checkSavedLaptop(savedModel, namedModel);
    else assert.deepEqual(namedModel, savedModel);
  }
}

/*
 * The saved keyboard recipe keeps fixed contacts. The named laptop adds
 * the display hinge at the same open geometry and contact frames.
 */
function checkSavedLaptop(
  saved: SceneArchetype.Model,
  named: SceneArchetype.Model,
): void {
  const { affordances: savedSites, parts: savedParts, ...savedBody } = saved;
  const { affordances: namedSites, parts: namedParts, ...namedBody } = named;
  assert.deepEqual(namedBody, savedBody);
  assert.equal(saved.hasArticulations, false);
  assert.equal(named.hasArticulations, true);
  assert.deepEqual(
    savedSites.map(({ id, rides }) => [id, rides]),
    [
      ["keys", undefined],
      ["homeRow", undefined],
      ["screen", undefined],
      ["lid", undefined],
    ],
  );
  const hinge = named.affordance("hinge");
  assert.equal(hinge.kind, "hinge");
  assert.equal(hinge.travel, 110);
  assert.deepEqual(hinge.parts, ["lid"]);
  assert.deepEqual(
    namedSites.filter(({ id }) => id !== "hinge"),
    savedSites.map((site) =>
      site.id === "screen" || site.id === "lid"
        ? { ...site, rides: "hinge" }
        : site,
    ),
  );

  const savedLid = savedParts.find(({ id }) => id === "lid")?.transform;
  const namedLid = namedParts.find(({ id }) => id === "lid")?.transform;
  assert.ok(savedLid && namedLid);
  // Composing zero hinge travel normalizes the same lid rotation.
  for (const axis of ["x", "y", "z", "w"] as const)
    assert(Math.abs(namedLid.rotation[axis] - savedLid.rotation[axis]) <= 1e-12);
  assert.deepEqual(
    namedParts,
    savedParts.map((part) =>
      part.id === "lid"
        ? { ...part, transform: { ...savedLid, rotation: namedLid.rotation } }
        : part,
    ),
  );
}

/*
 * Run the emitted asset statements without the rest of the scene, which
 * needs the prepared human bodies that the displayed source declares.
 */
function checkFormattedArchetypes(
  composition: IPlaygroundComposition,
  bindings: readonly string[],
): void {
  const formatted: ts.SourceFile = ts.createSourceFile(
    "saved-scene.ts",
    formatSceneChain(composition, SceneChainNames.read(composition)),
    ts.ScriptTarget.ES2022,
  );
  const sdkImport: ts.Statement | undefined = formatted.statements.find(
    (statement: ts.Statement): boolean =>
      ts.isImportDeclaration(statement) &&
      ts.isStringLiteral(statement.moduleSpecifier) &&
      statement.moduleSpecifier.text === "@automovie/archetypes",
  );
  assert(
    sdkImport !== undefined,
    "formatted scene must import the archetype SDK",
  );
  const requested: ReadonlySet<string> = new Set<string>(bindings);
  const setup = new Set<string>(["errors", "warnings", "unavailable"]);
  const prepared = formatted.statements
    .filter(ts.isVariableStatement)
    .flatMap((statement) => [...statement.declarationList.declarations])
    .find((declaration) => ts.isIdentifier(declaration.name) && declaration.name.text === "prepared")
    ?.initializer;
  assert(prepared && ts.isCallExpression(prepared));
  const body = prepared.expression;
  assert(ts.isParenthesizedExpression(body) && ts.isArrowFunction(body.expression) && ts.isBlock(body.expression.body));
  const statements = body.expression.body.statements;
  const models: ts.VariableStatement[] = statements.filter(
    (statement: ts.Statement): statement is ts.VariableStatement =>
      ts.isVariableStatement(statement) &&
      statement.declarationList.declarations.some(
        (declaration: ts.VariableDeclaration): boolean =>
          ts.isIdentifier(declaration.name) &&
          requested.has(declaration.name.text),
      ),
  );
  assert.equal(
    models.length,
    bindings.length,
    "every saved object must be emitted",
  );
  const source: string = [
    sdkImport.getText(formatted),
    "export const built = (() => {",
    ...statements.filter((statement): boolean => {
      if (ts.isFunctionDeclaration(statement)) return statement.name?.text === "readResult";
      if (ts.isIfStatement(statement) && ts.isBinaryExpression(statement.expression) &&
          ts.isIdentifier(statement.expression.left)) return requested.has(statement.expression.left.text);
      return ts.isVariableStatement(statement) && statement.declarationList.declarations.some(
          (declaration) => ts.isIdentifier(declaration.name) &&
            (requested.has(declaration.name.text) || setup.has(declaration.name.text)),
        );
    }).map((statement) => statement.getText(formatted)),
    `return { success: true, value: [${bindings.join(", ")}] };`,
    "})();",
  ].join("\n");
  const compiled: ts.TranspileOutput = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
    fileName: formatted.fileName,
    reportDiagnostics: true,
  });
  assert.deepEqual(compiled.diagnostics, []);
  const output: Record<string, unknown> = {};
  compileFunction(compiled.outputText, ["require", "exports"], {
    filename: "saved-archetype-models.cjs",
  })(require, output);
  const result: unknown = output.built;
  assert(typeof result === "object" && result !== null &&
    "success" in result && result.success === true && "value" in result);
  const built = result.value;
  assert(Array.isArray(built));
  assert.equal(built.length, composition.objects?.length);
  for (const [index, object] of composition.objects!.entries()) {
    const actual: unknown = built[index];
    assert(actual instanceof AutoMovieArchetype);
    const restored: SceneArchetype.Model = SceneArchetype.model(object);
    assert.equal(actual.archetype, restored.archetype);
    assert.equal(actual.id, restored.id);
    assert.deepEqual(actual.provenance.models, restored.provenance.models);
    assert.deepEqual(
      Object.keys(actual.dimensions),
      Object.keys(restored.dimensions),
    );
    for (const [dimension, value] of Object.entries(restored.dimensions)) {
      const observed: number | undefined = actual.dimensions[dimension];
      assert(
        value === undefined
          ? observed === undefined
          : observed !== undefined && Math.abs(observed - value) <= 1e-12,
        `${object.producer} dimension ${dimension} must survive formatting`,
      );
    }
  }
}

/** Lowest world point of the complete terminal rod, including its radius. */
function terminalSole(
  part: IAutoMovieModelPart,
  frame: IAutoMovieTransform,
): number {
  assert(part.transform && part.geometry.type === "primitive");
  const shape = part.geometry.shape;
  assert(shape.type === "capsule" || shape.type === "cylinder");
  const axis = AutoMovieEngineQuaternion.rotateVector(
    AutoMovieEngineQuaternion.multiply(frame.rotation, part.transform.rotation),
    { x: 0, y: 1, z: 0 },
  );
  return (
    AutoMovieArchetypeFrame.point(frame, part.transform.translation).y -
    (Math.abs(axis.y) * shape.height) / 2 -
    shape.radius * (shape.type === "capsule" ? 1 : Math.hypot(axis.x, axis.z))
  );
}
