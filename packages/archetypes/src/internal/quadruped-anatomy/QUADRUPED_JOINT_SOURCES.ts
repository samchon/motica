import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { IQuadrupedJointSource } from "./IQuadrupedJointSource";
import { QUADRUPED_CAUDAL_LIMIT } from "./QUADRUPED_CAUDAL_LIMIT";

/**
 * The measured degrees of freedom each quadruped bar's joint takes its range
 * from: DeepMind's dm_control dog (`dm_control/suite/dog.xml`, Apache-2.0), the
 * one open quadruped rig that declares a range on every joint, with its axes
 * read per side in the dog's frame at its zero pose (no body of that model is
 * turned there, so each joint's axis is its world axis). Each range is an
 * offset from that zero pose; `prepareQuadrupedJointLimit` moves it to the
 * rig's rest.
 *
 * The dog's limb joints map one to one: the hip onto the femur, the knee onto
 * the tibia, the ankle onto the hind cannon, the toe onto the hind pastern,
 * the scapula onto the shoulder blade, the shoulder onto the humerus, the
 * elbow onto the radius, the wrist onto the fore cannon and the finger onto
 * the fore pastern; the atlas onto the head and the mandible onto the jaw.
 * The coarse spine carries a chain of the dog's vertebral joints in one joint,
 * so it takes the chain's total: the hindquarters the four extending, four
 * bending and three twisting lumbar joints, the neck the cervical ones, and
 * each caudal bar an equal share of the eleven extending and ten bending
 * caudal joints. The cervical and caudal bend and twist axes turn along their
 * chain, so those symmetric ranges name the bar's own axis.
 *
 * The trunk is the rig's root, and the lip and the ears have no measured
 * joint: those are null.
 */
export const QUADRUPED_JOINT_SOURCES: Readonly<
  Record<AutoMovieArchetypeQuadrupedBody.Bone, readonly IQuadrupedJointSource[] | null>
> = (() => {
  // The dog's left, about which its sagittal joints flex and extend.
  const LEFT = { x: 0, y: 1, z: 0 } as const;
  const tail: readonly IQuadrupedJointSource[] = [
    {
      axis: LEFT,
      range: [-QUADRUPED_CAUDAL_LIMIT, QUADRUPED_CAUDAL_LIMIT],
      count: 1,
    },
    {
      axis: "abduction",
      range: [-15, 15],
      count: 10 / AutoMovieArchetypeQuadrupedBody.TAIL.length,
    },
  ];
  const knee: readonly IQuadrupedJointSource[] = [
    { axis: { x: 0, y: -1, z: 0 }, range: [-120, 10], count: 1 },
  ];
  const ankle: readonly IQuadrupedJointSource[] = [
    { axis: LEFT, range: [-100, 20], count: 1 },
  ];
  const toe: readonly IQuadrupedJointSource[] = [
    { axis: LEFT, range: [-15, 70], count: 1 },
  ];
  const wrist: readonly IQuadrupedJointSource[] = [
    { axis: { x: 0, y: -1, z: 0 }, range: [-110, 10], count: 1 },
  ];
  return {
    trunk: null,
    hindquarters: [
      { axis: LEFT, range: [-24.5, 24.5], count: 4 },
      { axis: { x: 0, y: 0, z: 1 }, range: [-21, 21], count: 4 },
      { axis: { x: 1, y: 0, z: 0 }, range: [-16.333, 16.333], count: 3 },
    ],
    neck: [
      { axis: LEFT, range: [-17.5, 61.25], count: 4 },
      { axis: "abduction", range: [-35, 35], count: 4 },
      { axis: "twist", range: [-23.333, 23.333], count: 3 },
    ],
    head: [{ axis: { x: 0, y: -1, z: 0 }, range: [-15, 30], count: 1 }],
    jaw: [{ axis: LEFT, range: [-15, 20], count: 1 }],
    lip: null,
    leftEar: null,
    rightEar: null,
    tail,
    tailMiddle: tail,
    tailTip: tail,
    leftForeScapula: [
      { axis: { x: 0, y: 0, z: 1 }, range: [-15, 35], count: 1 },
      { axis: { x: 1, y: 0, z: 0 }, range: [-15, 20], count: 1 },
      { axis: { x: 0.3, y: 1, z: 0 }, range: [-30, 30], count: 1 },
    ],
    rightForeScapula: [
      { axis: { x: 0, y: 0, z: -1 }, range: [-15, 35], count: 1 },
      { axis: { x: -1, y: 0, z: 0 }, range: [-15, 20], count: 1 },
      { axis: { x: -0.3, y: 1, z: 0 }, range: [-30, 30], count: 1 },
    ],
    leftForeHumerus: [
      { axis: { x: -1, y: 0, z: 1 }, range: [-30, 15], count: 1 },
      { axis: LEFT, range: [-40, 60], count: 1 },
    ],
    rightForeHumerus: [
      { axis: { x: 1, y: 0, z: -1 }, range: [-30, 15], count: 1 },
      { axis: LEFT, range: [-40, 60], count: 1 },
    ],
    leftForeRadius: [
      { axis: { x: 0, y: 1, z: 0.2 }, range: [-100, 30], count: 1 },
    ],
    rightForeRadius: [
      { axis: { x: 0, y: 1, z: -0.2 }, range: [-100, 30], count: 1 },
    ],
    leftForeCannon: wrist,
    rightForeCannon: wrist,
    leftForePastern: [
      { axis: { x: 0, y: 1, z: 0.2 }, range: [-15, 100], count: 1 },
    ],
    rightForePastern: [
      { axis: { x: 0, y: 1, z: -0.2 }, range: [-15, 100], count: 1 },
    ],
    leftHindFemur: [
      { axis: { x: 0, y: 0, z: 1 }, range: [-20, 20], count: 1 },
      { axis: { x: 1, y: 0, z: 0 }, range: [-30, 90], count: 1 },
      { axis: LEFT, range: [-130, 60], count: 1 },
    ],
    rightHindFemur: [
      { axis: { x: 0, y: 0, z: -1 }, range: [-20, 20], count: 1 },
      { axis: { x: -1, y: 0, z: 0 }, range: [-30, 90], count: 1 },
      { axis: LEFT, range: [-130, 60], count: 1 },
    ],
    leftHindTibia: knee,
    rightHindTibia: knee,
    leftHindCannon: ankle,
    rightHindCannon: ankle,
    leftHindPastern: toe,
    rightHindPastern: toe,
  };
})();
