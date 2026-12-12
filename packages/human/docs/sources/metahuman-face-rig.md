# MetaHuman face rig, measured values for the face joints

Epic Games, Unreal Engine 5.8 MetaHuman plugin, `MetaHumanCoreTechLib/Content/ArchetypeDNA/SKM_Face.dna`, the archetype face rig every MetaHuman's controls drive, and `MetaHumanCharacter/Content/Face/ARKit/PA_MetaHuman_ARKit_Mapping.uasset`, the ARKit channels' control weights. Epic's DNA Calibration repository ([8297ff1](https://github.com/EpicGames/MetaHuman-DNA-Calibration/tree/8297ff1bd6f1692a6e221aa8395a66486e5a53c9)) documents the DNA layers.

## Licence

The DNA and the plugin's assets fall under the Unreal Engine EULA and Epic's DNA Calibration licence. They are read and evaluated locally, with a port of RigLogic 4, as a measurement and the visual reference. No DNA, mesh, evaluation, capture or recovered curve enters the repository. Only the parameterized laws below, each citing the control and joint it was measured on, do.

## Protocol

The rig is evaluated with the raw `CTRL_expressions.*` controls an ARKit channel sets at weight 1, with its neck solver and pose-space drivers, and its joint groups summed as Euler rows and converted to one quaternion per joint, as RigLogic does. Places are read in the AutoMovie frame (+X forward, +Y up, +Z the person's right) from the midpoint of the eyes' globe centres (`FACIAL_L_Eye`, `FACIAL_R_Eye`). Grade: measured on one rig.

## Laws and the open-source logic they parameterize

A MetaHuman value only parameterizes a logic an open source states. The logic comes from MPFB2's default rig (`rig.default.json` and `weights.default.json` at [d9648f3](https://github.com/makehumancommunity/mpfb2/tree/d9648f3257a0b9712281d466245f30d656250154), CC0), MakeHuman's face targets ([makehuman-face-targets.md](makehuman-face-targets.md), CC0) and published anatomy.

| Law | Logic | MetaHuman values |
| --- | --- | --- |
| `HUMAN_JAW_METAHUMAN` | MPFB2's `jaw` bone is one hinge under `head`. `faceunits01`'s `jawOpen` turns HM08's lower teeth 20.7 degrees about one centre, 19 mm below and 10 mm in front of the `jaw` bone's head, the condyle. Its `jawForward`, `jawLeft` and `jawRight` slide them 8.4, 7.9 and 7.9 mm (Horn's fit of the lower teeth, [horn-1987-absolute-orientation.md](horn-1987-absolute-orientation.md)). Mehl 2025 places the centre of rotation of an opening below the condyle ([mehl-2025-jaw-centre-of-rotation.md](mehl-2025-jaw-centre-of-rotation.md)). | `FACIAL_C_Jaw` from the eyes and the lower incisors' edge (`pt_tooth_lower`); its turn and slide under `jawOpen` (22.2 degrees, 4.0 mm forward and 2.7 mm down), `jawLeft` and `jawFwd`. The hinge's centre is the fixed point of `jawOpen`'s turn and slide; each channel's turn about it and the slide it leaves come from the same values. |
| `HUMAN_EYE_TURN` | VRM 1.0's `lookAt` of type `bone` turns each eye by its range outputs per gaze direction, and Listing's law keeps an eye's torsion near zero (Helmholtz 1867), so an eye turns by flexion and twist alone. | The left eye's turn relative to its rest at `eyeLookDownL`, `eyeLookUpL`, `eyeLookLeftL` and `eyeLookRightL` at one: 39.89 degrees down, 29.74 up, 42.35 out and 37.59 in. |
| `HUMAN_LID_LAW` | MPFB2's `orbicularis03` and `orbicularis04` take the upper and lower lids' share of `head`'s weight. RigLogic moves each joint by its controls' rows. Pose space deformation (Lewis, Cordner and Fong 2000, SIGGRAPH) carries what a joint's turn leaves. | `FACIAL_L_EyelidUpperA` and `FACIAL_L_EyelidLowerA`, with the right ones mirrored, turn about the globe centre. Their rows at `CTRL_L_eye_blink`, the upper lid raised (`eyeWide`) and `CTRL_L_eye_squintInner` (`eyeSquint`) are decomposed on the eye's clinical axes. The blink's closing sum, 42.62 degrees, is where the margins meet, 5.31 mm below the pupil centre. Each lid's follow share is its angle over the eye's at each `eyeLook*` extreme, per sign. |
| `HUMAN_TONGUE_METAHUMAN` | RigLogic moves each joint by the sum of its controls' joint rows at their weights (DNA Calibration `BehaviorReader.h`, the joint groups), and linear blend skinning weighs each vertex on the joints its weights name. | The eleven tongue joints under `FACIAL_C_TeethLower`: their places in tongue coordinates (station along the tip's 51.1 mm to the furthest-back skinned point, lateral and vertical shares of the section), their rest turns about +Z (30, 0, -15 and -20 degrees down the chain), the separable means of the tongue's weights by tenth of station and eighth of phase, and the rows of the seventeen `CTRL_expressions.tongue*` controls. ARKit `TongueOut` sets `tongueOut` 0.769, `tongueDown` 0.826 and `tongueWide` 0.628. |

## Use

`deriveHumanJawRig` carries MetaHuman's head onto a Human's by the similarity of the eyes' midpoint and the lower incisors' edge, then places the jaw joint and the channels' motions as the table states. On F1 the joint stands 14.2 mm below the condyle, which MPFB2's `jaw` head carries through the face's thin-plate spline. `faceunits01`'s own centre stands 18.8 mm below it, and Mehl's adults stand 19.8 to 44.8 mm below theirs at full opening. MetaHuman's `jawOpen` opens 22 degrees, about half of a full opening. The joint's turn carries the lower teeth, and the targets carry the slides and the skin's shape beyond the turn.

`deriveHumanTongueRig` places a helper per tongue joint in the Human's resting tongue sections at the joint's tongue coordinates, turns its rest frame by the joint's and the head's turn, and moves it by the joint's rows, each slide scaled by the tongue's length over MetaHuman's 45.05 mm in `HUMAN_MOUTH_PRIOR_TONGUE`'s definition. The tongue pose fields answer the archetype's controls:

| Field | 1 | -1 |
| --- | --- | --- |
| `protrusion` | `tongueOut` | `tongueIn` |
| `height` | `tongueUp` | `tongueDown` |
| `lateral` | `tongueLeft` | `tongueRight` |
| `tipElevation` | `tongueTipUp` | `tongueTipDown` |
| `tipLateral` | `tongueTipLeft` | `tongueTipRight` |
| `curl` | `tongueBendUp` (Ada's `tongueRollUp`) | `tongueBendDown` |
| `roll` | `tongueTwistLeft` (Ada's `tongueRollLeft`) | `tongueTwistRight` |
| `width` | `tongueWide` | `tongueNarrow` |
| `press` | `tonguePress` | none |

`tongueRoll`, `tongueThick` and `tongueThin` have no field.

`deriveHumanLidRig` places each lid's helper at its eye's rest under `head`, so it turns about the globe centre. It reads the margins on the skin in one-millimetre columns across the fissure and takes their angle apart over the pupil as the contact the lids close to. It scales MetaHuman's rows by that contact over MetaHuman's 42.62 degrees, and the slides by the globe's diameter over 24 mm. Each column's lid shares are scaled so its margins meet as the closing turns reach the contact. `prepareHumanLidTargets` keeps each lid vertex within a lid's thickness of the globe at its rest clearance off the globe as the lids and the eye turn. It stores this as correctives keyed on the lids' and the eyes' angles. The carried lid and gaze targets keep only the face beyond the lids.

## Limits

One rig, the archetype: the identity of any one MetaHuman, Ada's included, is not measured. The archetype's two sides differ by 0.56 mm in `jawOpen`'s slide. The law drops that difference, because a Human's sides are mirror images. The tongue's laws are the mean of its left and mirrored right joints and rows, and ARKit `TongueOut`'s `tongueRight` 0.07 is dropped for the same reason.
