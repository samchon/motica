import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanTabletop,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { humanTabletopPick } from "./humanTabletopPick";
import { humanTabletopPut } from "./humanTabletopPut";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/*
 * Tabletop handling composed from `pickUp` and `putDown`: a chess move with its
 * capture, a deal round the seats, cards laid face up, a shuffle's two held
 * packets joined, a chip stack pushed to the pot, notes counted out and a die
 * released onto the table. Each prop is picked up from its support and put down
 * on its next one, so its subject has exactly one owner at every instant, and
 * placement does the reach check: a seat or square beyond the arm is refused
 * with its distance. A move names its board state, so an occupied target square
 * without its capture is refused before anything moves, as FIDE's laws forbid
 * it (article 3.1).
 *
 * Duration: each prop takes a pick up and a put down, so a reach-to-grasp time
 * per transport (about 0.5 s for a 0.4 m reach, `IAutoMovieMotionHumanPickUp`),
 * a 0.15 s load, a 0.2 s release and the return; the moves add no timing of
 * their own (provisional: no study of tabletop speeds). A chess move is one
 * pick and one place, a deal one pair per seat.
 */
/**
 * Move a chess piece to a square, first setting a captured piece aside.
 * Parameter chain: The chain the move continues.
 * Parameter params: The board, piece, target, board state and capture.
 * Returns: The chain after the move.
 * When the piece is not on the board, the target is
 * occupied without its capture, the capture is not on the target, or a
 * capture has no place aside.
 */
export function humanTabletopChessMove(
  chain: AutoMovieMotionHumanChain,
  params: IAutoMovieMotionHumanTabletop.IChessMove,
): IAutoMovieResult<AutoMovieMotionHumanChain, IAutoMovieMotionError, AutoMovieMotionHumanChain> {
  // The board's pieces are read once, where the authored state enters.
  const pieces: string[] = [];
  let stands: boolean = false;
  for (const [, standing] of Object.entries(params.occupancy)) {
    pieces.push(standing!);
    if (standing === params.piece) stands = true;
  }
  if (!stands)
    return { ...refuseHumanMotion({
      kind: "parameter",
      axis: "piece",
      value: params.piece,
      feasible: {
        kind: "alternatives",
        values: pieces,
      },
      reason: "the moving piece stands on no square of the board",
      fix: "name a piece the board state places on a square",
    }), value: chain };
  const occupant: string | undefined = params.occupancy[params.to];
  if (occupant !== undefined && occupant !== params.capture)
    return { ...refuseHumanMotion({
      kind: "parameter",
      axis: "to",
      value: params.to,
      feasible: { kind: "alternatives", values: [occupant] },
      reason: `${params.to} is occupied by ${occupant}, which the move does not capture`,
      fix: `capture ${occupant} or move to an empty square`,
    }), value: chain };
  if (params.capture !== undefined && occupant !== params.capture)
    return { ...refuseHumanMotion({
      kind: "parameter",
      axis: "capture",
      value: params.capture,
      feasible: {
        kind: "alternatives",
        values: occupant === undefined ? [] : [occupant],
      },
      reason: `${params.capture} does not stand on ${params.to}`,
      fix: "capture the piece on the target square",
    }), value: chain };
  const hand: IAutoMovieMotionHumanTabletop.IChessMove["hand"] =
    params.hand ?? "right";
  let next: AutoMovieMotionHumanChain = chain;
  if (params.capture !== undefined) {
    const aside: IAutoMovieVector3 | undefined = params.aside;
    if (aside === undefined)
      return { ...refuseHumanMotion({
        kind: "parameter",
        axis: "aside",
        value: "absent",
        feasible: null,
        reason:
          "a captured piece is lifted off the board to a place beside it",
        fix: "give `aside`, a world point beside the board",
      }), value: chain };
    next = humanTabletopPut(
      humanTabletopPick(next, { prop: params.capture, handle: "grip", hand, lift: 0.05 }),
      { prop: params.capture, to: aside, hand },
    );
  }
  const value: ReturnType<typeof humanTabletopPut> = humanTabletopPut(
    humanTabletopPick(next, {
      prop: params.piece,
      handle: "grip",
      hand,
      lift: 0.05,
    }),
    {
      prop: params.piece,
      onto: { prop: params.board, point: params.to, via: "base" },
      hand,
    },
  );
  return { success: true, value };
}
