import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieAffordanceCoupling } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeStageHandBowProp } from "../../weapons/AutoMovieArchetypeStageHandBowProp";
import { BOW_BRACE } from "./BOW_BRACE";
import { BOW_DRAW_LENGTH } from "./BOW_DRAW_LENGTH";
import { BOW_RISER } from "./BOW_RISER";
import { BOW_STRING } from "./BOW_STRING";
import type { IStageHandBowPropWood } from "./IStageHandBowPropWood";
import { bowLimbs } from "./bowLimbs";
import { buildStageBowConstruction } from "./buildStageBowConstruction";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { STAGE_HAND_BOW_PROP_KINDS } from "./STAGE_HAND_BOW_PROP_KINDS";

/** Hand-held bow silhouette for screen staging. */
export function createStageHandBowPropArchetype(
  params: AutoMovieArchetypeStageHandBowProp.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeStageHandBowProp.Affordance,
  AutoMovieArchetypeStageHandBowProp.Dimension
> {
  const kind: AutoMovieArchetypeStageHandBowProp.Kind = params.kind;
  if (!STAGE_HAND_BOW_PROP_KINDS.includes(kind))
    return refuseArchetypeVariant("stageHandBowProp", "kind", kind, STAGE_HAND_BOW_PROP_KINDS);
  return buildStageBowConstruction(kind, params, seed, (builder, d) => {
    // The string a brace height clear of the belly. A longbow's stave bends
    // through the hand; a recurve or horse bow keeps a rigid riser and hinges
    // each working limb at its fadeout, the riser's end. Each limb is a
    // straight rod from its hinge to its nock, lifted so the lower limb's
    // tilted collider, a capsule as long as the rod, rests on the floor.
    const length: number = d.length!;
    const r: number = d.depth! / 2;
    const string: number = r + (d.brace ?? length * BOW_BRACE);
    const fade: number =
      kind === "longbow" ? 0 : (length * BOW_RISER) / 2;
    const span: number = length / 2 - fade;
    const limb: number = Math.hypot(span, string);
    const floor: number = r * (1 - span / limb);
    const centre: number = floor + length / 2;
    const low: ReturnType<typeof AutoMovieEngineVector3.create> =
      AutoMovieEngineVector3.create(0, floor, string);
    const high: ReturnType<typeof AutoMovieEngineVector3.create> =
      AutoMovieEngineVector3.create(0, floor + length, string);
    const grip: ReturnType<typeof AutoMovieEngineVector3.create> =
      AutoMovieEngineVector3.create(0, centre, 0);
    const wood: IStageHandBowPropWood =
      kind === "longbow" ? { surface: "wood" } : {};
    if (fade > 0)
      builder.rod(
        "riser",
        r * 1.1,
        AutoMovieEngineVector3.create(0, centre - fade, 0),
        AutoMovieEngineVector3.create(0, centre + fade, 0),
        { color: "#8a5a2b" },
      );
    builder.rod(
      "lowerLimb",
      r,
      low,
      AutoMovieEngineVector3.create(0, centre - fade, 0),
      { color: "#a8743f", ...wood },
    );
    builder.rod(
      "upperLimb",
      r,
      AutoMovieEngineVector3.create(0, centre + fade, 0),
      high,
      { color: "#a8743f", ...wood },
    );
    builder.ball("grip", r, grip, { color: "#8a5a2b", ...wood });
    builder.ball(
      "nockingPoint",
      BOW_STRING,
      AutoMovieEngineVector3.create(0, centre, string),
      {
        color: "#c9a227",
      },
    );

    // The string: its nocking point slides back along `+Z` from brace to the draw length from the grip.
    const travel: number = BOW_DRAW_LENGTH[kind] - string;
    builder.affordance({
      id: "string",
      kind: "slider",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(0, centre, string),
        AutoMovieEngineVector3.create(0, 1, 0),
        AutoMovieEngineVector3.create(0, 0, 1),
      ),
      extent: null,
      travel,
      parts: ["nockingPoint"],
    });
    builder.affordance({
      id: "nock",
      kind: "socket",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(0, centre, string),
        AutoMovieEngineVector3.create(0, 0, 1),
        AutoMovieEngineVector3.create(0, 1, 0),
      ),
      extent: null,
      rides: "string",
    });

    // Each limb turns about its hinge's sideways axis — the riser's fadeout,
    // or the grip itself for a longbow — the upper's positive turn and the
    // lower's bringing its tip back toward the string, by the table that keeps
    // the tip the string's half length from the nocking point.
    const table: IAutoMovieAffordanceCoupling.IPoint[] = bowLimbs(
      length / 2,
      string,
      travel,
      fade,
    ).map(
      ([leader, follower]: [
        number,
        number,
      ]): IAutoMovieAffordanceCoupling.IPoint => ({
        leader,
        follower,
      }),
    );
    for (const [id, sign] of [
      ["upperLimb", 1],
      ["lowerLimb", -1],
    ] as const)
      builder.affordance({
        id,
        kind: "hinge",
        frame: AutoMovieArchetypeFrame.facing(
          AutoMovieEngineVector3.create(0, centre + sign * fade, 0),
          AutoMovieEngineVector3.create(sign, 0, 0),
          AutoMovieEngineVector3.create(0, 0, 1),
        ),
        extent: null,
        travel: table[table.length - 1]!.follower,
        parts: [id],
        follows: { type: "table", id: "string", table },
      });

    // The string's halves, each from a limb tip to the nocking point, laid again at every pose.
    for (const [id, part, at] of [
      ["string-upper", "upperLimb", limb / 2],
      ["string-lower", "lowerLimb", -limb / 2],
    ] as const)
      builder.span(
        id,
        { type: "part", part, at: AutoMovieEngineVector3.create(0, at, 0) },
        { type: "affordance", affordance: "nock" },
        BOW_STRING,
        { color: "#e8e1cf" },
      );
    builder.affordance({
      id: "grip",
      kind: "handle",
      symmetry: "none",
      frame: AutoMovieArchetypeFrame.facing(
        grip,
        AutoMovieEngineVector3.create(0, 0, 1),
        AutoMovieEngineVector3.create(0, 1, 0),
      ),
      extent: null,
      grip: "power",
      aperture: d.depth!,
    });
    // The rest on the stave's side, square to the string the drawn nocking height below the nocking point, as a tuned bow sets it.
    builder.affordance({
      id: "rest",
      kind: "surface",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(-r, centre - d.nockHeight!, 0),
        AutoMovieEngineVector3.create(-1, 0, 0),
        AutoMovieEngineVector3.create(0, 0, 1),
      ),
      extent: null,
      width: d.depth!,
      depth: d.depth!,
    });
    return builder.build(
      d.mass!,
      kind === "longbow" ? { rests: "wood" } : {},
    );
  });
}
