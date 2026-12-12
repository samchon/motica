import * as archetypes from "@automovie/archetypes";
import type {
  IAutoMovieArchetypeError,
  IAutoMovieMotionEntityPlan,
  IAutoMovieTransform,
  IAutoMovieResult,
} from "@automovie/interface";

import { ARCHETYPE_FAMILY_EXPORTS, ARCHETYPE_VALIDATING_FACTORIES } from "./ArchetypeFamilyExports.generated";

/** Stable authored IDs whose package owners are namespaces with `.create`. */
const STABLE_PRODUCER_IDS: Readonly<Record<string, string>> = {
  AutoMovieArchetypeCargoPod: "createCargoPod",
  AutoMovieArchetypeScenicContainer: "createScenicContainer",
  AutoMovieArchetypeDesktopKeyboard: "createDesktopKeyboard",
  AutoMovieArchetypeLaptop: "createLaptop",
  AutoMovieArchetypeRadio: "createRadio",
  AutoMovieArchetypeBookcase: "createBookcase",
  AutoMovieArchetypeSeat: "createSeat",
  AutoMovieArchetypeRing: "createRing",
  AutoMovieArchetypeCar: "createCar",
  AutoMovieArchetypeTransitBus: "createTransitBus",
  AutoMovieArchetypeBicycle: "createBicycle",
  AutoMovieArchetypeMotorcycle: "createMotorcycle",
  AutoMovieArchetypeBoat: "createBoat",
  AutoMovieArchetypeCamera: "createCamera",
  AutoMovieArchetypeDinghy: "createDinghy",
  AutoMovieArchetypeKayak: "createKayak",
  AutoMovieArchetypePhone: "createPhone",
  AutoMovieArchetypeRemote: "createRemote",
  AutoMovieArchetypeTablet: "createTablet",

  AutoMovieArchetypeCarriage: "createCarriage",
  AutoMovieArchetypeChariot: "createChariot",
  AutoMovieArchetypeHorseCart: "createHorseCart",
  AutoMovieArchetypeLimber: "createLimber",
  AutoMovieArchetypeRickshaw: "createRickshaw",
  AutoMovieArchetypeShoppingTrolley: "createShoppingTrolley",
  AutoMovieArchetypeWagon: "createWagon",
  AutoMovieArchetypeWheelbarrow: "createWheelbarrow",

  AutoMovieArchetypeDiscus: "createDiscus",
  AutoMovieArchetypeHammerThrow: "createHammerThrow",
  AutoMovieArchetypeJavelin: "createJavelin",
  AutoMovieArchetypeOvalBall: "createOvalBall",
  AutoMovieArchetypePuck: "createPuck",
  AutoMovieArchetypeShot: "createShot",
  AutoMovieArchetypeShuttlecock: "createShuttlecock",
  AutoMovieArchetypeSphericalBall: "createSphericalBall",

  AutoMovieArchetypeBeerTap: "createBeerTap",
  AutoMovieArchetypeKerb: "createKerb",
  AutoMovieArchetypeValve: "createValve",
  AutoMovieArchetypeAtm: "createAtm",
  AutoMovieArchetypeBollard: "createBollard",
  AutoMovieArchetypeCrosstie: "createCrosstie",
  AutoMovieArchetypeCrowdBarrier: "createCrowdBarrier",
  AutoMovieArchetypeFireHydrant: "createFireHydrant",
  AutoMovieArchetypeJerseyBarrier: "createJerseyBarrier",
  AutoMovieArchetypeLampPost: "createLampPost",
  AutoMovieArchetypePayStation: "createPayStation",
  AutoMovieArchetypeRopeStanchions: "createRopeStanchions",
  AutoMovieArchetypeSandbag: "createSandbag",
  AutoMovieArchetypeSignPost: "createSignPost",
  AutoMovieArchetypeTrafficCone: "createTrafficCone",
  AutoMovieArchetypeVendingMachine: "createVendingMachine",

  AutoMovieArchetypeBunkBed: "createBunkBed",
  AutoMovieArchetypeCrib: "createCrib",
  AutoMovieArchetypeDrawerUnit: "createDrawerUnit",
  AutoMovieArchetypeGurney: "createGurney",
  AutoMovieArchetypeHingedCabinet: "createHingedCabinet",
  AutoMovieArchetypeHospitalBed: "createHospitalBed",
  AutoMovieArchetypeMattress: "createMattress",
  AutoMovieArchetypePlatformBed: "createPlatformBed",
  AutoMovieArchetypeGolfClub: "createGolfClub",
  AutoMovieArchetypeGolfTee: "createGolfTee",
  AutoMovieArchetypePoloMallet: "createPoloMallet",

  AutoMovieArchetypeMicrowave: "createMicrowave",
  AutoMovieArchetypeRange: "createRange",
  AutoMovieArchetypeRefrigerator: "createRefrigerator",
  AutoMovieArchetypeWashingMachine: "createWashingMachine",
  AutoMovieArchetypeBathtub: "createBathtub",
  AutoMovieArchetypeShower: "createShower",
  AutoMovieArchetypeToilet: "createToilet",
  AutoMovieArchetypeWashbasin: "createWashbasin",
  AutoMovieArchetypeBanknote: "createBanknote",
  AutoMovieArchetypeChessBoard: "createChessBoard",
  AutoMovieArchetypeChessPiece: "createChessPiece",
  AutoMovieArchetypeDie: "createDie",
  AutoMovieArchetypeGamingChip: "createGamingChip",
  AutoMovieArchetypePlayingCard: "createPlayingCard",
  AutoMovieArchetypeChopsticks: "createChopsticks",
  AutoMovieArchetypeCraftTool: "createCraftTool",
  AutoMovieArchetypeEasel: "createEasel",
  AutoMovieArchetypeFireExtinguisher: "createFireExtinguisher",
  AutoMovieArchetypeHoseLine: "createHoseLine",
  AutoMovieArchetypeFoodPortion: "createFoodPortion",
  AutoMovieArchetypeFoldingKnife: "createFoldingKnife",
  AutoMovieArchetypePalette: "createPalette",
  AutoMovieArchetypePotteryWheel: "createPotteryWheel",
  AutoMovieArchetypeScissors: "createScissors",
  AutoMovieArchetypeTorch: "createTorch",
  AutoMovieArchetypeStageJacket: "createStageJacket",
  AutoMovieArchetypeStageFootwear: "createStageFootwear",
  AutoMovieArchetypeBook: "createBook",
  AutoMovieArchetypeBroom: "createBroom",
  AutoMovieArchetypeCigarette: "createCigarette",
  AutoMovieArchetypeComb: "createComb",
  AutoMovieArchetypeForestAxe: "createForestAxe",
  AutoMovieArchetypeFork: "createFork",
  AutoMovieArchetypeHammer: "createHammer",
  AutoMovieArchetypeHandSaw: "createHandSaw",
  AutoMovieArchetypeCyclingHelmet: "createCyclingHelmet",
  AutoMovieArchetypeHat: "createHat",
  AutoMovieArchetypeLadle: "createLadle",
  AutoMovieArchetypeLipstick: "createLipstick",
  AutoMovieArchetypeMop: "createMop",
  AutoMovieArchetypePen: "createPen",
  AutoMovieArchetypeScrewdriver: "createScrewdriver",
  AutoMovieArchetypeShovel: "createShovel",
  AutoMovieArchetypeSpectacles: "createSpectacles",
  AutoMovieArchetypeSpoon: "createSpoon",
  AutoMovieArchetypeStageAtlatl: "createStageAtlatl",
  AutoMovieArchetypeStagePrimingWire: "createStagePrimingWire",
  AutoMovieArchetypeStageSling: "createStageSling",
  AutoMovieArchetypeStageSpongeRammer: "createStageSpongeRammer",
  AutoMovieArchetypeStageTrailHandspike: "createStageTrailHandspike",
  AutoMovieArchetypeStageWorm: "createStageWorm",
  AutoMovieArchetypeTissue: "createTissue",
  AutoMovieArchetypeToothbrush: "createToothbrush",
  AutoMovieArchetypeWatch: "createWatch",
  AutoMovieArchetypeAshtray: "createAshtray",
  AutoMovieArchetypeCane: "createCane",
  AutoMovieArchetypeCarryBasket: "createCarryBasket",
  AutoMovieArchetypeCookingPot: "createCookingPot",
  AutoMovieArchetypeFireTorch: "createFireTorch",
  AutoMovieArchetypeInfusionStand: "createInfusionStand",
  AutoMovieArchetypeLantern: "createLantern",
  AutoMovieArchetypeMoldedCrate: "createMoldedCrate",
  AutoMovieArchetypePendantLamp: "createPendantLamp",
  AutoMovieArchetypePlankCoffer: "createPlankCoffer",
  AutoMovieArchetypeScenicBasket: "createScenicBasket",
  AutoMovieArchetypeServingTray: "createServingTray",
  AutoMovieArchetypeStandingLamp: "createStandingLamp",
  AutoMovieArchetypeWalker: "createWalker",
  AutoMovieArchetypeStageFencingProp: "createStageFencingProp",
  AutoMovieArchetypeStageHammerProp: "createStageHammerProp",
  AutoMovieArchetypeStageLinkedProp: "createStageLinkedProp",
  AutoMovieArchetypeStageMaceProp: "createStageMaceProp",
  AutoMovieArchetypeStagePoleBladeProp: "createStagePoleBladeProp",
  AutoMovieArchetypeStagePracticeSwordProp: "createStagePracticeSwordProp",
  AutoMovieArchetypeStageShaftProp: "createStageShaftProp",
  AutoMovieArchetypeStageTwoHandedSwordProp: "createStageTwoHandedSwordProp",
  AutoMovieArchetypeShowcase: "createShowcase",
  AutoMovieArchetypeScenicShip: "createScenicShip",
  AutoMovieArchetypeCanoe: "createCanoe",
  AutoMovieArchetypePullingBoat: "createPullingBoat",
  AutoMovieArchetypeRowboat: "createRowboat",
  AutoMovieArchetypeCamel: "createCamel",
  AutoMovieArchetypeCat: "createCat",
  AutoMovieArchetypeDeer: "createDeer",
  AutoMovieArchetypeDog: "createDog",
  AutoMovieArchetypeHalter: "createHalter",
  AutoMovieArchetypeHobble: "createHobble",
  AutoMovieArchetypeLungeWhip: "createLungeWhip",
  AutoMovieArchetypeMule: "createMule",
  AutoMovieArchetypePony: "createPony",
  AutoMovieArchetypeWeaponLoop: "createWeaponLoop",
  AutoMovieArchetypeWeaponRack: "createWeaponRack",
  AutoMovieArchetypePracticeBaton: "createPracticeBaton",
  AutoMovieArchetypeCostumeCuirass: "createCostumeCuirass",
  AutoMovieArchetypeCostumeGauntlet: "createCostumeGauntlet",
  AutoMovieArchetypeCostumeGreave: "createCostumeGreave",
  AutoMovieArchetypeCostumeHelmet: "createCostumeHelmet",
  AutoMovieArchetypeCostumeMail: "createCostumeMail",
  AutoMovieArchetypeCostumeVambrace: "createCostumeVambrace",
  AutoMovieArchetypeStageBallProp: "createStageBallProp",
  AutoMovieArchetypeStageBayonet: "createStageBayonet",
  AutoMovieArchetypeStageBladeCarrier: "createStageBladeCarrier",
  AutoMovieArchetypeStageCartridgeProp: "createStageCartridgeProp",
  AutoMovieArchetypeStageCasing: "createStageCasing",
  AutoMovieArchetypeStageGrenadeProp: "createStageGrenadeProp",
  AutoMovieArchetypeStageHandBowProp: "createStageHandBowProp",
  AutoMovieArchetypeStageHolster: "createStageHolster",
  AutoMovieArchetypeStageMatchlock: "createStageMatchlock",
  AutoMovieArchetypeStagePercussionRifle: "createStagePercussionRifle",
  AutoMovieArchetypeStagePouch: "createStagePouch",
  AutoMovieArchetypeStageQuiver: "createStageQuiver",
  AutoMovieArchetypeStageRoundProp: "createStageRoundProp",
  AutoMovieArchetypeStageShaftToken: "createStageShaftToken",
  AutoMovieArchetypeStageStockBowProp: "createStageStockBowProp",
  AutoMovieArchetypeStageStoneProp: "createStageStoneProp",
  AutoMovieArchetypeDumbbell: "createDumbbell",
  AutoMovieArchetypeExerciseMat: "createExerciseMat",
  AutoMovieArchetypeClimbingRope: "createClimbingRope",
  AutoMovieArchetypeTightrope: "createTightrope",
  AutoMovieArchetypeBalancePole: "createBalancePole",
  AutoMovieArchetypeStilt: "createStilt",
  AutoMovieArchetypeRack: "createRack",
  AutoMovieArchetypeGlove: "createGlove",
  AutoMovieArchetypeIceSkate: "createIceSkate",
  AutoMovieArchetypeIcePatch: "createIcePatch",
  AutoMovieArchetypePoolWater: "createPoolWater",
  AutoMovieArchetypePuttingGreen: "createPuttingGreen",
  AutoMovieArchetypeSnowboard: "createSnowboard",
  AutoMovieArchetypeRunnerSled: "createRunnerSled",
  AutoMovieArchetypeSurfboard: "createSurfboard",
  AutoMovieArchetypeBasketballHoop: "createBasketballHoop",
  AutoMovieArchetypeFieldGoal: "createFieldGoal",
  AutoMovieArchetypeLacrosseCrosse: "createLacrosseCrosse",
  AutoMovieArchetypeLariat: "createLariat",
  AutoMovieArchetypeTennisNet: "createTennisNet",
  AutoMovieArchetypeBowlingPin: "createBowlingPin",
  AutoMovieArchetypeVolleyballNet: "createVolleyballNet",
  AutoMovieArchetypeBugle: "createBugle",
  AutoMovieArchetypeGuitar: "createGuitar",
  AutoMovieArchetypeSideDrum: "createSideDrum",
  AutoMovieArchetypeUprightPiano: "createUprightPiano",
  AutoMovieArchetypeViolin: "createViolin",
  AutoMovieArchetypeCue: "createCue",
  AutoMovieArchetypeBaseballBat: "createBaseballBat",
  AutoMovieArchetypeCueTable: "createCueTable",
  AutoMovieArchetypeRacket: "createRacket",
  AutoMovieArchetypeCricketBat: "createCricketBat",
  AutoMovieArchetypeFieldHockeyStick: "createFieldHockeyStick",
  AutoMovieArchetypeIceHockeyStick: "createIceHockeyStick",
  AutoMovieArchetypeBowl: "createBowl",
  AutoMovieArchetypeCandle: "createCandle",
  AutoMovieArchetypeVase: "createVase",
  AutoMovieArchetypeFireRing: "createFireRing",
  AutoMovieArchetypeBar: "createBar",
  AutoMovieArchetypeBellFrame: "createBellFrame",
  AutoMovieArchetypeBoard: "createBoard",
  AutoMovieArchetypeControl: "createControl",
  AutoMovieArchetypeEscalator: "createEscalator",
  AutoMovieArchetypeMovingWalkway: "createMovingWalkway",
  AutoMovieArchetypeClimbingHold: "createClimbingHold",
  AutoMovieArchetypeLoadingTower: "createLoadingTower",
  AutoMovieArchetypeObstacle: "createObstacle",
  AutoMovieArchetypeStreetFixture: "createStreetFixture",
  AutoMovieArchetypeDoor: "createDoor",
  AutoMovieArchetypeElevator: "createElevator",

  AutoMovieArchetypeStageFittedCarrier: "createStageFittedCarrier",

  AutoMovieArchetypeDevice: "createDevice",
  AutoMovieArchetypeKeyboard: "createKeyboard",
  AutoMovieArchetypeSmoking: "createSmoking",
  AutoMovieArchetypeStationery: "createStationery",
  AutoMovieArchetypeWearable: "createWearable",

  AutoMovieArchetypeDonkey: "createDonkey",
  AutoMovieArchetypeFoal: "createFoal",
  AutoMovieArchetypeGroomingBrush: "createGroomingBrush",
  AutoMovieArchetypeBin: "createBin",
  AutoMovieArchetypeCellFront: "createCellFront",
  AutoMovieArchetypeGate: "createGate",
  AutoMovieArchetypeHandhold: "createHandhold",
  AutoMovieArchetypeHatch: "createHatch",
  AutoMovieArchetypeLadder: "createLadder",
  AutoMovieArchetypeMirror: "createMirror",
  AutoMovieArchetypeRamp: "createRamp",
  AutoMovieArchetypeRoundabout: "createRoundabout",
  AutoMovieArchetypeSaloonDoor: "createSaloonDoor",
  AutoMovieArchetypeStairs: "createStairs",
  AutoMovieArchetypeSwitch: "createSwitch",
  AutoMovieArchetypeTap: "createTap",
  AutoMovieArchetypeWall: "createWall",
  AutoMovieArchetypeWindow: "createWindow",
  AutoMovieArchetypeBarrel: "createBarrel",
  AutoMovieArchetypeConsole: "createConsole",
  AutoMovieArchetypeHighChair: "createHighChair",
  AutoMovieArchetypeLectern: "createLectern",
  AutoMovieArchetypeLoad: "createLoad",
  AutoMovieArchetypeSafe: "createSafe",
  AutoMovieArchetypeBalanceBeam: "createBalanceBeam",
  AutoMovieArchetypeBarbell: "createBarbell",
  AutoMovieArchetypeBench: "createBench",
  AutoMovieArchetypeBoxingGlove: "createBoxingGlove",
  AutoMovieArchetypeExerciseBike: "createExerciseBike",
  AutoMovieArchetypeHeavyBag: "createHeavyBag",
  AutoMovieArchetypeKettlebell: "createKettlebell",
  AutoMovieArchetypeParallelBars: "createParallelBars",
  AutoMovieArchetypePlyoBox: "createPlyoBox",
  AutoMovieArchetypePullUpBar: "createPullUpBar",
  AutoMovieArchetypeRhythmicBall: "createRhythmicBall",
  AutoMovieArchetypeRowingMachine: "createRowingMachine",
  AutoMovieArchetypeSled: "createSled",
  AutoMovieArchetypeSpringboard: "createSpringboard",
  AutoMovieArchetypeStillRings: "createStillRings",
  AutoMovieArchetypeTrampoline: "createTrampoline",
  AutoMovieArchetypeUnevenBars: "createUnevenBars",
  AutoMovieArchetypeWoodenDummy: "createWoodenDummy",
  AutoMovieArchetypeMicrophone: "createMicrophone",
  AutoMovieArchetypeRock: "createRock",
  AutoMovieArchetypeTent: "createTent",
  AutoMovieArchetypeTree: "createTree",
  AutoMovieArchetypeAxillaryCrutch: "createAxillaryCrutch",
  AutoMovieArchetypeBox: "createBox",
  AutoMovieArchetypeChoppingBlock: "createChoppingBlock",
  AutoMovieArchetypeCleaning: "createCleaning",
  AutoMovieArchetypeCrutch: "createCrutch",
  AutoMovieArchetypeDiveMask: "createDiveMask",
  AutoMovieArchetypeFeedingBottle: "createFeedingBottle",
  AutoMovieArchetypeFingerRing: "createFingerRing",
  AutoMovieArchetypeFood: "createFood",
  AutoMovieArchetypeInfant: "createInfant",
  AutoMovieArchetypeLongCane: "createLongCane",
  AutoMovieArchetypeLure: "createLure",
  AutoMovieArchetypeMedal: "createMedal",
  AutoMovieArchetypeNecklace: "createNecklace",
  AutoMovieArchetypeRake: "createRake",
  AutoMovieArchetypeScenicParadeBanner: "createScenicParadeBanner",
  AutoMovieArchetypeScenicStandard: "createScenicStandard",
  AutoMovieArchetypeScubaSet: "createScubaSet",
  AutoMovieArchetypeSledgehammer: "createSledgehammer",
  AutoMovieArchetypeSnorkel: "createSnorkel",
  AutoMovieArchetypeSpinningRod: "createSpinningRod",
  AutoMovieArchetypeSwimFin: "createSwimFin",
  AutoMovieArchetypeTableware: "createTableware",
  AutoMovieArchetypeUmbrella: "createUmbrella",
  AutoMovieArchetypeHighJump: "createHighJump",
  AutoMovieArchetypeHurdle: "createHurdle",
  AutoMovieArchetypeJumpPit: "createJumpPit",
  AutoMovieArchetypeKendoArmour: "createKendoArmour",
  AutoMovieArchetypeLandingMat: "createLandingMat",
  AutoMovieArchetypePoolEdge: "createPoolEdge",
  AutoMovieArchetypeRaceRail: "createRaceRail",
  AutoMovieArchetypeRelayBaton: "createRelayBaton",
  AutoMovieArchetypeSkateboard: "createSkateboard",
  AutoMovieArchetypeSki: "createSki",
  AutoMovieArchetypeStartingBlock: "createStartingBlock",
  AutoMovieArchetypeStartingGate: "createStartingGate",
  AutoMovieArchetypeThrowingCircle: "createThrowingCircle",
  AutoMovieArchetypeTransitionRack: "createTransitionRack",
  AutoMovieArchetypeVaultingTable: "createVaultingTable",
  AutoMovieArchetypeWaterPoloBall: "createWaterPoloBall",
  AutoMovieArchetypeWaterPoloGoal: "createWaterPoloGoal",
  AutoMovieArchetypeCanoePaddle: "createCanoePaddle",
  AutoMovieArchetypeDeck: "createDeck",
  AutoMovieArchetypeDoubleScull: "createDoubleScull",
  AutoMovieArchetypeKayakPaddle: "createKayakPaddle",
  AutoMovieArchetypePram: "createPram",
  AutoMovieArchetypeRailCarriage: "createRailCarriage",
  AutoMovieArchetypeSpacecraft: "createSpacecraft",
  AutoMovieArchetypeMagazine: "createMagazine",
  AutoMovieArchetypePolearm: "createPolearm",
  AutoMovieArchetypeShield: "createShield",

  AutoMovieArchetypeProjectile: "createProjectile",
  AutoMovieArchetypeCart: "createCart",
  AutoMovieArchetypeJumpRope: "createJumpRope",
  AutoMovieArchetypeStick: "createStick",
  AutoMovieArchetypeGoal: "createGoal",
  AutoMovieArchetypeBall: "createBall",
  AutoMovieArchetypeTool: "createTool",
  AutoMovieArchetypeLongTool: "createLongTool",
  AutoMovieArchetypeStageWeaponProp: "createStageWeaponProp",
  AutoMovieArchetypeStageBladeProp: "createStageBladeProp",
  AutoMovieArchetypeLight: "createLight",
  AutoMovieArchetypeDrinkware: "createDrinkware",
  AutoMovieArchetypeCareItem: "createCareItem",
  AutoMovieArchetypeBag: "createBag",
  AutoMovieArchetypeMobilityAid: "createMobilityAid",
  AutoMovieArchetypeVessel: "createVessel",
  AutoMovieArchetypeTray: "createTray",
  AutoMovieArchetypeInstrument: "createInstrument",
  AutoMovieArchetypeTable: "createTable",
  AutoMovieArchetypeStorage: "createStorage",
  AutoMovieArchetypeBed: "createBed",
  AutoMovieArchetypeOx: "createOx",
  AutoMovieArchetypeAppliance: "createAppliance",
  AutoMovieArchetypeMachine: "createMachine",
  AutoMovieArchetypeSanitary: "createSanitary",
  AutoMovieArchetypeSwing: "createSwing",
  AutoMovieArchetypeSeesaw: "createSeesaw",
  AutoMovieArchetypeHorse: "createHorse",
  AutoMovieArchetypeVaultingPole: "createVaultingPole",
  AutoMovieArchetypeSword: "createSword",
  AutoMovieArchetypeSiegeEngine: "createSiegeEngine",
  AutoMovieArchetypeArmour: "createArmour",
  AutoMovieArchetypeLongGun: "createLongGun",
  AutoMovieArchetypeHolster: "createHolster",
  AutoMovieArchetypeHandcuffs: "createHandcuffs",
  AutoMovieArchetypeHandgun: "createHandgun",
  AutoMovieArchetypeClub: "createClub",
  AutoMovieArchetypeCannon: "createCannon",
  AutoMovieArchetypeWheelchair: "createWheelchair",
  AutoMovieArchetypeBow: "createBow",
  AutoMovieArchetypePell: "createPell",
  AutoMovieArchetypeDragged: "createDragged",
  AutoMovieArchetypeClipboard: "createClipboard",
  AutoMovieArchetypeFishingRod: "createFishingRod",
  AutoMovieArchetypeShavingRazor: "createShavingRazor",
  AutoMovieArchetypeSqueezeTube: "createSqueezeTube",

  AutoMovieArchetypeQuadruped: "createQuadruped",
  AutoMovieArchetypeJumpRopeHandle: "createJumpRopeHandle",
  AutoMovieArchetypePourVessel: "createPourVessel",
  AutoMovieArchetypeFootballFlag: "createFootballFlag",
  AutoMovieArchetypePadelCourt: "createPadelCourt",
  AutoMovieArchetypeSquashCourt: "createSquashCourt",
  AutoMovieArchetypeTableTennisTable: "createTableTennisTable",
  AutoMovieArchetypeBowlingLane: "createBowlingLane",
  AutoMovieArchetypeCricketWicket: "createCricketWicket",
  AutoMovieArchetypeLighter: "createLighter",
  AutoMovieArchetypeTableKnife: "createTableKnife",
  AutoMovieArchetypeZipperPouch: "createZipperPouch",
  AutoMovieArchetypePaper: "createPaper",
  AutoMovieArchetypeCloth: "createCloth",
  AutoMovieArchetypeCord: "createCord",
  AutoMovieArchetypeLaceUpShoe: "createLaceUpShoe",
  AutoMovieArchetypeAircraft: "createAircraft",
  AutoMovieArchetypeHelicopter: "createHelicopter",
  AutoMovieArchetypeBird: "createBird",
  AutoMovieArchetypeFish: "createFish",
  AutoMovieArchetypeInsect: "createInsect",
  AutoMovieArchetypeSnake: "createSnake",
  AutoMovieArchetypeFlower: "createFlower",
  AutoMovieArchetypeGrass: "createGrass",
  AutoMovieArchetypeShrub: "createShrub",
};

/**
 * Stable authored IDs of producers an owner publishes beside `.create`, by
 * owner and member, so saved scenes keep their pre-namespace IDs.
 */
const STABLE_MEMBER_IDS: Readonly<
  Record<string, Readonly<Record<string, string>>>
> = {
  AutoMovieArchetypeInstrument: {
    createCymbal: "createCymbal",
    createDrumstick: "createDrumstick",
    createViolinBow: "createViolinBow",
  },
  AutoMovieArchetypeRailCarriage: { createPlatform: "createRailPlatform" },
  AutoMovieArchetypeWheelService: {
    createHub: "createWheelHub",
    createWheel: "createServiceWheel",
    createFastener: "createWheelFastener",
    createWrench: "createLugWrench",
    createJack: "createServiceJack",
  },
};

/** The website's local resolver for the installed archetype package. */
export namespace ArchetypeRegistry {
  /** A model the website can display or place. */
  export type Model = archetypes.AutoMovieArchetype<
    string,
    string,
    archetypes.AutoMovieArchetypeMass.IProperties | null
  >;

  /** A factory and only the metadata website consumers use. */
  export interface IFactory {
    /** Stable authored producer ID, or its parent ID plus a variant. */
    id: string;
    /** Source expression used in generated scene code. */
    expression: string;
    /** The installed producer with its declared construction outcome. */
    call: InstalledFactory;
    /** Whether the public function exposes a validation result. */
    validates: boolean;
    /** The selector parameter and supported variant IDs. */
    variant: IVariant;
    /** Parameters stated by the package for a gallery reference. */
    reference?: Record<string, unknown> | (() => Record<string, unknown>);
    /** Concrete factories exposed by a dispatcher. */
    producers: Readonly<Record<string, IFactory>>;
    /** Selector translation for legacy dispatcher variants. */
    producerVariants?: Readonly<Record<string, string>>;
  }

  /** A producer's selector. */
  export interface IVariant {
    /** `kind`, `frame`, `format`, `model`, or empty for one form. */
    key: string;
    /** Supported values, in package order. */
    values: readonly string[];
  }

  /** Metadata a producer or its owning namespace publishes for dispatch. */
  interface IFactoryMetadata {
    KINDS?: readonly string[];
    FRAMES?: readonly string[];
    FORMATS?: readonly string[];
    MODELS?: readonly string[];
    REFERENCE?: IFactory["reference"];
    PRODUCERS?: Readonly<Record<string, unknown>>;
    PRODUCER_VARIANTS?: Readonly<Record<string, string>>;
  }

  /** One family of actual package factories. */
  export interface IFamily {
    /** Stable group ID. */
    id: string;
    /** Factories in package export order. */
    factories: readonly IFactory[];
  }

  /** A factory's original installed return contract. */
  type InstalledFactory = (
    params: Record<string, unknown>,
    seed?: number,
  ) => Model | IAutoMovieResult<Model, IAutoMovieArchetypeError, null>;

  /** A package export associated with a stable authored root ID. */
  interface IRoot extends Pick<IFactory, "id" | "expression"> {
    call: InstalledFactory;
  }

  /** Installed roots under one family ID. */
  interface IFamilyRoots {
    id: string;
    roots: IRoot[];
  }

  /** Registration order and direct lookup of the same installed producers. */
  interface IRegistration {
    families: IFamilyRoots[];
    byId: ReadonlyMap<string, IRoot>;
    ids: readonly string[];
  }

  let registration: IRegistration | undefined;

  /** Register the installed function bindings when a factory is first requested. */
  function registered(): IRegistration {
    if (registration !== undefined) return registration;
    const byId: Map<string, IRoot> = new Map();
    const ids: string[] = [];
    const families: IRegistration["families"] = Object.entries(
      ARCHETYPE_FAMILY_EXPORTS,
    ).map(([id, names]) => {
      const roots: IRoot[] = [];
      for (const name of names) {
        // Only the stable ID tables name producers, so renaming an SDK owner cannot change a saved ID.
        const owner: unknown = Reflect.get(archetypes, name);
        if (!isRecord(owner)) continue;
        const stableId: string | undefined = STABLE_PRODUCER_IDS[name];
        const members = Object.entries<string>(
          STABLE_MEMBER_IDS[name] ?? {},
        );
        if (stableId !== undefined) members.unshift(["create", stableId]);
        for (const [member, id] of members) {
          const factory: unknown = Reflect.get(owner, member);
          if (!isFactory(factory)) continue;
          const root: IRoot = {
            id,
            expression: `archetypes.${name}.${member}`,
            call: factory,
          };
          roots.push(root);
          ids.push(id);
          if (!byId.has(id)) byId.set(id, root);
        }
      }
      return { id, roots };
    });
    return (registration = { families, byId, ids });
  }

  /** Resolves the package's model-producing exports by their source family. */
  export function families(): readonly IFamily[] {
    return registered().families.map(
      ({ id, roots }): IFamily => ({
        id,
        factories: roots.map(({ id, expression, call }): IFactory =>
          record(id, expression, call),
        ),
      }),
    );
  }

  /** Resolves a saved producer ID against the installed package and aliases. */
  export function get(id: string): IFactory | undefined {
    const separator: number = id.indexOf(".");
    if (separator !== -1) {
      let found: IFactory | undefined = get(id.slice(0, separator));
      for (const part of id.slice(separator + 1).split(".")) {
        if (found === undefined || !Object.hasOwn(found.producers, part))
          return undefined;
        found = found.producers[part];
      }
      return found;
    }
    const root: IRoot | undefined = registered().byId.get(id);
    return root === undefined
      ? undefined
      : record(root.id, root.expression, root.call);
  }

  /** Every stable root and nested factory ID in the family table. */
  export function factoryIds(): string[] {
    function collect(factory: IFactory): string[] {
      return [factory.id, ...Object.values(factory.producers).flatMap(collect)];
    }
    return families().flatMap((family: IFamily) =>
      family.factories.flatMap(collect),
    );
  }

  /** Stable top-level producer IDs available through the installed package. */
  export function rootIds(): string[] {
    return [...registered().ids];
  }

  /** Builds through the same lookup used for readiness and gallery rendering. */
  export function build(
    id: string,
    params: Record<string, unknown>,
    seed?: number,
  ): Model {
    const found: IFactory | undefined = get(id);
    return requireValue(found === undefined ? missingProducer(id) : construct(found, params, seed));
  }

  /** Preserve an unpublished producer and its placed subject for authored readers. */
  export function missingProducer(
    producer: string,
    subject: string = producer,
  ): IAutoMovieResult.IFailure<null, IAutoMovieArchetypeError> {
    return { success: false, value: null, errors: [{
      domain: "archetype", kind: "parameter", severity: "error",
      archetype: producer, axis: "producer", path: "producer", value: producer,
      expected: "a published archetype producer",
      reason: `The installed @automovie/archetypes has no producer named ${producer}`,
      fix: "Choose a producer from the installed gallery.",
      feasible: null, location: { subject },
    }] };
  }

  /** Identify an archetype finding from a producer. */
  export function isArchetypeError(error: unknown): error is IAutoMovieArchetypeError {
    return typeof error === "object" && error !== null &&
      "domain" in error && error.domain === "archetype";
  }

  /** Name the producer, failed axis, and authored correction. */
  export function describeError(error: IAutoMovieArchetypeError): string {
    return `${error.archetype} ${error.axis}: ${error.reason}. ${error.fix}`;
  }

  /** Read the model from its installed producer, retaining any refusal details. */
  export function construct(
    producer: IFactory,
    params: Record<string, unknown>,
    seed?: number,
  ): IAutoMovieResult<Model, IAutoMovieArchetypeError, null> {
    const { key, values } = producer.variant;
    const variant: unknown = params[key];
    if (producer.validates && key !== "" && variant !== undefined) {
      if (typeof variant !== "string" || !values.includes(variant))
        return { success: false, value: null, errors: [{
          domain: "archetype",
          kind: "parameter",
          severity: "error",
          archetype: producer.id,
          axis: key,
          path: key,
          value: variant,
          feasible: { kind: "alternatives", values },
          expected: `a published ${key}`,
          reason: `the ${key} does not name one of this producer's forms`,
          fix: `choose a published ${key}`,
        }] };
    }
    try {
      const made: ReturnType<InstalledFactory> = producer.call(params, seed);
      return "success" in made ? made : { success: true, value: made };
    } catch (error) {
      if (!isArchetypeError(error)) throw error;
      return { success: false, value: null, errors: [error] };
    }
  }

  /** Read a successful authored archetype result, keeping its full findings on failure. */
  export function requireValue<Value, Fallback>(
    result: IAutoMovieResult<Value, IAutoMovieArchetypeError, Fallback>,
  ): Value {
    if (!result.success)
      throw new Error(result.errors.map(describeError).join("\n"));
    return result.value;
  }

  /**
   * Resolve a trajectory's displayed expression without loading the motion
   * runtime.
   *
   * @throws {Error} When the producer has no native vehicle trajectory.
   */
  export function trajectoryExpression(id: string): string {
    const expression = findTrajectoryExpression(id);
    if (expression === undefined) throw new Error(`"${id}" does not supply a vehicle trajectory.`);
    return expression;
  }

  /** The trajectory expression available to a scene excerpt, if present. */
  export function findTrajectoryExpression(id: string): string | undefined {
    return Object.hasOwn(TRAJECTORY_EXPRESSIONS, id) ? TRAJECTORY_EXPRESSIONS[id] : undefined;
  }

  /**
   * A ride on the film clock, read the same whether a vehicle law or an
   * archetype ride plans it.
   */
  export interface IRide {
    /** The ride at a film second. */
    at: (seconds: number) => ISample;

    /** The ride's named instants: the trajectory's and any its support adds. */
    instants: readonly IInstant[];

    /** The existing plan when something follows the ride's moving sites. */
    plan?: IAutoMovieMotionEntityPlan;
  }

  /** One film second of a ride. */
  export interface ISample {
    /** The vehicle's world frame. */
    placement: IAutoMovieTransform;

    /** Its articulations' travels, by articulation id. */
    state: Partial<Record<string, number>>;

    /**
     * The moved archetype a ride poses beyond its articulations, such as an
     * animal's stride drawn at its legged plan's pose; absent for a vehicle
     * law's ride, whose state alone moves the archetype at rest.
     */
    archetype?: archetypes.AutoMovieArchetype<string, string>;

    /** Evidence retained when posed articulation uses its admitted fallback. */
    articulation?: archetypes.AutoMovieArchetypeRide.ISample<string, string>["articulation"];
  }

  /** A ride's named instant. */
  export interface IInstant {
    /** What happens then. */
    label: string;

    /** Its film second. */
    seconds: number;
  }

  /** Displayed trajectory expressions for producers with native rides. */
  const TRAJECTORY_EXPRESSIONS: Readonly<Record<string, string>> = {
    createCar: "AutoMovieMotionVehicle.drive",
    createBicycle: "AutoMovieMotionVehicle.drive",
    createMotorcycle: "AutoMovieMotionVehicle.drive",
    createDoubleScull: "AutoMovieMotionVehicle.drive",
    createHorse: "AutoMovieMotionLegged.move",
    createPony: "AutoMovieMotionLegged.move",
    createDog: "AutoMovieMotionLegged.move",
    createOx: "AutoMovieMotionLegged.move",
    createCart: "AutoMovieArchetypeRide.along",
    createCarriage: "AutoMovieArchetypeRide.along",
  };

  /** Find the namespace metadata by the function used in dispatcher tables. */
  const NAMESPACE_OWNERS: ReadonlyMap<InstalledFactory, string> = new Map(
    Object.keys(STABLE_PRODUCER_IDS).flatMap(
      (name: string) => {
        const owner: unknown = Reflect.get(archetypes, name);
        if (!isRecord(owner)) return [];
        const create: unknown = Reflect.get(owner, "create");
        return isFactory(create) ? [[create, name] as const] : [];
      },
    ),
  );

  /** Installed factories that expose typed admission instead of a bare model. */
  const VALIDATING: ReadonlySet<unknown> = new Set(
    Object.entries(ARCHETYPE_VALIDATING_FACTORIES).flatMap(([owner, methods]) => {
      const namespace: object = Reflect.get(archetypes, owner);
      return methods.map((name: string): unknown => Reflect.get(namespace, name));
    }),
  );

  /** Reads exact producer metadata and child factory references. */
  function record(
    id: string,
    expression: string,
    factory: InstalledFactory,
  ): IFactory {
    const owner: string | undefined = NAMESPACE_OWNERS.get(factory);
    const table: string =
      owner === undefined ? expression : `archetypes.${owner}`;
    const metadata: IFactoryMetadata = factoryMetadata(
      owner === undefined ? factory : Reflect.get(archetypes, owner),
    );
    const variant: IVariant =
      metadata.KINDS !== undefined
        ? { key: "kind", values: metadata.KINDS }
        : metadata.FRAMES !== undefined
          ? { key: "frame", values: metadata.FRAMES }
          : metadata.FORMATS !== undefined
            ? { key: "format", values: metadata.FORMATS }
            : metadata.MODELS !== undefined
              ? { key: "model", values: metadata.MODELS }
              : { key: "", values: [] };
    const producers: Record<string, IFactory> = {};
    for (const [name, child] of Object.entries(metadata.PRODUCERS ?? {}))
      if (isFactory(child))
        producers[name] = record(
          `${id}.${name}`,
          `${table}.PRODUCERS[${JSON.stringify(name)}]`,
          child,
        );
    return {
      id,
      expression: owner === undefined ? expression : `${table}.create`,
      call: factory,
      validates: VALIDATING.has(factory),
      variant,
      ...(metadata.REFERENCE === undefined
        ? {}
        : { reference: metadata.REFERENCE }),
      producers,
      ...(metadata.PRODUCER_VARIANTS === undefined
        ? {}
        : { producerVariants: metadata.PRODUCER_VARIANTS }),
    };
  }

  /** A producer the registry can call. */
  function isFactory(value: unknown): value is InstalledFactory {
    return typeof value === "function";
  }

  /** Reads recognized metadata safely from a producer or producer namespace. */
  function factoryMetadata(value: unknown): IFactoryMetadata {
    if (
      (typeof value !== "function" && typeof value !== "object") ||
      value === null
    )
      return {};
    const owner: object = value;
    const kinds: unknown = Reflect.get(owner, "KINDS");
    const frames: unknown = Reflect.get(owner, "FRAMES");
    const formats: unknown = Reflect.get(owner, "FORMATS");
    const models: unknown = Reflect.get(owner, "MODELS");
    const reference: unknown = Reflect.get(owner, "REFERENCE");
    const producers: unknown = Reflect.get(owner, "PRODUCERS");
    const producerVariants: unknown = Reflect.get(owner, "PRODUCER_VARIANTS");
    return {
      ...(isStringArray(kinds) ? { KINDS: kinds } : {}),
      ...(isStringArray(frames) ? { FRAMES: frames } : {}),
      ...(isStringArray(formats) ? { FORMATS: formats } : {}),
      ...(isStringArray(models) ? { MODELS: models } : {}),
      ...(isReference(reference) ? { REFERENCE: reference } : {}),
      ...(isRecord(producers) ? { PRODUCERS: producers } : {}),
      ...(isStringRecord(producerVariants)
        ? { PRODUCER_VARIANTS: producerVariants }
        : {}),
    };
  }

  /** Whether a value is a non-array object with string-keyed properties. */
  function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }

  /** Whether a value contains only string values. */
  function isStringArray(value: unknown): value is readonly string[] {
    return (
      Array.isArray(value) &&
      value.every((item: unknown) => typeof item === "string")
    );
  }

  /** Whether a value maps string keys to string values. */
  function isStringRecord(
    value: unknown,
  ): value is Readonly<Record<string, string>> {
    return (
      isRecord(value) &&
      Object.values(value).every((item: unknown) => typeof item === "string")
    );
  }

  /** Whether a value can be used as a producer's gallery reference. */
  function isReference(
    value: unknown,
  ): value is NonNullable<IFactory["reference"]> {
    return typeof value === "function" || isRecord(value);
  }
}
