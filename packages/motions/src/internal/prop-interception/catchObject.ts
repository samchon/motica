import type {
  IAutoMovieMotionHumanActionLaw,
  IAutoMovieMotionHumanCatchObject,
} from "@automovie/interface";

import { CATCH_INTERRUPTS } from "./catch-object/CATCH_INTERRUPTS";

/**
 * Catching an object thrown by another action: the hands meet it where its path
 * enters the reach, give with it, and bring it to the chest.
 *
 * The goal is an interception. The throw's prepared motion carries its launch
 * (`IAutoMovieMotionHumanPrepared.launch`), so the path is known in closed form,
 * drag-free.
 * The catch point is where the path first comes within `CATCH_APPROACH_REACH` arm lengths
 * ahead of the catcher's root along its heading (provisional), and the contact
 * instant the path's time there; a path that never comes so near, or a point
 * the arms cannot reach from the shoulders, is refused. With two hands the
 * palms meet the object side by side on the side it arrives into, thumbs
 * together: the mature two-handed catch, whose palms are adjusted to the
 * flight of the ball (the developmental sequence of two-handed catching;
 * Strohmeyer, Williams and Schaub-George 1991, Res Q Exerc Sport 62:257).
 * Each palm is turned off the object's leading point across its path by the
 * angle at which the palm's half breadth spans the object (sin α = e / r,
 * `HumanHand.halfBreadth`), so each palm's normal opposes the
 * object's velocity as far as the two hands allow and the object moves into
 * both palms at contact, receding from neither. With one hand the palm takes it
 * from behind, facing the way it comes, or with a worn glove (`glove`) the hand
 * turned as that palm would be and moved so the glove's pocket meets it. The
 * fingers start from the turn about the palm's normal (`CATCH_ROLLS`, upward first)
 * the arm holds at the contact with the least strain
 * (`AutoMovieMotionHumanBend.strain`), and the arm planner turns them on about
 * that normal as the wrist's range needs (`IAutoMovieHumanLimbGoal.freedom`,
 * a sphere's). The
 * ball's size is the ball's own (`ball`, `HumanBall`).
 * The hands travel there on minimum-jerk progress over the aimed movement time
 * to an object of its size (McIntosh et al. 2018,
 * `humanTimingAimed`), arriving at contact; the anticipatory
 * `prepare` instant is 100 ms before impact (Lacquaniti and Maioli 1989, J
 * Neurosci 9:134). The hands move with the object before it arrives (velocity
 * matching): the place they meet it slides along its path at the give's
 * starting speed, so they reach it at contact moving as the give starts, never
 * faster than the object. After contact the hands give along the object's
 * velocity by `CATCH_GIVE` over `CATCH_GIVE_TIME`, both read at the catcher's
 * skill and scattered from catch to catch (the issue's 0.05 to 0.15 m, provisional)
 * to rest, at a constant deceleration that spreads the impact evenly over the
 * give unless the object arrives slower than its start, which is `secured`, then carry it to before the sternum and hold it. Events: `reach`,
 * `prepare`, `contact`, `secured`, `held`.
 *
 * The catch may start any time up to that `prepare` instant: with the throw, or
 * later, as when the thrower cuts its own throw at the release to catch what it
 * tossed (a juggle, a rhythmic toss).
 *
 * Not yet: hand closure timed by optical expansion (Savelsbergh et al. 1991), a
 * running catch (McLeod and Dienes 1996), a fumble, the catch against the
 * chest, and a held prop handed from the throw.
 */
export const catchObject: Pick<IAutoMovieMotionHumanActionLaw<IAutoMovieMotionHumanCatchObject.IParams>, "name" | "interrupts" | "overlay"> =
  {
    name: "catchObject",
    interrupts: CATCH_INTERRUPTS,
    overlay: true,
  };
