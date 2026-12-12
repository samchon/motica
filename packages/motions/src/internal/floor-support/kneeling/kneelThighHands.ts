import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanKneel,
} from "@automovie/interface";

/**
 * The hands a kneel lays on its thighs: in a half kneel the hand opposite the
 * lowered knee, since only the raised thigh is reachable, otherwise both. A
 * hand that holds a prop at the entry keeps it and is left to the custody
 * that holds it, as `Base.footwork` and `Base.dip` leave it (#4987).
 * Parameter context: The kneel's context, whose entry names the held props.
 * Parameter kind: The kneel's kind.
 * Parameter knee: The side of the knee that goes down first.
 * Returns: The sides whose palms come to a thigh.
 */
export function kneelThighHands(
  context: IAutoMovieMotionHumanActionContext,
  kind: IAutoMovieMotionHumanKneel.Kind,
  knee: AutoMovieHumanSide,
): AutoMovieHumanSide[] {
  const reachable: readonly AutoMovieHumanSide[] =
    kind === "one" ? [knee === "left" ? "right" : "left"] : ["left", "right"];
  return reachable.filter(
    (side: AutoMovieHumanSide): boolean =>
      context.entry.holds[side] === undefined,
  );
}
