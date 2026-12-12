import { AutoMovieEngineRomTolerance } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanDefaultProvisional,
} from "@automovie/interface";

import { defaultsNumber } from "../internal/defaults/defaultsNumber";
import { defaultsOverride } from "../internal/defaults/defaultsOverride";
import { defaultsValue } from "../internal/defaults/defaultsValue";

/**
 * The numbers a motion uses when its law states none, such as how long fingers
 * take to open, how far a hand stays from the body, how long a step is, or how
 * late a partner reacts, each with where it comes from.
 *
 * Use it for every value a law would otherwise write as a constant. A law
 * takes a value as a parameter when the scene decides it (a target, a speed
 * the screenplay asks); everything else it reads here, and the authoring
 * owners read their own defaults here too. A tolerance for holding a contact
 * is a default as well (`contact.point`, `contact.turn`, `contact.touch`).
 *
 * Every entry (`ENTRIES`) is cited from a study, derived from the body or a
 * measurement by a named formula, or provisional with the measurement that
 * would settle it named. Each reading (`value`) returns the value and a use
 * record that the reading command puts in its part's `defaults`, so the plan
 * reports every number chosen for it and why. To use another value, an act
 * calls `override` with a citation for it; the override holds for that one
 * occurrence.
 *
 * Skill and seed change nothing here: a default is the same for every
 * performer, scaled only by the body or a load where its entry says so.
 */
export namespace AutoMovieMotionHumanDefaults {
  /**
   * The stature, in metres, at which a body-scaled entry's value is stated:
   * `value` multiplies such an entry by the reading body's stature over this
   * one (provisional, pending the stature of each cited study's own sample).
   */
  export const REFERENCE: number = 1.75;

  /**
   * Every default, one per `IAutoMovieMotionHumanDefault.Key`: its value, its
   * unit, its basis (cited, derived or provisional) and, for a value that
   * depends on the body or a load, how it scales. Read a value through `value`,
   * not from this list, so the reading is scaled, overridden and reported.
   */
  export const ENTRIES: Readonly<
    Record<
      IAutoMovieMotionHumanDefault.Key,
      IAutoMovieMotionHumanDefault.IEntry
    >
  > = byKey([
    entry("contact.point", 0.001, "m", {
      type: "derived",
      formula:
        "the arm planner's solve tolerance, a millimetre (HUMAN_ARM_TRAJECTORY_TOLERANCE)",
      from: [],
    }),
    entry("contact.turn", AutoMovieEngineRomTolerance, "degrees", {
      type: "derived",
      formula:
        "the angle a joint solve resolves to (AutoMovieEngineRomTolerance, HumanArmTrajectoryTerms.TURN)",
      from: [],
    }),
    entry("contact.touch", 1e-6, "m", {
      type: "derived",
      formula:
        "the precision a touch and a palms' closure are read to, a micrometre (HUMAN_ARM_TRAJECTORY_TOUCH)",
      from: [],
    }),
    entry(
      "reach.recourse",
      ["lower", "lean", "turn", "step"],
      "",
      provisional(
        "the order in which people recruit stooping, leaning, turning and stepping for a target beyond arm's reach",
      ),
    ),
    entry(
      "reach.lean",
      45,
      "degrees",
      provisional(
        "the trunk's forward pitch at which a standing reacher steps closer instead of bending further",
      ),
    ),
    entry(
      "reach.redirectDelay",
      0.1,
      "s",
      provisional(
        "the latency of an in-flight reach's correction after its target jumps",
      ),
    ),
    entry("reach.margin", 30, "degrees", {
      type: "cited",
      citation:
        "Morrey et al. 1981, J Bone Joint Surg Am 63:872: daily tasks use elbow flexion from 30 to 130 degrees",
    }),
    entry(
      "clearance.margin",
      0.01,
      "m",
      provisional(
        "the gap a limb keeps from its own body or an obstacle in unhurried everyday motion",
      ),
    ),
    entry(
      "clearance.partner",
      0.02,
      "m",
      provisional(
        "the gap a limb keeps from another person's body when not touching them",
      ),
    ),
    entry(
      "clearance.armSwing",
      40,
      "degrees",
      provisional(
        "the most shoulder abduction a hanging or swinging arm takes to clear the thigh before it no longer reads as the gait's own arm",
      ),
    ),
    entry(
      "handover.overlap",
      0.1,
      "s",
      provisional(
        "the lag from a receiver's grip closing to the giver's grip beginning to open in a hand-over",
      ),
    ),
    entry(
      "handover.hold",
      0.64,
      "s",
      provisional(
        "Doehring et al. 2020 hold at 0.09 kg (0.64 s at 1.8 kg), which would make the hold load-scaled",
      ),
    ),
    entry(
      "give.frequency",
      3,
      "Hz",
      provisional(
        "the natural frequency of a catching arm's compliance after contact",
      ),
    ),
    entry(
      "give.damping",
      0.7,
      "",
      provisional("the damping ratio of a catching arm's compliance after contact"),
    ),
    entry(
      "give.depth",
      0.1,
      "m",
      provisional("how far the hands give with a caught object after contact"),
    ),
    entry("grip.preshapePeak", 0.65, "", {
      type: "cited",
      citation:
        "Jeannerod 1984, J Mot Behav 16(3):235: the grip aperture peaks at 60 to 70 % of the transport; the band's centre",
    }),
    entry(
      "grip.closure",
      0.15,
      "s",
      provisional(
        "the time the fingers take to close on an object after the hand arrives",
      ),
    ),
    entry(
      "grip.open",
      0.2,
      "s",
      provisional("the time the fingers take to open at a release"),
    ),
    entry("grip.load", 0.15, "s", {
      type: "cited",
      citation:
        "Johansson and Westling 1984, Exp Brain Res 56:550: the load phase between contact and lift-off",
    }),
    entry(
      "grip.width.button",
      0.015,
      "m",
      provisional("the width a fingertip press on a push button spans"),
    ),
    entry(
      "grip.width.knob",
      0.04,
      "m",
      provisional("the width a precision grip on a turned knob spans"),
    ),
    entry(
      "grip.width.slider",
      0.02,
      "m",
      provisional("the width a pinch on a slider's handle spans"),
    ),
    entry(
      "grip.width.hinge",
      0.03,
      "m",
      provisional(
        "the width a grip on a hinged part's edge (a door, a lid) spans",
      ),
    ),
    entry("grip.width.body", 0.05, "m", {
      type: "cited",
      citation: "McIntosh et al. 2018: a 5 cm grip taken on a garment or a limb",
    }),
    entry(
      "place.setback",
      0.05,
      "m",
      provisional(
        "the length of a set-down's last straight stretch along its approach",
      ),
    ),
    entry(
      "place.upward",
      45,
      "degrees",
      provisional(
        "the tilt from vertical within which a person sets an item down from above, palm down",
      ),
    ),
    entry(
      "lift.height",
      0.1,
      "m",
      provisional("how high an object is lifted clear of its support before it is carried"),
    ),
    entry(
      "carry.elbow",
      90,
      "degrees",
      provisional("the elbow's flexion when an object is carried in one hand ahead of the body"),
    ),
    entry("brace.thighShare", 1 - (0.5 * 0.108) / 0.245, "", {
      type: "cited",
      citation:
        "Winter 2009, Biomechanics and Motor Control of Human Movement, 4th ed., figure 4.1 (after Drillis and Contini 1966): hand 0.108 and thigh 0.245 of stature, so a palm braced just above the knee (Kingma, Faber and van Dieën 2016, J Biomech 49:881) lies half a hand above it",
    }),
    entry(
      "hang.knee",
      15,
      "degrees",
      provisional("the knee's flexion of an unloaded leg hanging free below its hip"),
    ),
    entry(
      "hang.clearance",
      0.06,
      "m",
      provisional("how far a limb moving between holds on a rigid frame draws back off it at mid-move, a rung's toe clearance"),
    ),
    entry(
      "hang.back",
      0.35,
      "",
      provisional("how far the hip joints hang behind a rigid frame's grip plane, in leg lengths, a pelvis-to-rung distance on a ladder"),
    ),
    entry(
      "ladder.gripDrop",
      0.5,
      "",
      provisional("how far below the shoulders a climber takes a fixed ladder's first rung, in upper arms"),
    ),
    entry(
      "ladder.facing",
      30,
      "degrees",
      provisional("the most a climber's heading may differ from facing a fixed ladder at the approach"),
    ),
    entry(
      "ladder.near",
      0.5,
      "m",
      provisional("the farthest the toes may stand from a fixed ladder's rungs when mounting it"),
    ),
    entry(
      "rope.step",
      0.45,
      "",
      provisional("one hand's move along a rope in a hand-over-hand pull, in arm lengths"),
    ),
    entry(
      "rope.beat",
      0.6,
      "s",
      provisional("the time one hand or foot move on a rope takes, a rope-climb cadence"),
    ),
    entry(
      "rope.lock",
      1.5,
      "",
      provisional("how far below the lower hand a J-hook or S-wrap foot lock holds the rope, in hip heights"),
    ),
    entry(
      "rope.split",
      0.04,
      "m",
      provisional("each locked foot's offset from the rope, the rope between the feet"),
    ),
    entry(
      "rope.hooked",
      1.2,
      "",
      provisional("how far behind the rear hand a monkey crawl hooks its feet over a level rope, in hip heights, a commando-crawl body length"),
    ),
    entry(
      "rope.descent",
      1,
      "m/s",
      provisional("the fastest controlled descent of an upright rope when none is asked"),
    ),
    entry(
      "rope.standOff",
      0.3,
      "m",
      provisional("how far behind the rope a descent's feet land"),
    ),
    entry(
      "rope.stance",
      0.12,
      "m",
      provisional("the half spacing of the feet landing from a rope"),
    ),
    entry(
      "cover.exposure",
      0.12,
      "m",
      provisional("how far a trained quick peek's head crosses past a wall's end, one eye past the corner"),
    ),
    entry(
      "carry.ramp",
      0.4,
      "s",
      provisional("how long a carried load's hold and the lean it needs take to grow in as a carry starts"),
    ),
    entry(
      "carry.rolling",
      0.02,
      "",
      provisional("the rolling resistance coefficient of a pushed cart or stroller on a level floor"),
    ),
    entry(
      "carry.boxWidth",
      0.8,
      "",
      provisional("a box carried in both hands, its width as a share of the shoulders' width, standing for the load's own size"),
    ),
    entry(
      "carry.boxReach",
      1 / 3,
      "",
      provisional("how far before the hips a box carried in both hands is held, in arm lengths"),
    ),
    entry(
      "carry.hipAhead",
      0.2,
      "",
      provisional("how far before the hip joint a child carried on the hip sits, in arm lengths"),
    ),
    entry("cover.hold", 0.33, "s", {
      type: "cited",
      citation:
        "Rayner 1998, Psychol Bull 124:372, table 1: one fixation of scene perception lasts about 330 ms, so a peek's look stays well under a second",
    }),
    entry(
      "cover.offset",
      0.05,
      "m",
      provisional("the gap between the trunk and the wall during a sidle"),
    ),
    entry(
      "cover.sillMargin",
      0.05,
      "m",
      provisional("the gap between the head joint and the sill during a window passage"),
    ),
    entry(
      "cover.crouch",
      0.45,
      "",
      provisional("the greatest drop a half-squat walk carries, as a share of hip height"),
    ),
    entry(
      "cover.pitch",
      30,
      "degrees",
      provisional("the trunk's forward inclination at the deepest window crouch"),
    ),
    entry(
      "cover.creep",
      0.08,
      "",
      provisional("the Froude number of a crouched window passage, from the stock slow creep"),
    ),
    entry(
      "drive.press",
      0.3,
      "s",
      provisional("the time a press on a button or pedal takes"),
    ),
    entry(
      "drive.turn",
      0.5,
      "s",
      provisional("the time a turn of a knob or handle takes"),
    ),
    entry(
      "drive.slide",
      0.5,
      "s",
      provisional("the time a slide of a slider or drawer takes"),
    ),
    entry(
      "drive.swing",
      0.8,
      "s",
      provisional("the time a swing of a hinged part (a door, a lid) takes"),
    ),
    entry(
      "step.length",
      0.41 * REFERENCE,
      "m",
      {
        type: "cited",
        citation:
          "Grieve and Gear 1966, Ergonomics 9:379: a step length of 0.41 times stature",
      },
      { type: "body" },
    ),
    entry(
      "step.firstShare",
      0.5,
      "",
      provisional(
        "the first step's length as a share of a steady step in gait initiation",
      ),
    ),
    entry("step.clearance", 0.015, "m", {
      type: "cited",
      citation:
        "Killeen et al. 2017, Sci Rep 7:1922: a mean minimum toe clearance of 15.0 mm in level walking",
    }),
    entry(
      "stairs.clearance",
      0.05,
      "m",
      provisional(
        "how far above a stair edge a swinging sole passes it; the 20 mm toe clearance is the bound the capture checks",
      ),
    ),
    entry(
      "stairs.edge",
      0.025,
      "m",
      provisional(
        "the least distance along the flight a planted sole's heel and toe keep from a stair edge",
      ),
    ),
    entry(
      "stairs.swingShare",
      0.8,
      "",
      provisional("the share of a stair step the stepping foot swings"),
    ),
    entry(
      "stairs.lean",
      8,
      "degrees",
      provisional(
        "the trunk's forward inclination ascending stairs, more than a walk's (McFadyen and Winter 1988, J Biomech 21:733, give no single angle)",
      ),
    ),
    entry(
      "stairs.settle",
      0.3,
      "",
      provisional(
        "the step periods a stair climb holds both feet on the last tread after arriving",
      ),
    ),
    entry(
      "stairs.start",
      0.05,
      "m",
      provisional(
        "the first nosing's distance ahead of the toes when a flight gives none",
      ),
    ),
    entry(
      "wallRun.stepIn",
      0.45,
      "",
      provisional(
        "how far from a wall's face a wall run's take-off foot plants, in hip heights: a step in, under half a leg",
      ),
    ),
    entry(
      "wallRun.first",
      0.55,
      "",
      provisional(
        "the first wall step's toe height in hip heights: a running step planted about knee high",
      ),
    ),
    entry(
      "wallRun.second",
      1.05,
      "",
      provisional("the lowest a cat hang's toes stand on the face, in hip heights"),
    ),
    entry(
      "wallRun.sole",
      0.03,
      "m",
      provisional(
        "the toe joint's distance off a wall's face: the sole's thickness ahead of the joint",
      ),
    ),
    entry(
      "wallRun.hang",
      0.95,
      "",
      provisional(
        "the toes' depth below the hands gripping a wall's top in a cat hang, in statures: the body near straight along the wall, its arms bent",
      ),
    ),
    entry(
      "wallRun.friction",
      0.8,
      "",
      provisional("the static friction of a shoe sole on a wall: rubber on concrete"),
    ),
    entry(
      "wallRun.beat",
      0.35,
      "s",
      provisional("the seconds of one support change of a running wall step"),
    ),
    entry(
      "wallRun.set",
      0.3,
      "s",
      provisional(
        "the seconds a wall run's opening stance holds both feet where they stand",
      ),
    ),
    entry(
      "balance.margin",
      0.02,
      "m",
      provisional(
        "the least distance a standing person keeps the extrapolated centre of mass inside the base of support",
      ),
    ),
    entry("trunk.share.lumbar", 0.28, "", {
      type: "cited",
      citation:
        "Esola et al. 1996, Spine 21:71: the lumbar share of a forward trunk inclination",
    }),
    entry("trunk.share.thoracic", 0.08, "", {
      type: "cited",
      citation:
        "Esola et al. 1996, Spine 21:71: the thoracic share of a forward trunk inclination",
    }),
    entry(
      "trunk.share.cervical",
      0,
      "",
      provisional("the cervical share of a forward trunk inclination"),
    ),
    entry(
      "trunk.twist.thoracic",
      0.6,
      "",
      provisional(
        "a measured split of the trunk's axial rotation between the thoracic and the lumbar spine",
      ),
    ),
    entry(
      "trunk.twist.lumbar",
      0.4,
      "",
      provisional(
        "a measured split of the trunk's axial rotation between the lumbar and the thoracic spine",
      ),
    ),
    entry("crouch.ankle", 28, "degrees", {
      type: "cited",
      citation:
        "Hyodo, Masuda, Aizawa, Jinno and Morita 2017, Braz J Phys Ther 21:159: ankle dorsiflexion 28 ± 10 degrees in a deep squat at 149 ± 6 degrees of knee flexion",
    }),
    entry(
      "crouch.heel",
      30,
      "degrees",
      provisional("the heel lift about the toes' joint in a heels-up squat"),
    ),
    entry("crouch.anklePeak", 0.88, "", {
      type: "cited",
      citation:
        "Zawadka, Smolka, Skublewska-Paszkowska, Lukasik and Gawda 2020, J Sports Sci Med 19:500, table 2: ankle dorsiflexion peaks at a median 86.75 % (men) and 90.17 % (women) of the squat's descent",
    }),
    entry("crouch.pelvisPeak", 0.66, "", {
      type: "cited",
      citation:
        "Zawadka, Smolka, Skublewska-Paszkowska, Lukasik and Gawda 2020, J Sports Sci Med 19:500, table 2: pelvic tilt peaks at a median 62.33 % (men) and 70.25 % (women) of the squat's descent",
    }),
    entry("gaze.eyeShare", 15, "degrees", {
      type: "cited",
      citation:
        "Freedman 2008, Biol Cybern 98:491: the final eye-in-head eccentricity before the head joins a gaze shift",
    }),
    entry("gaze.headShare", 60, "degrees", {
      type: "cited",
      citation:
        "Bennett, Schenk and Simmons 2002, J Spinal Disord Tech 15:307: 54 to 68 degrees of cervical rotation in daily tasks",
    }),
    entry(
      "gaze.headDown",
      40,
      "degrees",
      provisional("the comfortable cervical flexion a gaze shift down recruits"),
    ),
    entry(
      "gaze.headUp",
      30,
      "degrees",
      provisional("the comfortable cervical extension a gaze shift up recruits"),
    ),
    entry(
      "gaze.trunkYaw",
      40,
      "degrees",
      provisional("the trunk's share of a large gaze shift's yaw on planted feet"),
    ),
    entry("gaze.saccadeBase", 0.021, "s", {
      type: "cited",
      citation:
        "Bahill, Clark and Stark 1975, Math Biosci 24:191: the saccade main sequence's intercept, 21 ms",
    }),
    entry("gaze.saccadeRate", 0.0022, "s/degree", {
      type: "cited",
      citation:
        "Bahill, Clark and Stark 1975, Math Biosci 24:191: the saccade main sequence's slope, 2.2 ms per degree",
    }),
    entry(
      "gaze.turnBase",
      0.15,
      "s",
      provisional(
        "the head's and the trunk's turn time at no amplitude in a gaze shift (after Zangemeister and Stark 1981)",
      ),
    ),
    entry(
      "gaze.turnRate",
      0.004,
      "s/degree",
      provisional(
        "the head's and the trunk's turn time per degree of a gaze shift (after Zangemeister and Stark 1981)",
      ),
    ),
    entry("gaze.cuedLag", 0.0325, "s", {
      type: "cited",
      citation:
        "Zangemeister and Stark 1982, Exp Neurol 77:563 (restated by Hooge, Niehorster, Nyström and Hessels 2024, Behav Res Methods 56:5820): the head and trunk start 25 to 40 ms after the eyes toward an unforeseen target",
    }),
    entry(
      "duck.margin",
      0.05,
      "m",
      provisional("the gap a person keeps below an overhead edge while passing under it"),
    ),
    entry(
      "duck.lead",
      0.2,
      "s",
      provisional(
        "the time a person takes to lower into and rise out of a duck around the instant an overhead edge passes",
      ),
    ),
    entry("trace.velocity", 1.5, "m/s", {
      type: "cited",
      citation:
        "Sarlegna, Przybyla and Sainburg 2009, Neuroscience 164:597, table 1: peak index-fingertip velocity of reaches made as fast and as accurately as possible over 23-29 cm, 1.4-1.5 m/s; the greatest mean is each coordinate's rate limit for a traced hand surface",
    }),
    entry("trace.acceleration", 16.1, "m/s^2", {
      type: "cited",
      citation:
        "Sarlegna, Przybyla and Sainburg 2009, Neuroscience 164:597, table 1: peak index-fingertip acceleration of the same reaches, 13.3-16.1 m/s/s; the greatest mean is each coordinate's acceleration limit for a traced hand surface",
    }),
    entry("press.hold", 0.11625, "s", {
      type: "cited",
      citation:
        "Dhakal, Feit, Kristensson and Oulasvirta 2018, CHI, Observations on Typing from 136 Million Keystrokes, table 3: keypress duration 116.25 ms (SD 23.88), key down to key up",
    }),
    entry(
      "press.hover",
      0.015,
      "m",
      provisional("a fingertip's height above a key between two presses"),
    ),
    entry(
      "press.travel",
      0.004,
      "m",
      provisional("how far a keyboard's key goes down under a press"),
    ),
    entry(
      "press.string",
      0.002,
      "m",
      provisional(
        "the height of a fretted instrument's string over the fret a fingertip presses it down to, measured on set-up instruments at the low frets",
      ),
    ),
    entry("repeat.speed", 2 * 0.14 * 2.1, "m/s", {
      type: "cited",
      citation:
        "Starke and Baber 2017, experiment 5: real sawing at two excursions of 14.0 cm per cycle at 2.10 Hz",
    }),
    entry(
      "wipe.count",
      3,
      "",
      provisional("the typical number of circles to clean one patch by hand"),
    ),
    entry(
      "wipe.radiusShare",
      0.25,
      "",
      provisional("the radius of a wiping circle divided by forearm length"),
    ),
    entry(
      "stretch.enter",
      1.5,
      "s",
      provisional("the seconds a static stretch takes to reach, or leave, the end of its range"),
    ),
    entry("stretch.hold", 30, "s", {
      type: "cited",
      citation:
        "Bandy, Irion and Briggler 1997, Phys Ther 77:1090: a 30 s static stretch is as effective as 60 s",
    }),
    entry(
      "stretch.mild",
      0.5,
      "",
      provisional("the share of a joint's range a gentle static stretch uses"),
    ),
    entry(
      "stretch.moderate",
      0.9,
      "",
      provisional(
        "the share of a joint's range a working static stretch uses, to the point of tightness",
      ),
    ),
    entry(
      "stretch.overheadShoulder",
      170,
      "degrees",
      provisional("the shoulder flexion of arms raised overhead in a standing side bend"),
    ),
    entry(
      "stretch.overheadElbow",
      15,
      "degrees",
      provisional("the elbow flexion of arms extended overhead in a standing side bend"),
    ),
    entry(
      "selfAction.yawn",
      6,
      "s",
      provisional(
        "the whole duration of a yawn and the stretch it comes with (Provine 1986, Ethology 72:109; unverified)",
      ),
    ),
    entry(
      "selfAction.yawnRise",
      0.25,
      "",
      provisional(
        "the share of a yawn's stretch its arms take to rise overhead, and again to come down",
      ),
    ),
    entry(
      "handstand.entry",
      1.5,
      "s",
      provisional("the seconds a kick-up into a handstand, or the step-down out of it, takes"),
    ),
    entry(
      "handstand.fold",
      120,
      "degrees",
      provisional(
        "the trunk's pitch over the hands as they reach the floor before a handstand's kick-up",
      ),
    ),
    entry("turn.headLead", 25, "degrees", {
      type: "cited",
      citation:
        "Imai, Moore, Raphan and Cohen 2001, Exp Brain Res 136(1):1: in a turn the head's yaw leads the body's change of heading by up to about 25 degrees, and the trunk does not lead it",
    }),
    entry(
      "dance.carriageShoulder",
      50,
      "degrees",
      provisional(
        "the shoulder flexion of a dancer's free arms carried rounded before the waist through a turn, measured by motion capture of turns on the spot",
      ),
    ),
    entry(
      "dance.carriageAbduction",
      20,
      "degrees",
      provisional(
        "the shoulder abduction of a dancer's free arms carried rounded before the waist through a turn, measured by motion capture of turns on the spot",
      ),
    ),
    entry(
      "dance.carriageElbow",
      45,
      "degrees",
      provisional(
        "the elbow flexion of a dancer's free arms carried rounded before the waist through a turn, measured by motion capture of turns on the spot",
      ),
    ),
    entry(
      "ride.leanShare",
      0.5,
      "",
      provisional(
        "the fraction of the inverted-pendulum lean angle seated passengers and riders show under a carrier's longitudinal acceleration, measured by trunk inclination against acceleration in a moving vehicle or on a horse",
      ),
    ),
    entry("compress.limit", 1 / 3, "", {
      type: "cited",
      citation:
        "AHA 2020 pediatric BLS (Topjian et al., Circulation 142:S469): compress at least one third of the anteroposterior chest diameter, the chest wall's yield as a share of the chest's depth",
    }),
    entry(
      "weapon.tail",
      0.1,
      "s",
      provisional(
        "the time a striking surface keeps travelling through its target after contact before the stop settles, measured on struck targets",
      ),
    ),
    entry("weapon.dwell", 0.015, "s", {
      type: "cited",
      citation:
        "Pędzich, Mastalerz and Urbanik 2006, Acta Bioeng Biomech 8(1):83; Gavagan and Sayers 2017, PLoS ONE 12(8):e0182645: measured kicks and punches stay in contact for 10 to 20 ms, taken at its middle",
    }),
    entry(
      "clinch.hold",
      2,
      "s",
      provisional(
        "the seconds a clinch grip is held once both hands have closed; no study of a grip's duration was read",
      ),
    ),
    entry("strike.impactSpeed.arm", 0.78, "", {
      type: "cited",
      citation:
        "Liu, Zhu, Chen, Deng, Ma and Zhao 2022, Front Physiol 13:1015154: elite boxers' lead straight lands at 5.557 of a 7.162 m/s peak (juniors 4.874 of 6.317, 0.772)",
    }),
    entry("strike.impactSpeed.leg", 0.55, "", {
      type: "cited",
      citation:
        "Gavagan and Sayers 2017, PLoS ONE 12(8):e0182645, table 2: the roundhouse kick's foot lands at 7.22 of a 13.24 m/s peak",
    }),
    entry(
      "step.stanceShare",
      0.5,
      "",
      provisional(
        "the share of a fighting stance's length a half-stance step-in covers, measured in striking footwork",
      ),
    ),
    entry(
      "step.period",
      0.35,
      "s",
      provisional(
        "the period of a fighter's footwork steps, read from the 2 to 3.5 steps a second of ring footwork, and how it scales with the body (dynamic similarity would scale a period by the root of stature, which the defaults' linear body scaling cannot state)",
      ),
    ),
    entry(
      "secondary.frequency",
      2,
      "Hz",
      provisional("the natural frequency of a hanging attachment's swing"),
    ),
    entry(
      "secondary.damping",
      0.3,
      "",
      provisional("the damping ratio of a hanging attachment's swing"),
    ),
    entry(
      "cut.reflex",
      0.08,
      "s",
      provisional(
        "the blend of a cut a blow forces, overriding what the body was doing",
      ),
    ),
    entry(
      "cut.quick",
      0.1,
      "s",
      provisional("the blend of a cut into a defence"),
    ),
    entry(
      "cut.smooth",
      0.15,
      "s",
      provisional("the blend of a voluntary cut from one gesture into another"),
    ),
    entry(
      "cut.deliberate",
      0.3,
      "s",
      provisional(
        "the blend of a cut that changes the whole body's action (sitting down, standing up, setting off, putting a task down)",
      ),
    ),
  ]);

  /**
   * Read one default for this performer and occurrence: the number to use and
   * the record that reports it.
   *
   * Call it wherever a law or a command needs a number the scene does not
   * give, and put the returned `use` in the part the command returns
   * (`IAutoMovieMotionHumanPreparedPart.defaults`); a value read and not
   * reported leaves the plan's defaults report incomplete. The value is:
   *
   * - the act's override, where `override` declared one for this key in this
   *   occurrence, reported as cited by the override's citation;
   * - else, for a body-scaled entry (such as `step.length`), the entry's value
   *   times the body's stature over `REFERENCE`, reported as derived;
   * - else, for a load-scaled entry, linear in `load` (kilograms) between the
   *   entry's two measured masses and clamped at both, reported as derived;
   * - else the entry's value as stated, with its own basis.
   *
   * A value is in the entry's unit (`IAutoMovieMotionHumanDefault.Unit`):
   * metres, seconds, degrees, hertz or kilograms, or none for a share or a
   * ratio; `reach.recourse` reads a list of recourses instead of a number.
   * Nothing is refused, and skill and seed change nothing.
   *
   * @param context The occurrence's context: its body scales body-scaled
   *   entries, and it holds the overrides `override` declared.
   * @param props `key`, the default to read; `load`, a load's mass in
   *   kilograms, read only by a load-scaled entry (its lighter measured mass
   *   when absent).
   * @returns `value`, the number (or list) to use, and `use`, the record to put
   *   in the part's `defaults`: the key, the value, its unit, its basis and
   *   whether an override supplied it.
   */
  export function value(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanDefault.IValue,
  ): IAutoMovieMotionHumanDefault.IValued {
    return defaultsValue(context, props);
  }

  /**
   * A numeric default for this occurrence, read as `value` reads it: every key
   * but the recourse ladder, whose value is a list.
   *
   * @param context The occurrence's context, as `value` takes it.
   * @param props The key and, for a load-scaled entry, the load's mass.
   * @returns The number to use and the use to report.
   * @throws {Error} `parameter` (axis `key`) for a key
   *   whose value is not a number (`reach.recourse`).
   */
  export function number(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanDefault.IValue,
  ): IAutoMovieMotionHumanDefault.INumbered {
    return defaultsNumber(context, props);
  }

  /**
   * Replace defaults for one occurrence of an act, each with the study or
   * measurement that justifies the new value.
   *
   * Use it when a law's motion is measured to differ from the shared default
   * (a sport's own catch timing, a heavy object's slower lift); a value the
   * scene decides belongs in the law's parameters instead. Call it first in
   * the law's `plan` and pass the admitted part beneath the commands that read
   * the keys it overrides (`AutoMovieMotionHumanAuthoring.over`): every
   * `value` reading of an overridden key on that context returns the
   * override, and other contexts keep the entries. Add the returned part to
   * the act's parts too, so the report lists each override.
   *
   * @param context The occurrence's context.
   * @param props `overrides`, each a `key`, the `value` in that key's unit
   *   (its entry's `unit`), and a `citation` (author, year and table or
   *   figure) that must not be empty; each key at most once.
   * @returns The part with its cited uses, or all invalid arm swing caps,
   *   missing citations and repeated keys in input order.
   */
  export function override(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanDefault.IOverrides,
  ): ReturnType<typeof defaultsOverride> {
    return defaultsOverride(context, props);
  }
}

/**
 * The entries by their keys: the one scan of the list, where it is written.
 */
function byKey(
  entries: readonly IAutoMovieMotionHumanDefault.IEntry[],
): Readonly<
  Record<IAutoMovieMotionHumanDefault.Key, IAutoMovieMotionHumanDefault.IEntry>
> {
  const record: Partial<
    Record<IAutoMovieMotionHumanDefault.Key, IAutoMovieMotionHumanDefault.IEntry>
  > = {};
  for (const item of entries) record[item.key] = item;
  return record as Readonly<
    Record<
      IAutoMovieMotionHumanDefault.Key,
      IAutoMovieMotionHumanDefault.IEntry
    >
  >;
}

/**
 * One entry.
 */
function entry(
  key: IAutoMovieMotionHumanDefault.Key,
  value: IAutoMovieMotionHumanDefault.Value,
  unit: IAutoMovieMotionHumanDefault.Unit,
  source: IAutoMovieMotionHumanDefault.ISource,
  scaling?: IAutoMovieMotionHumanDefault.IScaling,
): IAutoMovieMotionHumanDefault.IEntry {
  return {
    key,
    value,
    unit,
    source,
    ...(scaling === undefined ? {} : { scaling }),
  };
}

/**
 * A provisional source naming its missing measurement.
 */
function provisional(missing: string): IAutoMovieMotionHumanDefaultProvisional {
  return { type: "provisional", missing };
}
