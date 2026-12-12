import type {
  IAutoMovieConstraintError,
  IAutoMovieResult,
  IAutoMovieMotionHumanCloseStrike,
  IAutoMovieMotionHumanFootStrike,
  IAutoMovieMotionHumanMutual,
  IAutoMovieMotionHumanStageProp,
  IAutoMovieMotionHumanPlaying,
  IAutoMovieMotionHumanTemplate,
} from "@automovie/interface";
import * as Motions from "@automovie/motions";
import {
  AutoMovieMotionHumanAerial,
  AutoMovieMotionHumanAquatic,
  AutoMovieMotionHumanEveryday,
  AutoMovieMotionHumanFencing,
  AutoMovieMotionHumanGroup,
  AutoMovieMotionHumanHandling,
  AutoMovieMotionHumanMartialArt,
  AutoMovieMotionHumanRest,
  AutoMovieMotionHumanSocial,
  AutoMovieMotionHumanSport,
  AutoMovieMotionHumanThrowing,
  AutoMovieMotionHumanTouch,
  AutoMovieMotionHumanWorkout,
} from "@automovie/motions";

import { MISSING_COMMANDS } from "./MISSING_COMMANDS";

/** Package-defined templates available to the website's serialized action IDs. */
export namespace MotionInventory {
  export interface ISource {
    expression: string;
    public: boolean;
    fixed?: object;
    playing?: string;
  }

  /**
   * One bound name.
   *
   * @template N The name.
   * @template V The inputs a scene writes for it: the template's own, with any
   *   fixed inputs optional.
   */
  export interface IBinding<N extends string = string, V extends object = object> {
    name: N;
    family: string;
    source: ISource;
    bind(params: V, anchor?: string): IAutoMovieResult<IAutoMovieMotionHumanPlaying, IAutoMovieConstraintError, null>;
  }

  /**
   * A template's inputs with the ones a variant fixes made optional, so a
   * scene still owes every other input the template requires.
   *
   * Of a union of inputs, only the members the fixed values match remain, so
   * a fixed kind owes that kind's inputs.
   *
   * @template P The template's inputs.
   * @template F The fixed inputs.
   */
  type FixedParams<P, F> = P extends object
    ? F extends Partial<P>
      ? Omit<P, keyof F> & Partial<Pick<P, Extract<keyof F, keyof P>>>
      : never
    : never;

  interface IRequiredParameter {
    field: string;
    accepts: (value: unknown) => boolean;
  }

  const requiredParameters: ReadonlyMap<string, readonly IRequiredParameter[]> =
    new Map<string, readonly IRequiredParameter[]>([
      [
        "closeStrike",
        [
          { field: "at", accepts: target },
          { field: "technique", accepts: oneOf<IAutoMovieMotionHumanCloseStrike.Technique>(
              "horizontalElbow",
              "risingElbow",
              "descendingElbow",
              "spinningElbow",
              "spinningBackfist",
              "headbutt",
            ) },
        ],
      ],
      [
        "footStrike",
        [
          { field: "at", accepts: target },
          { field: "technique", accepts: oneOf<IAutoMovieMotionHumanFootStrike.Technique>(
              "side",
              "back",
              "hook",
              "crescent",
              "axe",
              "stomp",
              "sweep",
            ) },
        ],
      ],
      ["crabWalk", [{ field: "to", accepts: vector }]],
      ["kiss", [{ field: "region", accepts: isString }, { field: "partner", accepts: isString }]],
      [
        "photograph",
        [
          { field: "prop", accepts: isString },
          { field: "target", accepts: (value): boolean => record(value) && isString(value.type) },
        ],
      ],
      [
        "blowNose",
        [
          { field: "head", accepts: (value): boolean => typeof value === "number" },
        ],
      ],
      ["pour", [{ field: "timing", accepts: pourTiming }]],
      [
        "stageProp",
        [
          { field: "beat", accepts: oneOf<IAutoMovieMotionHumanStageProp["beat"]>(
              "figureEight",
              "overheadCircle",
              "block",
              "yield",
              "boss",
              "rim",
              "offset",
              "linked",
            ) },
          { field: "prop", accepts: isString },
        ],
      ],
      [
        "assistedTransferBody",
        [
          { field: "from", accepts: seat },
          { field: "to", accepts: seat },
          { field: "clasp", accepts: vector },
          { field: "role", accepts: oneOf("helper", "helped") },
          { field: "partner", accepts: isString },
        ],
      ],
    ]);

  function action<P extends object, const N extends string = string>(
    family: string,
    name: N,
    template: IAutoMovieMotionHumanTemplate<P>,
    expression: string,
    fixed?: undefined,
    playing?: (params: P) => IAutoMovieMotionHumanPlaying<P>,
    playingExpression?: string,
  ): IBinding<N, P>;
  // `const F` keeps a fixed literal's values, such as `{ kind: "dig" }`: a
  // widened `{ kind: string }` fails `Partial<P>`, and inference then falls
  // back to the constraint, which leaves every input optional.
  function action<
    P extends object,
    const F extends Partial<P>,
    const N extends string = string,
  >(
    family: string,
    name: N,
    template: IAutoMovieMotionHumanTemplate<P>,
    expression: string,
    fixed: F,
  ): IBinding<N, FixedParams<P, F>>;
  function action<P extends object>(
    family: string,
    name: string,
    template: IAutoMovieMotionHumanTemplate<P>,
    expression: string,
    fixed?: Partial<P>,
    playing?: (params: P) => IAutoMovieMotionHumanPlaying<P>,
    playingExpression?: string,
  ): IBinding {
    const required: readonly IRequiredParameter[] | undefined =
      requiredParameters.get(name);
    return {
      name,
      family,
      source: {
        expression,
        public: expression.split(".")[0]! in Motions,
        ...(fixed === undefined ? {} : { fixed }),
        ...(playingExpression === undefined ? {} : { playing: playingExpression }),
      },
      bind(params: object, anchor?: string): IAutoMovieResult<IAutoMovieMotionHumanPlaying, IAutoMovieConstraintError, null> {
        const input: Record<string, unknown> = (
          fixed === undefined ? params : { ...params, ...fixed }
        ) as Record<string, unknown>;
        const errors: IAutoMovieConstraintError[] = [];
        for (const { field, accepts } of required ?? []) {
          if (accepts(input[field])) continue;
          const fix = `Provide the ${field} input declared by the ${name} law.`;
          errors.push({
            domain: "constraint",
            kind: "type",
            severity: "error",
            path: `params.${field}`,
            value: input[field],
            expected: fix,
            reason: `The ${name} action needs a valid ${field} parameter.`,
            fix,
          });
        }
        if (errors.length > 0) return { success: false, value: null, errors };
        const bound: P = input as P;
        const value = {
          ...(playing === undefined
            ? { template, params: bound }
            : playing(bound)),
          name,
          ...(anchor === undefined ? {} : { anchor }),
        } as unknown as IAutoMovieMotionHumanPlaying;
        return { success: true, value };
      },
    };
  }

  function oneOf<T extends string>(...values: T[]): (value: unknown) => boolean {
    const allowed: readonly string[] = values;
    return (value: unknown): boolean =>
      typeof value === "string" && allowed.includes(value);
  }

  function record(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }

  function isString(value: unknown): boolean {
    return typeof value === "string";
  }

  function vector(value: unknown): boolean {
    return (
      record(value) &&
      typeof value.x === "number" &&
      typeof value.y === "number" &&
      typeof value.z === "number"
    );
  }

  function target(value: unknown): boolean {
    if (!record(value)) return false;
    switch (value.kind) {
      case "person":
        return isString(value.subject) && isString(value.region);
      case "self":
        return isString(value.region);
      case "prop":
        return isString(value.subject) && isString(value.point);
      case "point":
        return (
          vector(value.at) &&
          (value.frame === "world" ||
            value.frame === "performer" ||
            value.frame === "stature")
        );
      case "none":
        return true;
      default:
        return false;
    }
  }

  function seat(value: unknown): boolean {
    return record(value) && isString(value.prop) && isString(value.point);
  }

  function pourTiming(value: unknown): boolean {
    return (
      record(value) &&
      typeof value.approach === "number" &&
      typeof value.tip === "number" &&
      typeof value.flow === "number" &&
      typeof value.right === "number" &&
      typeof value.retreat === "number"
    );
  }

  /** A public action template, whatever its parameters. */
  type Template = IAutoMovieMotionHumanTemplate<never>;

  /** The members of a public owner that are action templates. */
  type TemplateMember<O> = {
    [K in keyof O]: O[K] extends Template ? K : never;
  }[keyof O] &
    string;

  type Exports = typeof Motions;

  /** The public owners that declare at least one action template. */
  export type TemplateOwner = {
    [K in keyof Exports]: K extends `AutoMovieMotionHuman${string}`
      ? ITypeSlot<TemplateMember<Exports[K]>> extends ITypeSlot<never>
        ? never
        : K
      : never;
  }[keyof Exports];

  /**
   * The gallery name of every public action template, by owner and member.
   *
   * It satisfies a shape derived from the package's exports, so a name for a
   * template the package no longer exports fails the type check. A public
   * template it does not name yet fails `MotionInventory.test.ts` against
   * `IPublicNamesComplete`, in CI's test build, so a template exported but
   * not yet committed in a shared checkout breaks no other package's build. A
   * member name is the gallery name, except where several public owners
   * declare it; there each owner prefixes it.
   */
  export const PUBLIC_NAMES = {
    AutoMovieMotionHumanAerial: {
      canopyDescent: "canopyDescent",
      jump: "aerialJump",
      salto: "salto",
      land: "land",
      dive: "dive",
    },
    AutoMovieMotionHumanAffordance: {
      operate: "operate",
      openDoor: "openDoor",
    },
    AutoMovieMotionHumanApparatus: {
      hold: "apparatusHold",
      swing: "swing",
      trampolineBounce: "trampolineBounce",
      ropeSwing: "ropeSwing",
      ropeTraverse: "ropeTraverse",
      monkeyTraverse: "monkeyTraverse",
    },
    AutoMovieMotionHumanAquatic: {
      surfaceInPlace: "surfaceInPlace",
      swim: "swim",
      treadWater: "treadWater",
      floating: "floating",
    },
    AutoMovieMotionHumanBalanceWalk: {
      lineWalk: "lineWalk",
    },
    AutoMovieMotionHumanBar: {
      pullUp: "pullUp",
      hangingKneeRaise: "hangingKneeRaise",
      dip: "dip",
      supportedKneeRaise: "supportedKneeRaise",
    },
    AutoMovieMotionHumanCar: {
      getIn: "getIn",
    },
    AutoMovieMotionHumanCarrier: {
      supportTransfer: "carrierSupportTransfer",
      approachCart: "approachCart",
      pushCart: "pushCart",
      push: "push",
      holdHandles: "holdHandles",
    },
    AutoMovieMotionHumanCarrying: {
      turn: "turn",
      carryBox: "carryBox",
      carryTray: "carryTray",
      carry: "carry",
      carryHang: "carryHang",
    },
    AutoMovieMotionHumanCourt: {
      chestPass: "chestPass",
      dribble: "dribble",
      guard: "courtGuard",
      stageCatch: "stageCatch",
      highHandContest: "highHandContest",
    },
    AutoMovieMotionHumanDarts: {
      throwDart: "throwDart",
    },
    AutoMovieMotionHumanDressing: {
      fasten: "dressingFasten",
      separatingZip: "separatingZip",
    },
    AutoMovieMotionHumanDrill: {
      drill: "drillDrill",
    },
    AutoMovieMotionHumanEveryday: {
      leanOn: "leanOn",
      brace: "brace",
      kneel: "kneel",
      pointAt: "pointAt",
      gesture: "gesture",
      sit: "everydaySit",
      typeText: "typeText",
      swipeTouchscreen: "swipeTouchscreen",
      stand: "stand",
      headTilt: "headTilt",
      look: "look",
      shiftStandingWeight: "shiftStandingWeight",
      crouch: "crouch",
    },
    AutoMovieMotionHumanExchange: {
      handOver: "handOver",
      receive: "receive",
      handshake: "handshake",
    },
    AutoMovieMotionHumanExpression: {
      selfAction: "selfAction",
      laugh: "laugh",
      cry: "cry",
      vocalize: "vocalize",
      painClutch: "painClutch",
    },
    AutoMovieMotionHumanExpressive: {
      fingerspell: "fingerspell",
      mimeWall: "mimeWall",
      coinVanishReveal: "coinVanishReveal",
    },
    AutoMovieMotionHumanFace: {
      handToFace: "handToFace",
      rubEyes: "rubEyes",
      checkWatch: "checkWatch",
      checkPhone: "checkPhone",
      photograph: "photograph",
      selfie: "selfie",
      smoke: "smoke",
      lightCigarette: "lightCigarette",
      applyLipstick: "applyLipstick",
      applyCream: "applyCream",
      blowNose: "blowNose",
      fanSelf: "fanSelf",
    },
    AutoMovieMotionHumanFingerActs: {
      text: "text",
      turnPage: "turnPage",
      dealCard: "dealCard",
      countMoney: "countMoney",
      regrasp: "regrasp",
    },
    AutoMovieMotionHumanFencing: {
      guard: "fencingGuard",
      cut: "fencingCut",
      thrust: "thrust",
    },
    AutoMovieMotionHumanFirearm: {
      draw: "draw",
      holster: "holster",
      present: "present",
      fire: "fire",
      surrender: "surrender",
    },
    AutoMovieMotionHumanFloor: {
      crawlDown: "crawlDown",
      crawl: "crawl",
      bearCrawl: "bearCrawl",
      inchworm: "inchworm",
      lieDown: "lieDown",
      lieStill: "lieStill",
      sitOnFloor: "sitOnFloor",
      sitCrossLegged: "sitCrossLegged",
      sitSideways: "sitSideways",
      forwardRoll: "forwardRoll",
      backwardRoll: "backwardRoll",
      getUp: "getUp",
      roll: "roll",
      crabWalk: "crabWalk",
      lieOnSurface: "lieOnSurface",
      turnOver: "turnOver",
      logRoll: "logRoll",
    },
    AutoMovieMotionHumanGait: {
      tiptoe: "tiptoe",
      stroll: "stroll",
      hurry: "hurry",
      trudge: "trudge",
      swagger: "swagger",
      jog: "jog",
      sprint: "sprint",
      run: "run",
      approach: "approach",
      follow: "follow",
      escort: "escort",
      confront: "confront",
      walk: "walk",
    },
    AutoMovieMotionHumanGrappling: {
      grapple: "grapple",
      clinch: "clinch",
      headlock: "headlock",
      restrain: "restrain",
      grab: "grab",
      choke: "choke",
      hairPull: "hairPull",
    },
    AutoMovieMotionHumanGroup: {
      reactToCue: "reactToCue",
      assistedTransferBody: "assistedTransferBody",
      borne: "borne",
      bearing: "bearing",
    },
    AutoMovieMotionHumanGymnastics: {
      handstand: "handstand",
      tumble: "tumble",
      barSwing: "barSwing",
    },
    AutoMovieMotionHumanHandling: {
      pickUp: "pickUp",
      takeFromCarrier: "takeFromCarrier",
      putDown: "putDown",
      fasten: "handlingFasten",
      play: "play",
      harp: "harp",
      bring: "bring",
      putDownAperture: "putDownAperture",
      drawFromCarrier: "drawFromCarrier",
      pour: "pour",
    },
    AutoMovieMotionHumanHeldTool: {
      write: "write",
      workHeld: "workHeld",
    },
    AutoMovieMotionHumanHostage: {
      disarm: "disarm",
      yieldWeapon: "yieldWeapon",
      hold: "hostageHold",
      held: "held",
    },
    AutoMovieMotionHumanHousehold: {
      loadLaundry: "loadLaundry",
      washDish: "washDish",
      chopOnBoard: "chopOnBoard",
      takeMedicine: "takeMedicine",
      useInhaler: "useInhaler",
      dropObject: "dropObject",
    },
    AutoMovieMotionHumanJuggling: {
      juggle: "juggle",
    },
    AutoMovieMotionHumanJumping: {
      jump: "jumpingJump",
    },
    AutoMovieMotionHumanLadderTreeClimb: {
      dropFromBranch: "dropFromBranch",
      climbLadderAccess: "climbLadderAccess",
      climbLadder: "climbLadder",
      climbTree: "climbTree",
    },
    AutoMovieMotionHumanLedge: {
      hang: "hang",
      shimmy: "shimmy",
      mantle: "mantle",
      climbUp: "climbUp",
      dropDown: "dropDown",
    },
    AutoMovieMotionHumanLocomotion: {
      travel: "travel",
      navigate: "navigate",
      aidWalk: "aidWalk",
      turnInPlace: "turnInPlace",
      sideShuffle: "sideShuffle",
      crouchWalk: "crouchWalk",
      routeWithStop: "routeWithStop",
    },
    AutoMovieMotionHumanMartialArt: {
      martialArt: "martialArt",
    },
    AutoMovieMotionHumanMat: {
      burpee: "burpee",
      benchPress: "benchPress",
      pushUp: "pushUp",
      sidePlank: "sidePlank",
      plank: "plank",
      mountainClimber: "mountainClimber",
      crunch: "crunch",
      sitUp: "sitUp",
      bicycleCrunch: "bicycleCrunch",
      lyingLegRaise: "lyingLegRaise",
      gluteBridge: "gluteBridge",
      hipThrust: "hipThrust",
      russianTwist: "russianTwist",
      birdDog: "birdDog",
      sunSalutation: "sunSalutation",
    },
    AutoMovieMotionHumanMelee: {
      clubSwing: "clubSwing",
      clubStrike: "clubStrike",
      knifeSlash: "knifeSlash",
      knifeBackslash: "knifeBackslash",
      knifeStab: "knifeStab",
      stabOverhand: "stabOverhand",
    },
    AutoMovieMotionHumanMovingSupport: {
      supportTransfer: "movingSupportSupportTransfer",
      ride: "ride",
    },
    AutoMovieMotionHumanMusic: {
      conduct: "conduct",
      bowViolin: "bowViolin",
    },
    AutoMovieMotionHumanPercussion: {
      cymbalStrike: "cymbalStrike",
      sideDrumStrike: "sideDrumStrike",
    },
    AutoMovieMotionHumanPlay: {
      rockPaperScissors: "rockPaperScissors",
    },
    AutoMovieMotionHumanPropActs: {
      release: "release",
      pushPull: "pushPull",
    },
    AutoMovieMotionHumanReaction: {
      balanceRecovery: "balanceRecovery",
      knockdown: "knockdown",
      flinch: "flinch",
      perturb: "perturb",
      slipOnIce: "slipOnIce",
      give: "give",
      slapped: "slapped",
      grabbed: "grabbed",
      pushed: "pushed",
      leanBack: "leanBack",
      struggle: "struggle",
      startle: "startle",
      wince: "wince",
      duck: "duck",
      diveForCover: "diveForCover",
      dodge: "dodge",
      stagger: "stagger",
      shoved: "shoved",
    },
    AutoMovieMotionHumanRest: {
      rest: "rest",
    },
    AutoMovieMotionHumanRitual: {
      signOfCross: "signOfCross",
      genuflect: "genuflect",
    },
    AutoMovieMotionHumanSeatedTransitions: {
      sit: "seatedTransitionsSit",
      sitCarried: "sitCarried",
      rise: "rise",
      shift: "shift",
      crossAnkleOverKnee: "crossAnkleOverKnee",
      seatedHeelBounce: "seatedHeelBounce",
    },
    AutoMovieMotionHumanSocial: {
      armWrestleRole: "armWrestle",
      whisper: "whisper",
      cheekKiss: "cheekKiss",
      foreheadKiss: "foreheadKiss",
      shoulderPat: "shoulderPat",
      comfort: "comfort",
      fistBump: "fistBump",
      lowFive: "lowFive",
      pinkyPromise: "pinkyPromise",
      firmPress: "firmPress",
      flickOff: "flickOff",
      supportedWalk: "supportedWalk",
      supportingWalk: "supportingWalk",
    },
    AutoMovieMotionHumanSport: {
      athletics: "athletics",
      ballSport: "ballSport",
      kickBall: "kickBall",
      forehand: "forehand",
      racket: "racket",
      relayPass: "relayPass",
      baseball: "baseball",
      header: "header",
      parkourVault: "parkourVault",
      chestTrap: "chestTrap",
      thighTrap: "thighTrap",
      goalkeeperDive: "goalkeeperDive",
      slidingTackle: "slidingTackle",
      fosburyFlop: "fosburyFlop",
      hammerTurn: "hammerTurn",
      implementHit: "implementHit",
    },
    AutoMovieMotionHumanStageFight: {
      slap: "slap",
      backhand: "backhand",
      poke: "poke",
      shove: "shove",
      stageSlap: "stageSlap",
      stagePalmStrike: "stagePalmStrike",
      stageHeadbutt: "stageHeadbutt",
      stageProp: "stageProp",
      propCue: "propCue",
    },
    AutoMovieMotionHumanStandingTransitions: {
      takeAKnee: "takeAKnee",
      kneelBriefly: "kneelBriefly",
      kneelSit: "kneelSit",
      squatSit: "squatSit",
      braceForImpact: "braceForImpact",
      stepOver: "stepOver",
    },
    AutoMovieMotionHumanStretching: {
      stretch: "stretch",
      seatedFold: "seatedFold",
      hurdlerStretch: "hurdlerStretch",
      pnfHamstring: "pnfHamstring",
    },
    AutoMovieMotionHumanTextile: {
      foldTowel: "foldTowel",
      waveFlag: "waveFlag",
      shakeSheet: "shakeSheet",
      pullRope: "pullRope",
      tieShoelace: "tieShoelace",
    },
    AutoMovieMotionHumanStrike: {
      stageBladeFootwork: "stageBladeFootwork",
      enGarde: "enGarde",
      cut: "strikeCut",
      lunge: "lunge",
      parry: "parry",
      bind: "bind",
      riposte: "riposte",
      taken: "taken",
      step: "step",
      guard: "strikeGuard",
      knee: "knee",
      punch: "punch",
      closeStrike: "closeStrike",
      footStrike: "footStrike",
      kick: "kick",
      defend: "defend",
      jab: "jab",
      cross: "cross",
      leadHook: "leadHook",
      rearHook: "rearHook",
      leadUppercut: "leadUppercut",
      rearUppercut: "rearUppercut",
      chainPunch: "chainPunch",
      rearChainPunch: "rearChainPunch",
      backfist: "backfist",
      hammerfist: "hammerfist",
      palmHeel: "palmHeel",
      horizontalElbow: "horizontalElbow",
      risingElbow: "risingElbow",
      descendingElbow: "descendingElbow",
      spinningElbow: "spinningElbow",
      spinningBackfist: "spinningBackfist",
      headbutt: "headbutt",
      sideKick: "sideKick",
      backKick: "backKick",
      hookKick: "hookKick",
      crescentKick: "crescentKick",
      meiaLuaDeFrente: "meiaLuaDeFrente",
      armada: "armada",
      axeKick: "axeKick",
      stomp: "stomp",
      legSweep: "legSweep",
      spinningHookKick: "spinningHookKick",
      jumpingSideKick: "jumpingSideKick",
      roundKick: "roundKick",
      switchKick: "switchKick",
      pushKick: "pushKick",
      teep: "teep",
      leadKnee: "leadKnee",
      rearKnee: "rearKnee",
    },
    AutoMovieMotionHumanSurfaceTasks: {
      wipe: "wipe",
    },
    AutoMovieMotionHumanSwimming: {
      immersed: "immersed",
      butterfly: "butterfly",
    },
    AutoMovieMotionHumanTasks: {
      holdInfant: "holdInfant",
      paintStroke: "paintStroke",
      hoeBed: "hoeBed",
      setBrick: "setBrick",
      carryWorkLoad: "carryWorkLoad",
      workUnderCar: "workUnderCar",
      wrapBandage: "wrapBandage",
      sewStitch: "sewStitch",
      knitStitch: "knitStitch",
      cprReach: "cprReach",
      cprChestResponse: "cprChestResponse",
    },
    AutoMovieMotionHumanTerrain: {
      mediumWalk: "mediumWalk",
      support: "support",
      scramble: "scramble",
      slideOff: "slideOff",
      traverse: "traverse",
      climbStairs: "climbStairs",
    },
    AutoMovieMotionHumanThrowing: {
      pass: "pass",
      throwObject: "throwObject",
      throwBall: "throwBall",
      strideThrow: "strideThrow",
      catchObject: "catchObject",
    },
    AutoMovieMotionHumanToolUse: {
      useTool: "useTool",
    },
    AutoMovieMotionHumanTouch: {
      touch: "touch",
      kiss: "kiss",
      highFive: "highFive",
      handOnHeart: "handOnHeart",
      blownKiss: "blownKiss",
      blownKissSend: "blownKissSend",
    },
    AutoMovieMotionHumanUtensilTasks: {
      snip: "snip",
      pinchChopsticks: "pinchChopsticks",
      scoop: "scoop",
      cutWithKnifeAndFork: "cutWithKnifeAndFork",
      sweep: "sweep",
      mop: "mop",
      vacuum: "vacuum",
      openJar: "openJar",
      openBottle: "openBottle",
      wrenchTurn: "wrenchTurn",
      drill: "utensilTasksDrill",
      turnFastener: "turnFastener",
      crankJack: "crankJack",
      reseatWheel: "reseatWheel",
    },
    AutoMovieMotionHumanAnimalLeading: {
      leadAnimal: "leadAnimal",
    },
    AutoMovieMotionHumanVehicleCabin: {
      drive: "drive",
      pilot: "pilot",
    },
    AutoMovieMotionHumanVehicleRiding: {
      rollerSkate: "rollerSkate",
      unicycle: "unicycle",
      windsurf: "windsurf",
      kitesurf: "kitesurf",
      waterSki: "waterSki",
      rideElephant: "rideElephant",
      rideMechanicalBull: "rideMechanicalBull",
      rideMotorcycle: "rideMotorcycle",
      rideScooter: "rideScooter",
      rideSeated: "rideSeated",
      bikeTransfer: "bikeTransfer",
    },
    AutoMovieMotionHumanWardrobe: {
      dressHat: "dressHat",
      dressGlasses: "dressGlasses",
      dressHelmet: "dressHelmet",
      placeOverHead: "placeOverHead",
      thread: "thread",
      jacketOn: "jacketOn",
      dress: "dress",
      wardrobe: "wardrobe",
      tipHat: "tipHat",
      slipRing: "slipRing",
      presentHand: "presentHand",
      dressPartner: "dressPartner",
      coatPartner: "coatPartner",
      bindPartner: "bindPartner",
    },
    AutoMovieMotionHumanWorkout: {
      dance: "dance",
      aSkip: "aSkip",
      jumpRope: "jumpRope",
      cycling: "cycling",
      rowing: "rowing",
      mountainPose: "mountainPose",
      workout: "workout",
      floorHold: "floorHold",
      deadHang: "deadHang",
      hangRings: "hangRings",
      exercise: "exercise",
    },
  } as const satisfies {
    readonly [O in TemplateOwner]?: {
      readonly [K in TemplateMember<Exports[O]>]?: string;
    };
  };

  /** `PUBLIC_NAMES` naming every public template the package exports. */
  export type IPublicNamesComplete = {
    readonly [O in TemplateOwner]: {
      readonly [K in TemplateMember<Exports[O]>]: string;
    };
  };

  /** The inputs a template takes. */
  type TemplateParams<T> =
    T extends IAutoMovieMotionHumanTemplate<infer P> ? P : never;

  type Names = typeof PUBLIC_NAMES;

  /** The template an owner exports under a member name. */
  type Exported<O, K> = O extends keyof Exports
    ? K extends keyof Exports[O]
      ? Exports[O][K]
      : never
    : never;

  interface ITypeSlot<Value> {
    value: Value;
  }

  interface IActionInputs<Name, Params> {
    name: Name;
    params: Params;
  }

  /** Each bound public template's gallery name with its inputs. */
  type PublicEntry = {
    [O in keyof Names]: {
      [K in keyof Names[O]]: IActionInputs<Names[O][K], TemplateParams<Exported<O, K>>>;
    }[keyof Names[O]];
  }[keyof Names];


  const publicActions: IBinding[] = Object.entries<Record<string, string>>(PUBLIC_NAMES).flatMap(
    ([owner, members]): IBinding[] =>
      Object.entries(members).map(
        ([member, name]): IBinding => {
          const template: Template = (
            Motions as unknown as Record<string, Record<string, Template>>
          )[owner]![member]!;
          const family: string = owner.slice("AutoMovieMotionHuman".length);
          return action(
            family[0]!.toLowerCase() + family.slice(1),
            name,
            template,
            `${owner}.${member}`,
          );
        },
      ),
  );

  // Bind authored variants and playing forms after their public templates.
  const hand = [
    action("stance", "thinking", AutoMovieMotionHumanRest.rest, "AutoMovieMotionHumanRest.rest", { left: "elbowSupport", right: "chinRest" }),
    action("actions", "putDown", AutoMovieMotionHumanHandling.putDown, "AutoMovieMotionHumanHandling.putDown", undefined, AutoMovieMotionHumanHandling.putDownPlaying, "AutoMovieMotionHumanHandling.putDownPlaying"),
    action("martialArt", "karatePunches", AutoMovieMotionHumanMartialArt.martialArt, "AutoMovieMotionHumanMartialArt.martialArt", { kind: "chokuZuki" }),
    action("martialArt", "frontStance", AutoMovieMotionHumanMartialArt.martialArt, "AutoMovieMotionHumanMartialArt.martialArt", { kind: "frontStance" }),
    action("upperGesture", "gestureWave", AutoMovieMotionHumanEveryday.gesture, "AutoMovieMotionHumanEveryday.gesture", { kind: "wave" }),
    action("upperGesture", "gestureBeckon", AutoMovieMotionHumanEveryday.gesture, "AutoMovieMotionHumanEveryday.gesture", { kind: "beckon" }),
    action("upperGesture", "gestureBow", AutoMovieMotionHumanEveryday.gesture, "AutoMovieMotionHumanEveryday.gesture", { kind: "bow" }),
    action("upperGesture", "gestureCheer", AutoMovieMotionHumanEveryday.gesture, "AutoMovieMotionHumanEveryday.gesture", { kind: "cheer" }),
    action("upperGesture", "gestureClap", AutoMovieMotionHumanEveryday.gesture, "AutoMovieMotionHumanEveryday.gesture", { kind: "clap" }),
    action("upperGesture", "gestureNod", AutoMovieMotionHumanEveryday.gesture, "AutoMovieMotionHumanEveryday.gesture", { kind: "nod" }),
    action("upperGesture", "gesturePalmsUp", AutoMovieMotionHumanEveryday.gesture, "AutoMovieMotionHumanEveryday.gesture", { kind: "palmsUp" }),
    action("upperGesture", "gestureChinLift", AutoMovieMotionHumanEveryday.gesture, "AutoMovieMotionHumanEveryday.gesture", { kind: "chinLift" }),
    action("upperGesture", "gestureRubHands", AutoMovieMotionHumanEveryday.gesture, "AutoMovieMotionHumanEveryday.gesture", { kind: "rubHands" }),
    action("upperGesture", "gestureStopPalm", AutoMovieMotionHumanEveryday.gesture, "AutoMovieMotionHumanEveryday.gesture", { kind: "stopPalm" }),
    action("swim", "frontCrawl", AutoMovieMotionHumanAquatic.swim, "AutoMovieMotionHumanAquatic.swim", { kind: "frontCrawl" }),
    action("swim", "backstroke", AutoMovieMotionHumanAquatic.swim, "AutoMovieMotionHumanAquatic.swim", { kind: "backstroke" }),
    action("swim", "breaststroke", AutoMovieMotionHumanAquatic.swim, "AutoMovieMotionHumanAquatic.swim", { kind: "breaststroke" }),
    action("swim", "dogPaddle", AutoMovieMotionHumanAquatic.swim, "AutoMovieMotionHumanAquatic.swim", { kind: "dogPaddle" }),
    action("swim", "falter", AutoMovieMotionHumanAquatic.swim, "AutoMovieMotionHumanAquatic.swim", { kind: "falter" }),
    action("athletics", "sprintStart", AutoMovieMotionHumanSport.athletics, "AutoMovieMotionHumanSport.athletics"),
    action("sport", "throwIn", AutoMovieMotionHumanSport.ballSport, "AutoMovieMotionHumanSport.ballSport", { kind: "throwIn" }),
    action("sport", "setShot", AutoMovieMotionHumanSport.ballSport, "AutoMovieMotionHumanSport.ballSport", { kind: "setShot" }),
    action("sport", "splitStep", AutoMovieMotionHumanSport.racket, "AutoMovieMotionHumanSport.racket", { kind: "splitStep" }),
    action("sport", "golfDrive", AutoMovieMotionHumanSport.implementHit, "AutoMovieMotionHumanSport.implementHit", { kind: "golfDrive" }),
    action("sport", "golfPutt", AutoMovieMotionHumanSport.implementHit, "AutoMovieMotionHumanSport.implementHit", { kind: "golfPutt" }),
    action("sport", "baseballHit", AutoMovieMotionHumanSport.implementHit, "AutoMovieMotionHumanSport.implementHit", { kind: "baseballHit" }),
    action("sport", "goalkeeperDiveLeft", AutoMovieMotionHumanSport.goalkeeperDive, "AutoMovieMotionHumanSport.goalkeeperDive", { side: "left" }),
    action("sport", "goalkeeperDiveRight", AutoMovieMotionHumanSport.goalkeeperDive, "AutoMovieMotionHumanSport.goalkeeperDive", { side: "right" }),
    action("throwing", "twoHandCatch", AutoMovieMotionHumanThrowing.catchObject, "AutoMovieMotionHumanThrowing.catchObject"),
    action("sport", "volleyDig", AutoMovieMotionHumanSport.ballSport, "AutoMovieMotionHumanSport.ballSport", { kind: "dig" }),
    action("sport", "volleySet", AutoMovieMotionHumanSport.ballSport, "AutoMovieMotionHumanSport.ballSport", { kind: "set" }),
    action("sport", "relayIncoming", AutoMovieMotionHumanSport.relayPass, "AutoMovieMotionHumanSport.relayPass", { role: "incoming" }),
    action("sport", "relayOutgoing", AutoMovieMotionHumanSport.relayPass, "AutoMovieMotionHumanSport.relayPass", { role: "outgoing" }),
    action("sport", "catcherCrouch", AutoMovieMotionHumanSport.baseball, "AutoMovieMotionHumanSport.baseball", { kind: "catcherCrouch" }),
    action("sport", "fieldGrounder", AutoMovieMotionHumanSport.baseball, "AutoMovieMotionHumanSport.baseball", { kind: "groundBall" }),
    action("fencing", "wind", AutoMovieMotionHumanFencing.thrust, "AutoMovieMotionHumanFencing.thrust"),
    action("aerial", "frontSalto", AutoMovieMotionHumanAerial.salto, "AutoMovieMotionHumanAerial.salto", { somersaults: 1 }),
    action("aerial", "backSalto", AutoMovieMotionHumanAerial.salto, "AutoMovieMotionHumanAerial.salto", { somersaults: -1 }),
    action("sport", "kickRight", AutoMovieMotionHumanSport.kickBall, "AutoMovieMotionHumanSport.kickBall", { foot: "right" }),
    action("sport", "kickLeft", AutoMovieMotionHumanSport.kickBall, "AutoMovieMotionHumanSport.kickBall", { foot: "left" }),
    action("dance", "sway", AutoMovieMotionHumanWorkout.dance, "AutoMovieMotionHumanWorkout.dance", { kind: "sway" }),
    action("emblem", "airQuotes", AutoMovieMotionHumanEveryday.gesture, "AutoMovieMotionHumanEveryday.gesture", { kind: "cheer", shape: "quotes" }),
    action("emblem", "comeHere", AutoMovieMotionHumanEveryday.gesture, "AutoMovieMotionHumanEveryday.gesture", { kind: "beckon" }),
    action("emblem", "countFive", AutoMovieMotionHumanEveryday.gesture, "AutoMovieMotionHumanEveryday.gesture", { kind: "stopPalm", shape: "count5" }),
    action("emblem", "countFour", AutoMovieMotionHumanEveryday.gesture, "AutoMovieMotionHumanEveryday.gesture", { kind: "stopPalm", shape: "count4" }),
    action("emblem", "countOne", AutoMovieMotionHumanEveryday.gesture, "AutoMovieMotionHumanEveryday.gesture", { kind: "stopPalm", shape: "count1" }),
    action("emblem", "countThree", AutoMovieMotionHumanEveryday.gesture, "AutoMovieMotionHumanEveryday.gesture", { kind: "stopPalm", shape: "count3" }),
    action("emblem", "countTwo", AutoMovieMotionHumanEveryday.gesture, "AutoMovieMotionHumanEveryday.gesture", { kind: "stopPalm", shape: "count2" }),
    action("emblem", "crossedFingers", AutoMovieMotionHumanEveryday.gesture, "AutoMovieMotionHumanEveryday.gesture", { kind: "stopPalm", shape: "crossed" }),
    action("emblem", "dontKnow", AutoMovieMotionHumanEveryday.gesture, "AutoMovieMotionHumanEveryday.gesture", { kind: "shrug" }),
    action("emblem", "fingerSnap", AutoMovieMotionHumanEveryday.gesture, "AutoMovieMotionHumanEveryday.gesture", { kind: "stopPalm", shape: "snap" }),
    action("emblem", "halt", AutoMovieMotionHumanEveryday.gesture, "AutoMovieMotionHumanEveryday.gesture", { kind: "stopPalm" }),
    action("emblem", "handsUp", AutoMovieMotionHumanEveryday.gesture, "AutoMovieMotionHumanEveryday.gesture", { kind: "cheer" }),
    action("emblem", "okSign", AutoMovieMotionHumanEveryday.gesture, "AutoMovieMotionHumanEveryday.gesture", { kind: "stopPalm", shape: "ok" }),
    action("emblem", "palmsTogether", AutoMovieMotionHumanEveryday.gesture, "AutoMovieMotionHumanEveryday.gesture", { kind: "palmsTogether" }),
    action("emblem", "shakeFist", AutoMovieMotionHumanEveryday.gesture, "AutoMovieMotionHumanEveryday.gesture", { kind: "wave", shape: "thumbUp" }),
    action("emblem", "thumbsDown", AutoMovieMotionHumanEveryday.gesture, "AutoMovieMotionHumanEveryday.gesture", { kind: "thumbsDown", shape: "thumbUp", aim: { digit: "thumb", toward: "down" } }),
    action("emblem", "thumbsUp", AutoMovieMotionHumanEveryday.gesture, "AutoMovieMotionHumanEveryday.gesture", { kind: "stopPalm", shape: "thumbUp", turn: 90, aim: { digit: "thumb", toward: "up" } }),
    action("emblem", "victorySign", AutoMovieMotionHumanEveryday.gesture, "AutoMovieMotionHumanEveryday.gesture", { kind: "stopPalm", shape: "victory" }),
    // The touch emblems stay in the emblem family beside the gesture emblems.
    action("emblem", "handOnHeart", AutoMovieMotionHumanTouch.handOnHeart, "AutoMovieMotionHumanTouch.handOnHeart"),
    action("emblem", "blownKiss", AutoMovieMotionHumanTouch.blownKiss, "AutoMovieMotionHumanTouch.blownKiss"),
    action("emblem", "blownKissSend", AutoMovieMotionHumanTouch.blownKissSend, "AutoMovieMotionHumanTouch.blownKissSend"),
  ] as const;

  /** Each authored variant's name with its inputs. */
  type HandEntry<B = (typeof hand)[number]> =
    B extends IBinding<infer N, infer V> ? IActionInputs<N, V> : never;

  /** Every bound name with the inputs a scene writes for it. */
  export type IActionEntry = PublicEntry | HandEntry;

  const actions: readonly IBinding[] = [...publicActions, ...hand];
  export const templates: ReadonlyMap<string, IBinding> = new Map(
    actions.map((binding) => [binding.name, binding]),
  );

  export const mutuals = {
    hug: AutoMovieMotionHumanSocial.hug,
    shoulderClasp: AutoMovieMotionHumanSocial.shoulderClasp,
    fistBump: AutoMovieMotionHumanSocial.bump,
    toast: AutoMovieMotionHumanSocial.toast,
    toastOfFour: AutoMovieMotionHumanSocial.toastOfFour,
    rockPaperScissors: AutoMovieMotionHumanSocial.rockPaperScissors,
    armWrestle: AutoMovieMotionHumanSocial.armWrestle,
    thumbWrestle: AutoMovieMotionHumanSocial.thumbWrestle,
    grappling: AutoMovieMotionHumanSocial.grappling,
    carry: AutoMovieMotionHumanSocial.carry,
    helpUp: AutoMovieMotionHumanSocial.helpUp,
    supportWalk: AutoMovieMotionHumanSocial.supportWalk,
    assistedTransfer: AutoMovieMotionHumanGroup.assistedTransfer,
  };

  export interface IMutualBinding {
    record: IAutoMovieMotionHumanMutual;
  }

  const joined: ReadonlyMap<string, IMutualBinding> = new Map(
    Object.entries(mutuals).map(([name, record]) => [
      name,
      { record: record as IAutoMovieMotionHumanMutual },
    ]),
  );

  export function mutual(name: string): IMutualBinding | undefined {
    return joined.get(name);
  }

  /**
   * What a command without a bound template needs, naming the issue that files
   * it when `MISSING_COMMANDS` lists one.
   *
   * @param name The command's gallery name.
   * @returns The need, as a refusal states it.
   */
  export function missingAction(name: string): string {
    const issue: number | undefined = (
      MISSING_COMMANDS as Readonly<Record<string, number>>
    )[name];
    return issue === undefined
      ? `a prepared template for "${name}" in @automovie/motions`
      : `a prepared template for "${name}" in @automovie/motions, filed as #${issue}`;
  }
}
