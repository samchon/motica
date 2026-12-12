# Sources behind the pose pass's face keypoints (render-perf, #3542)

COCO-18 has five face keypoints (nose, eyes, ears). The humanoid rig names eye bones on some figures and no nose or ear bone on any. `derivePoseCoco18Pose` places them in a head frame from proportions measured on a CC0 body.

| Source | What it gave | How adapted |
| --- | --- | --- |
| MakeHuman `a8bc2d54` (`D:/github/contributions/makehuman`, assets CC0 1.0 per `LICENSE.ASSETS.md`): `makehuman/data/3dobjs/base.obj`, joint vertex groups from `makehuman/data/rigs/default.mhskel`, `makehuman/data/targets/ears/l-ear-scale-incr.target` | Eye joints at (±0.30775, 7.28415, 1.24535) dm, head joint (0, 6.97495, 0.16075), upper-arm heads (±1.67713, 5.24580, 0.14605), nose tip at pronasale vertex 297 (0, 6.9090, 1.6807), and the left ear as the centroid of the 508 vertices the ear target moves (0.71758, 7.12353, 0.54351). +Y up, +Z forward, +X left. | Offsets projected onto the head frame (up 0.49° forward of +Y there) and divided by the eye spacing 0.6155 dm: `POSE_COCO18_FACE`. The spacing itself scales with the head joint's distance from the shoulders' midpoint (0.35594) when a figure has no eye bones. |

The head frame (`derivePoseCoco18Pose.ts`):

- `up` runs from the shoulders' midpoint to the head joint.
- `side` points toward the figure's left. It comes from the eye bones when present, else from the shoulders, and is made perpendicular to `up`.
- `forward` is the gaze (eye midpoint minus head, perpendicular to `up`) when the eyes give one, else `side × up` times the figure's handedness. A body's left, up and forward are right-handed (figures face +Z with their left at +X), and a reflection M sends `side × up` to −M·(`side × up`), so a figure whose head is placed by a negative-determinant transform takes handedness −1.

Because every keypoint is built from the figure's own joints, the face turns, moves and mirrors with the body. Unit tests check rotation and translation equivariance and a floor mirror, with and without eye bones.

No license-compatible code was ported. MakeHuman's code is AGPL, so only measurements of its CC0 mesh are used.
