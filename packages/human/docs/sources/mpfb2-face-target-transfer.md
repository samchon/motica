# MPFB2, face target transfer to a fitted mesh

MakeHuman community. MPFB2 at commit d9648f3257a0b9712281d466245f30d656250154: `src/mpfb/entities/clothes/vertexmatch.py` (367 lines) and `src/mpfb/services/faceservice.py` (1089 lines), read from https://github.com/makehumancommunity/mpfb2 in full for the functions named below.

## Licence

GPL-3. Read as an algorithm only; no code was copied.

## What it says

- `VertexMatch._attempt_extended_face_match` (lines 319-367), the `EXTENDED_FACE` strategy: of the faces in the matched vertex group, take the 20 whose median points lie closest to the vertex (a k-d tree per group), sort them by that distance, and bake the first whose angle between face normal and match vector is under 30 degrees. The angle is set to 0 for every face and a `TODO` leaves the check open, so the closest median wins.
- `_bake_best_verts_match` (lines 100-123) keeps the face's three vertices closest to the matched vertex and hands them to `_legacy_bake` (lines 125-210), MakeHuman 1's weighting: the barycentric weights of the vertex's projection on their plane, plus an offset along the plane's normal.
- `FaceService.interpolate_targets` (lines 342-445) carries each viseme and ARKit face unit shape key onto a fitted mesh: a fitted vertex's shift is `w0 * offset0 + w1 * offset1 + w2 * offset2` over its three base vertices, and only shifts longer than `SIGNIFICANT_SHIFT_MINIMUM` (line 257, `0.0001` base-mesh units, decimetres) are kept. A key with no such shift is not created.

## Used for

`src/internal/face-units/carryHumanFaceUnits.ts` carries each target as `interpolate_targets` does, a bound vertex taking the weighted sum of its sources' shifts, turned by the face's thin-plate spline's affine part ([Bookstein 1989](bookstein-1989-thin-plate-splines.md)), and drops shifts under 1e-5 m, the same minimum in metres.

`EXTENDED_FACE` was tried for the binding and replaced. A person's face lies millimetres off HM08's after the landmarks, where its closest polygon switches between facing surfaces and its corners switch inside a quad, and the carried shifts tore F1's skin. `src/internal/face-units/bindHumanFaceUnits.ts` binds by Renka's modified Shepard weights instead ([Renka 1988](renka-1988-qshep3d.md)).

## Opening landmarks and support

The [HM08 face units](makehuman-face-targets.md) supply opening at the two central rim points and the commissures. In the unregistered mesh the upper centre shifts by (−0.4, 0.2, 0.1) mm, the lower by (−17.4, −34.3, −0.3) mm and the right cheilion by (−10.3, −14.3, −1.2) mm, in Human's forward, up and right axes. These are observations of one authored expression. `prepareHumanLipOpening` reads the fitted target on the recipient's actual rim. It maps the lower central displacement in the sagittal plane to the recipient's incisor displacement by a similarity. The same rotation and scale carry the other landmarks. The assigned centre travel and interpolation between landmarks are geometric assumptions, with no measurement of tissue stiffness.

Blender 4.5.0, [key.cc, key_evaluate_relative](https://github.com/blender/blender/blob/v4.5.0/source/blender/blenkernel/intern/key.cc), GPL-2.0-or-later, inspected as an algorithm. Blender multiplies a relative shape key's influence by its per-vertex group weight. Human derives the group from the receiving surface. A donor cheek shift must decay along the eyelid strip and vanish at the orbital pocket, including seam copies. The eyelid rig still receives its original helper weights. The anatomical partition belongs to Human.
