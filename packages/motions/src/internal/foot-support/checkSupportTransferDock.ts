import { AutoMovieEngineViolationCollector } from "@automovie/engine";
import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieRigidTransform } from "@automovie/interface";

import type { Endpoint } from "./Endpoint";
import type { IRectangle } from "./IRectangle";
import type { ITouchdown } from "./ITouchdown";
import { checkFrame } from "./checkFrame";
import { prepareCarried } from "./prepareCarried";
import { prepareCheckLevel } from "./prepareCheckLevel";
import { prepareNear } from "./prepareNear";
import { rectangle } from "./rectangle";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Check dock alignment at the transfer's keys: its entry and its trailing
 * touchdown, where the crossing foot's support changes. Admission reads the
 * props' frames at those keys only, as every check of a law runs at its keys
 * (`.agents/skills/motion/primitives/evaluation.md`); the film audit reads the
 * displayed frames between them.
 *
 * Each check reads what a camera would show of the feet standing on the two
 * rectangles. Stationary docking keeps each rectangle, its centre and its four
 * corners carried by its prop's motion since the entry, within a planted foot's
 * slip (`AutoMovieEngineFilmTolerance.SLIP`) of where it was; co-moving docking
 * keeps the deck's centre and corners within that slip of where the
 * platform's rigid motion carries them. A rectangle is level while its corners
 * lie within a rigid contact's press (`AutoMovieEngineFilmTolerance.RIGID`) of
 * its centre's height. A support whose reader proves rest is read once.
 * Parameter from: The source support and its prop's live world frame reader.
 * Parameter to: The destination support and its prop's live world frame reader.
 * Parameter start: The film second of entry.
 * Parameter end: Film seconds from entry until trailing touchdown.
 * Parameter coMoving: Compare alignment in the source frame when true, and in the
 * world otherwise.
 * If a key violates the selected dock alignment.
 */
export function checkSupportTransferDock(
  from: Endpoint,
  to: Endpoint,
  start: number,
  end: number,
  coMoving: boolean,
): IAutoMovieResult<ITouchdown, IAutoMovieMotionError, null> {
  const admission: AutoMovieEngineViolationCollector =
    new AutoMovieEngineViolationCollector();
  const levelFrom: ReturnType<typeof prepareCheckLevel> =
    prepareCheckLevel(from);
  const levelTo: ReturnType<typeof prepareCheckLevel> = prepareCheckLevel(to);
  for (const [endpoint, checkLevel] of [
    [from, levelFrom],
    [to, levelTo],
  ] as const) {
    const prop: ReturnType<typeof checkFrame> = checkFrame(admission, endpoint, endpoint.propFrame, start);
    if (!prop.success) return prop;
    const site: ReturnType<typeof checkFrame> = checkFrame(
      admission,
      endpoint,
      { position: endpoint.origin, rotation: endpoint.rotation },
      start,
    );
    if (!site.success) return site;
    const level: ReturnType<typeof checkLevel> = checkLevel(endpoint.rotation, start);
    if (!level.success) return level;
  }

  // The trailing touchdown is the key after the entry, which the checks above
  // read. A support proven at rest through touchdown keeps its entry frame.
  const time: number = start + end;
  const platform: IAutoMovieRigidTransform = from.rests
    ? from.propFrame
    : from.frame(time);
  const deck: IAutoMovieRigidTransform = to.rests
    ? to.propFrame
    : to.frame(time);
  const platformFrame: ReturnType<typeof checkFrame> = checkFrame(admission, from, platform, time);
  if (!platformFrame.success) return platformFrame;
  const deckFrame: ReturnType<typeof checkFrame> = checkFrame(admission, to, deck, time);
  if (!deckFrame.success) return deckFrame;
  const carriedFrom: ReturnType<typeof prepareCarried> = prepareCarried(
    from,
    from,
  );
  const carriedTo: ReturnType<typeof prepareCarried> = prepareCarried(to, to);
  const nearTo: ReturnType<typeof prepareNear> = prepareNear(to);
  if (!coMoving) {
    const nearFrom: ReturnType<typeof prepareNear> = prepareNear(from);
    for (const [endpoint, frame, carry, level, near] of [
      [from, platform, carriedFrom, levelFrom, nearFrom],
      [to, deck, carriedTo, levelTo, nearTo],
    ] as const) {
      const now: IRectangle = carry(frame);
      const levelled: ReturnType<typeof level> = level(now.rotation, time);
      if (!levelled.success) return levelled;
      if (!near(rectangle(endpoint), now))
        return refuseHumanMotion({
          kind: "base",
          axis: endpoint.axis,
          value: time,
          feasible: null,
          reason: "A support moves before the trailing foot lands",
          fix: "Keep both props stationary through 82 percent of the transfer",
        }, time);
    }
    return { success: true, value: { platform, deck } };
  }

  // The deck's rectangle where the platform's rigid motion carries it, and
  // where the deck's own motion has it.
  const expected: IRectangle = prepareCarried(to, from)(platform);
  const actual: IRectangle = carriedTo(deck);
  const platformLevel: ReturnType<typeof levelFrom> = levelFrom(carriedFrom(platform).rotation, time);
  if (!platformLevel.success) return platformLevel;
  const deckLevel: ReturnType<typeof levelTo> = levelTo(actual.rotation, time);
  if (!deckLevel.success) return deckLevel;
  if (!nearTo(expected, actual))
    return refuseHumanMotion({
      kind: "base",
      axis: "to",
      value: time,
      feasible: null,
      reason: "The deck moves relative to the platform during the crossing",
      fix: "Keep the dock gap fixed in the platform frame through trailing touchdown",
    }, time);
  return { success: true, value: { platform, deck } };
}
