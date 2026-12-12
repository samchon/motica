import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanClinch,
  IAutoMovieMotionHumanGrapple,
  IAutoMovieMotionHumanLexiconStageFightParams,
} from "@automovie/interface";

import { clinch as prepareClinch } from "../internal/clinch/clinch";
import { stageGrapple } from "../internal/staged-motion/partner-sequences/stageGrapple";
import { AutoMovieMotionHumanTouch } from "../touch/AutoMovieMotionHumanTouch";

/**
 * Grappling action templates: a clinch grip taken on a partner and held, and
 * the stage fight's grabs, chokes and holds. Each prepares its motion once as
 * data.
 */
export namespace AutoMovieMotionHumanGrappling {
  /**
   * Play an actor's posture cue on a paired stage clock. Cast both roles with
   * `AutoMovieMotionHumanSocial.grappling` or attach each role to the same
   * start with its own scene marks. Each actor turns, dips or settles on its
   * own support. With `contact`, both actors first bring an open palm to the
   * same picture mark and return to their entry poses. The cue carries no load.
   *
   * The `seoiNage` screen beat pairs a chest turn with a settle on the back.
   * In `singleLeg` a shallow dip is answered by a settle on the chosen side.
   * A denied beat answers with a standing movement. Author two posture cues
   * for any other named story beat.
   *
   * Events: `contact` and `contactRelease` when the palm cue is present.
   * The shared `accent` (decisive) and `settled` are at one quarter and
   * seven eighths of the blocking after that cue.
   *
   * @param context The occurrence, with its role, cast partner and shared scene.
   * @returns The actor's prepared posture cue.
   * @throws {Error} For an absent or repeated performer,
   *   a nonpositive duration, missing blocking, a palm cue using an occupied
   *   hand or unreachable mark, or an inadmissible entry base.
   * @mechanics delegated
   */
  export function grapple(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanGrapple.IParams>,
  ): ReturnType<typeof stageGrapple> {
    return stageGrapple(context);
  }

  /**
   * Take a clinch grip on a partner within reach, hold it and let go: the
   * two-handed neck tie of Muay Thai (`plum`), judo's collar and sleeve grip
   * (`collarSleeve`), or a headlock from behind (`headlock`).
   *
   * Each hand reaches its region of the partner, read live on the partner's
   * displayed body, so the grip follows the partner. In the plum both palms
   * lie on the back of the neck, either side of the nape; in the collar and
   * sleeve grip the collar hand closes on the partner's opposite collar and the
   * other on the partner's sleeve at the elbow; in the headlock, from behind
   * the partner, the collar arm's forearm lies across the throat with its
   * palm on the far side of the neck, and the other palm cups the back of the
   * head. The collar hand is the
   * dominant one when `hand` is absent (`AutoMovieMotionHumanDominance`). The
   * approach is the farther hand's aimed movement time to a 5 cm grip
   * (McIntosh et al. 2018), so it shortens with skill and varies by seed; the
   * hold is `hold` seconds, varied by the manner, and the release returns the
   * arms. The feet stay planted. With `under` the hips sink over them until
   * the fulcrum stands at the height of the partner's region on it, held
   * through the grip: a throw's entry (tsukuri).
   *
   * Events: each hand's `grip` and `release`, `ready` (both hands closed,
   * decisive) and `relax` (they let go). A knee may cut in from `ready`, any
   * action from `relax`.
   *
   * @param context The occurrence, with the partner, grip and hold bound.
   * @returns The prepared clinch.
   * @throws {Error} Each refusal of
   *   `AutoMovieMotionHumanGrip.on` and `AutoMovieMotionHumanReach.arm` for a
   *   region out of reach, and of `AutoMovieMotionHumanBase.footwork` for a
   *   sink the knees cannot take.
   * @mechanics delegated
   */
  export function clinch(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanClinch.IParams>,
  ): ReturnType<typeof prepareClinch> {
    return prepareClinch(context);
  }

  /**
   * Hold a partner's head in a headlock from behind: the clinch's `headlock`
   * grip, the arm the author names or the dominant one around the neck, its
   * forearm across the throat, and the other palm on the back of the head,
   * held the clinch's default hold (`clinch.hold`) and let go. The performer
   * stands at the partner's back; the row does not walk there.
   *
   * Events: the clinch's.
   *
   * @param context The occurrence, with the partner.
   * @returns The prepared headlock.
   * @throws {Error} Each refusal of `clinch`.
   * @mechanics delegated
   */
  export function headlock(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconStageFightParams["headlock"]
    >,
  ): ReturnType<typeof prepareClinch> {
    return prepareClinch({
      ...context,
      params: { ...context.params, grip: "headlock" },
    });
  }

  /**
   * Restrain a partner: the clinch's hold on the partner, its grip the
   * author's or the clinch's own, kept three seconds (provisional) and let
   * go, a row of `clinch` with `hold` 3.
   *
   * Events: the clinch's.
   *
   * @param context The occurrence, with the partner and the clinch's options.
   * @returns The prepared restraint.
   * @throws {Error} Each refusal of `clinch`.
   * @mechanics delegated
   */
  export function restrain(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconStageFightParams["restrain"]
    >,
  ): ReturnType<typeof prepareClinch> {
    return prepareClinch({
      ...context,
      params: { ...context.params, hold: 3 },
    });
  }

  /**
   * Grab a partner's region with one hand: the palm closed on it in a squeeze
   * (`palm`, `squeeze`, one stroke), held the touch's squeeze dwell unless
   * `hold` is given, and let go: a collar, an arm or the clothing at the
   * shoulder. The receiver's `grabbed` follows it from `ready`.
   *
   * Events: the touch's `ready` (the hand closed, decisive), `strokeStart`,
   * `strokeEnd` and `relax`.
   *
   * @param context The occurrence, with the grabbed region as `target`.
   * @returns The prepared grab.
   * @throws {Error} Each refusal of
   *   `AutoMovieMotionHumanTouch.touch`, such as a region out of the arm's
   *   reach.
   * @mechanics delegated
   */
  export function grab(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconStageFightParams["grab"]
    >,
  ): ReturnType<typeof AutoMovieMotionHumanTouch.touch> {
    return AutoMovieMotionHumanTouch.touch({
      ...context,
      params: {
        ...context.params,
        effector: "palm",
        kind: "squeeze",
        count: 1,
      },
    });
  }

  /**
   * Choke a partner from the front: both palms closed on the two sides of the
   * neck (`target` and `other`) in a squeeze (`palm`, `squeeze`, one stroke),
   * held the touch's squeeze dwell and let go. The receiver's `struggle`
   * brings its hands to the choking forearms.
   *
   * Events: as `grab`.
   *
   * @param context The occurrence, with the neck's two sides as `target` and
   *   `other`.
   * @returns The prepared choke.
   * @throws {Error} Each refusal of
   *   `AutoMovieMotionHumanTouch.touch`.
   * @mechanics delegated
   */
  export function choke(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconStageFightParams["choke"]
    >,
  ): ReturnType<typeof AutoMovieMotionHumanTouch.touch> {
    return AutoMovieMotionHumanTouch.touch({
      ...context,
      params: {
        ...context.params,
        effector: "palm",
        kind: "squeeze",
        count: 1,
      },
    });
  }

  /**
   * Pull a partner's hair: the fingers closed on the crown, a temple or the
   * nape (`fingertips`, `squeeze`, one stroke), held the touch's squeeze
   * dwell and let go. The puller stands as close as for a slap: the row does
   * not close the distance, and a region beyond the arm is refused. The
   * receiver's `grabbed` follows it from `ready`.
   *
   * Events: as `grab`.
   *
   * @param context The occurrence, with the gripped region as `target`.
   * @returns The prepared hair pull.
   * @throws {Error} Each refusal of
   *   `AutoMovieMotionHumanTouch.touch`.
   * @mechanics delegated
   */
  export function hairPull(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconStageFightParams["hairPull"]
    >,
  ): ReturnType<typeof AutoMovieMotionHumanTouch.touch> {
    return AutoMovieMotionHumanTouch.touch({
      ...context,
      params: {
        ...context.params,
        effector: "fingertips",
        kind: "squeeze",
        count: 1,
      },
    });
  }
}
