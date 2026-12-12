import { HUMAN_STRIKE_CROSS } from "../staged-motion/footwork/presets/HUMAN_STRIKE_CROSS";
import { HUMAN_STRIKE_JAB } from "../staged-motion/footwork/presets/HUMAN_STRIKE_JAB";
import { HUMAN_STRIKE_LEAD_HOOK } from "../staged-motion/footwork/presets/HUMAN_STRIKE_LEAD_HOOK";
import { HUMAN_STRIKE_LEAD_UPPERCUT } from "../staged-motion/footwork/presets/HUMAN_STRIKE_LEAD_UPPERCUT";
import { HUMAN_STRIKE_REAR_HOOK } from "../staged-motion/footwork/presets/HUMAN_STRIKE_REAR_HOOK";
import { HUMAN_STRIKE_REAR_UPPERCUT } from "../staged-motion/footwork/presets/HUMAN_STRIKE_REAR_UPPERCUT";
import { HUMAN_STRIKE_ROUND_KICK } from "../staged-motion/footwork/presets/HUMAN_STRIKE_ROUND_KICK";
import { HUMAN_STRIKE_SWITCH_KICK } from "../staged-motion/footwork/presets/HUMAN_STRIKE_SWITCH_KICK";
import { HUMAN_STRIKE_TEEP } from "../staged-motion/footwork/presets/HUMAN_STRIKE_TEEP";
import type { IStrikeRow } from "./IStrikeRow";

/**
 * Each named strike of `AutoMovieMotionHumanStrike`: the command it is a row
 * of and the parameters it fixes over its author's. The rows spread these
 * parameters, and a reader of another placed strike (a defence's telegraph, a
 * combination's hand) reads a row's technique, hand and leg from here,
 * because a placed action records its author's parameters only.
 */
export const STRIKE_ROWS = {
  jab: { family: "punch", params: HUMAN_STRIKE_JAB },
  cross: { family: "punch", params: HUMAN_STRIKE_CROSS },
  leadHook: { family: "punch", params: HUMAN_STRIKE_LEAD_HOOK },
  rearHook: { family: "punch", params: HUMAN_STRIKE_REAR_HOOK },
  leadUppercut: { family: "punch", params: HUMAN_STRIKE_LEAD_UPPERCUT },
  rearUppercut: { family: "punch", params: HUMAN_STRIKE_REAR_UPPERCUT },
  chainPunch: { family: "punch", params: { technique: "verticalFist", hand: "lead" } },
  rearChainPunch: { family: "punch", params: { technique: "verticalFist", hand: "rear" } },
  backfist: { family: "punch", params: { technique: "backfist", hand: "lead" } },
  hammerfist: { family: "punch", params: { technique: "hammerfist", hand: "rear" } },
  palmHeel: { family: "punch", params: { technique: "palmHeel", hand: "rear" } },
  horizontalElbow: { family: "closeStrike", params: { technique: "horizontalElbow", arm: "rear" } },
  risingElbow: { family: "closeStrike", params: { technique: "risingElbow", arm: "rear" } },
  descendingElbow: { family: "closeStrike", params: { technique: "descendingElbow", arm: "rear" } },
  spinningElbow: { family: "closeStrike", params: { technique: "spinningElbow", arm: "rear" } },
  spinningBackfist: { family: "closeStrike", params: { technique: "spinningBackfist", arm: "rear" } },
  headbutt: { family: "closeStrike", params: { technique: "headbutt" } },
  sideKick: { family: "footStrike", params: { technique: "side", leg: "lead" } },
  backKick: { family: "footStrike", params: { technique: "back", leg: "rear" } },
  hookKick: { family: "footStrike", params: { technique: "hook", leg: "lead" } },
  crescentKick: { family: "footStrike", params: { technique: "crescent", leg: "rear" } },
  meiaLuaDeFrente: { family: "footStrike", params: { technique: "crescent", leg: "rear" } },
  armada: { family: "footStrike", params: { technique: "hook", leg: "rear", spin: true } },
  axeKick: { family: "footStrike", params: { technique: "axe", leg: "rear" } },
  stomp: { family: "footStrike", params: { technique: "stomp", leg: "rear" } },
  legSweep: { family: "footStrike", params: { technique: "sweep", leg: "lead" } },
  spinningHookKick: { family: "footStrike", params: { technique: "hook", leg: "rear", spin: true } },
  jumpingSideKick: { family: "footStrike", params: { technique: "side", leg: "lead", jump: true } },
  roundKick: { family: "kick", params: HUMAN_STRIKE_ROUND_KICK },
  switchKick: { family: "kick", params: HUMAN_STRIKE_SWITCH_KICK },
  pushKick: { family: "kick", params: { technique: "push", leg: "lead" } },
  teep: { family: "kick", params: HUMAN_STRIKE_TEEP },
  leadKnee: { family: "knee", params: { leg: "lead" } },
  rearKnee: { family: "knee", params: { leg: "rear" } },
} as const satisfies Record<string, IStrikeRow>;
