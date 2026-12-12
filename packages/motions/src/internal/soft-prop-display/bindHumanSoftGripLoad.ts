import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanPerformanceSoft,
  IAutoMovieVector3,
} from "@automovie/interface";

/** Bind a hand to its solved load, held over each step in world newtons. */
export function bindHumanSoftGripLoad(
  { loads, dt, hands }: IAutoMovieMotionHumanPerformanceSoft.ISolved,
  person: string,
  side: AutoMovieHumanSide,
): (t: number) => IAutoMovieVector3 {
  const hand: number = hands.findIndex(
    (each: IAutoMovieMotionHumanPerformanceSoft.IHand): boolean =>
      each.person === person && each.side === side,
  );
  return (t: number): IAutoMovieVector3 =>
    loads[Math.max(0, Math.min(loads.length - 1, Math.floor(t / dt)))]?.[
      hand
    ] ?? { x: 0, y: 0, z: 0 };
}
