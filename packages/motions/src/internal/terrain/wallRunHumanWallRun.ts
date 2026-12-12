import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPhasesRanged,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanWallRun,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanFlight } from "../../authoring/AutoMovieMotionHumanFlight";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import type { IWallRunHumanWallRunWall as IWall } from "./IWallRunHumanWallRunWall";
import { WALL_RUN_HUMAN_WALL_RUN_CAT as CAT } from "./WALL_RUN_HUMAN_WALL_RUN_CAT";
import { WALL_RUN_HUMAN_WALL_RUN_HANGING as HANGING } from "./WALL_RUN_HUMAN_WALL_RUN_HANGING";
import { WALL_RUN_HUMAN_WALL_RUN_SCATTER as SCATTER } from "./WALL_RUN_HUMAN_WALL_RUN_SCATTER";
import { WALL_RUN_HUMAN_WALL_RUN_STEPPING as STEPPING } from "./WALL_RUN_HUMAN_WALL_RUN_STEPPING";
import type { WallRunHumanWallRunWallInstant as WallInstant } from "./WallRunHumanWallRunWallInstant";
import { admitWallTop } from "./admitWallTop";
import { wallRunHumanWallRunEdge as edge } from "./wallRunHumanWallRunEdge";
import { wallRunHumanWallRunFace as face } from "./wallRunHumanWallRunFace";

/**
 * Using a wall's face as a brief foot support: a wall step plants one foot on
 * the face beside the other on the floor; a wall run plants it, pushes off it
 * to catch the wall's top edge with both hands, hangs, and walks both feet onto
 * the face, a cat hang.
 *
 * The stances are a hang base's (`AutoMovieMotionHumanBase.hang`): both feet
 * where they stand, the take-off foot stepped in `wallRun.stepIn` hip heights
 * from the face, the lead foot on the face `wallRun.first` hip heights up,
 * then for a run both hands on the top a shoulder's half width either side of
 * the climber's middle and both feet on the face `wallRun.hang` statures below
 * the top (at least `wallRun.second` hip heights up). Each foot on the face
 * bears within its friction cone of `wallRun.friction` while it carries the
 * body alone. The catch is flown (`AutoMovieMotionHumanFlight.arc`): the root
 * rides the projectile from the wall step's stance to the hang's under
 * standard gravity. A top beyond the hands' reach from the first wall step is
 * refused with the shortfall. Each support change takes about `wallRun.beat`
 * seconds and the opening stance about `wallRun.set`, each drawn for the
 * performer's skill and seed. Events: `set`, `approach`,
 * `wallStep`, and for a run `catch` and `catHang`.
 */
export function wallRunHumanWallRun(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanWallRun.IParams>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const p: IAutoMovieMotionHumanWallRun.IParams = context.params;
  const measure: IAutoMovieMotionHumanBody["measure"] = context.body.measure;
  function read(
    key: IAutoMovieMotionHumanDefault.INumericValue["key"],
  ): IAutoMovieMotionHumanDefault.INumbered {
    return AutoMovieMotionHumanDefaults.number(context, { key });
  }
  const beatRead: IAutoMovieMotionHumanDefault.INumbered = read("wallRun.beat");
  const setRead: IAutoMovieMotionHumanDefault.INumbered = read("wallRun.set");
  const beat: number = beatRead.value;
  const set: number = setRead.value;
  // Each support change's own time, drawn around the default's.
  function timed(
    name: string,
    duration: number,
  ): IAutoMovieMotionHumanPhasesRanged {
    return {
      type: "range",
      range: {
        key: `wallRun.${name}`,
        novice: duration,
        elite: duration,
        unit: "s",
        source: {
          type: "provisional",
          missing:
            "the trial-to-trial scatter of a running wall step's support changes",
        },
        axis: "timing",
        scatter: SCATTER,
        style: 0,
      },
    };
  }
  const soleRead: IAutoMovieMotionHumanDefault.INumbered = read("wallRun.sole");
  const frictionRead: IAutoMovieMotionHumanDefault.INumbered = read(
    "wallRun.friction",
  );
  const firstRead: IAutoMovieMotionHumanDefault.INumbered = read(
    "wallRun.first",
  );
  const stepInRead: IAutoMovieMotionHumanDefault.INumbered = read(
    "wallRun.stepIn",
  );
  const sole: number = soleRead.value;
  const friction: number = frictionRead.value;
  const first: number = firstRead.value * measure.hipHeight;
  const stepIn: number = stepInRead.value * measure.hipHeight;

  const faced: ReturnType<typeof face> = face(context, p.wall, p.face);
  if (!faced.success) return faced;
  const wall: IWall = faced.value;
  const located: IAutoMovieMotionError[] = [...(faced.warnings ?? [])];
  const lead: AutoMovieHumanSide = p.foot ?? "right";
  const trail: AutoMovieHumanSide = lead === "left" ? "right" : "left";
  const leftToeFrame: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> = AutoMovieMotionHumanFrame.prepareAt(
    context,
    { target: { type: "link", link: "leftToes" } },
  )(0);
  if (!leftToeFrame.success) return withContactWarnings(leftToeFrame, faced);
  const leftToe: IAutoMovieVector3 = leftToeFrame.value.position;
  const rightToeFrame: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> = AutoMovieMotionHumanFrame.prepareAt(
    context,
    { target: { type: "link", link: "rightToes" } },
  )(0);
  if (!rightToeFrame.success) return withContactWarnings(rightToeFrame, faced, leftToeFrame);
  const rightToe: IAutoMovieVector3 = rightToeFrame.value.position;
  located.push(...(leftToeFrame.warnings ?? []), ...(rightToeFrame.warnings ?? []));
  function toe(side: AutoMovieHumanSide): IAutoMovieVector3 {
    return side === "left" ? leftToe : rightToe;
  }
  // The point of the face in front of a foot at a height, a sole off it.
  function before(side: AutoMovieHumanSide, height: number): IAutoMovieVector3 {
    const along: number = AutoMovieEngineVector3.dot(
      AutoMovieEngineVector3.subtract(toe(side), wall.center),
      wall.axis,
    );
    return AutoMovieEngineVector3.add(
      AutoMovieEngineVector3.addScaled(wall.center, wall.axis, along),
      { ...AutoMovieEngineVector3.scale(wall.normal, sole), y: height },
    );
  }
  function floor(side: AutoMovieHumanSide): IAutoMovieMotionHumanBase.IHold {
    return {
      effector: { type: "foot", side },
      target: { type: "surface", under: toe(side) },
    };
  }
  function onFace(
    side: AutoMovieHumanSide,
    height: number,
  ): IAutoMovieMotionHumanBase.IHold {
    return {
      effector: { type: "foot", side },
      target: wall.at(before(side, height), wall.normal),
      friction,
    };
  }
  const takeOff: IAutoMovieMotionHumanBase.IHold = {
    effector: { type: "foot", side: trail },
    target: {
      type: "surface",
      under: AutoMovieEngineVector3.addScaled(
        before(trail, 0),
        wall.normal,
        stepIn,
      ),
    },
  };

  const run: boolean = p.kind === "run";
  const arrivals: readonly WallInstant[] = run
    ? ["set", "approach", "wallStep", "catch", "catHang"]
    : ["set", "approach", "wallStep"];
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<string>> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "opening", length: timed("opening", set), event: false },
        ...arrivals.slice(0, -1).map(
          (
            arrival: WallInstant,
          ): IAutoMovieMotionHumanPhases.IPhase<WallInstant | "opening"> => ({
            name: arrival,
            length: timed(arrival, beat),
          }),
        ),
      ],
      names: { end: arrivals.at(-1)! },
    });
  if (!clock.success) return withContactWarnings(clock, { warnings: located });
  located.push(...(clock.warnings ?? []));
  const phases: IAutoMovieMotionHumanPhases<string> = clock.value;
  function at(arrival: WallInstant): WallInstant | "end" {
    return arrival === arrivals.at(-1) ? "end" : arrival;
  }
  const stances: IAutoMovieMotionHumanBase.IHangStance<string>[] = [
    // Both feet where they stand, so the step in is a swing, not a slide.
    { time: at("set"), holds: [floor(lead), floor(trail)] },
    // The take-off foot steps in to the wall, where the wall step reaches.
    {
      time: at("approach"),
      holds: [floor(lead), takeOff],
      prefer: STEPPING,
    },
    {
      time: at("wallStep"),
      holds: [onFace(lead, wall.floor + first), takeOff],
      prefer: STEPPING,
    },
  ];
  const hung: IAutoMovieMotionHumanDefault.INumbered[] = [];
  if (p.kind === "run") {
    const crest: ReturnType<typeof edge> = edge(context, p.wall, p.top);
    located.push(...(crest.warnings ?? []));
    if (!crest.success) return { ...crest, warnings: located };
    const top: IAutoMovieVector3 = crest.value;
    const admitted: ReturnType<typeof admitWallTop> =
      admitWallTop(top.y, wall.floor, measure, first / measure.hipHeight, p.top);
    if (!admitted.success) return withContactWarnings(admitted, { warnings: located });
    located.push(...(admitted.warnings ?? []));
    // Each hand takes the top on its own side, the climber's left read off
    // the feet as they enter, whichever way the face's axis runs: a hand sent
    // to the other side crosses the forearms.
    const leftward: number =
      AutoMovieEngineVector3.dot(
        AutoMovieEngineVector3.subtract(leftToe, rightToe),
        wall.axis,
      ) >= 0
        ? 1
        : -1;
    function hand(side: AutoMovieHumanSide): IAutoMovieMotionHumanBase.IHold {
      return {
        effector: { type: "hand", side },
        target: wall.at(
          AutoMovieEngineVector3.addScaled(
            top,
            wall.axis,
            (side === "left" ? 1 : -1) * leftward * measure.shoulderHalfWidth,
          ),
          { x: 0, y: 1, z: 0 },
        ),
      };
    }
    // The feet walk onto the face as far below the top as the body hangs from
    // its hands.
    const secondRead: IAutoMovieMotionHumanDefault.INumbered = read(
      "wallRun.second",
    );
    const hangRead: IAutoMovieMotionHumanDefault.INumbered = read(
      "wallRun.hang",
    );
    hung.push(secondRead, hangRead);
    const hang: number = Math.max(
      wall.floor + secondRead.value * measure.hipHeight,
      top.y - hangRead.value * measure.stature,
    );
    stances.push(
      // The push off lets both feet go before the hands catch the top: the
      // catch is taken in flight.
      {
        time: at("catch"),
        holds: [hand("left"), hand("right")],
        free: [
          { type: "foot", side: "left" },
          { type: "foot", side: "right" },
        ],
        prefer: HANGING,
      },
      {
        time: at("catHang"),
        holds: [onFace(lead, hang), onFace(trail, hang), hand("left"), hand("right")],
        prefer: CAT,
      },
    );
  }
  const hanging: ReturnType<typeof AutoMovieMotionHumanBase.hang> = AutoMovieMotionHumanBase.hang(context, { phases, stances });
  if (!hanging.success) return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: located.length === 0 ? hanging : {
      ...hanging,
      warnings: [...located, ...(hanging.warnings ?? [])],
    },
    parts: [],
  });
  const base: IAutoMovieMotionHumanPreparedPart = hanging.value;
  const arc = run
    ? AutoMovieMotionHumanFlight.arc(
        AutoMovieMotionHumanAuthoring.over(context, [base]),
        { phases, start: "wallStep", end: "catch" },
      )
    : undefined;
  const defaults = prepareHumanPart({
    defaults: [
      beatRead,
      setRead,
      soleRead,
      frictionRead,
      firstRead,
      stepInRead,
      ...hung,
    ].map(({ use }): IAutoMovieMotionHumanDefault.IUse => use),
  });
  if (arc?.success === false) {
    const end: number = arc.value?.tracks.find(({ type }) => type === "root")?.end
      ?? phases.time("wallStep");
    const share: number = end / phases.end;
    const { ends: _end, ...hang } = base;
    const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases: {
        ...phases,
        end,
        events: () => phases.events().filter(({ name, time }) =>
          time <= end && name !== "catch" && name !== "catHang",
        ),
      },
      base: {
        ...hang,
        tracks: hang.tracks
          .filter(({ start }) => start < end)
          .map((track) => ({ ...track, end: Math.min(track.end, end) })),
        events: hang.events.filter(({ name, time }) =>
          time <= end && name !== "catch" && name !== "catHang",
        ),
        contacts: hang.contacts
          .filter(({ start }) => start < share)
          .map((contact) => ({
            ...contact,
            start: contact.start / share,
            end: Math.min(contact.end, share) / share,
          })),
      },
      parts: arc.value === null ? [defaults] : [arc.value, defaults],
      interrupts: {},
      yields: [],
    });
    return {
      ...arc,
      value: prepared.value,
      errors: prepared.success ? arc.errors : [...arc.errors, ...prepared.errors],
      warnings: [...located, ...(hanging.warnings ?? []), ...(arc.warnings ?? []), ...(prepared.warnings ?? [])],
    };
  }
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    interrupts: {},
    yields: [],
    phases,
    base: { ...base, ends: { kind: "standing" } },
    parts: arc === undefined ? [defaults] : [arc.value, defaults],
  });
  const warnings: IAutoMovieMotionError[] = [...located, ...(hanging.warnings ?? []), ...(arc?.warnings ?? []), ...(prepared.warnings ?? [])];
  return warnings.length === 0 ? prepared : { ...prepared, warnings };
}
