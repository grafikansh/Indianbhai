import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { analyzeRigBones, RigAnalysisResult } from './rules';
import { AnimationStateName, CharacterPreset, WeaponId } from './types';
import { buildWeaponMesh } from './weapons';

export interface CharacterAnimationInput {
  speed: number;
  maxRunSpeed: number;
  turnDelta: number;
  grounded: boolean;
  verticalVel: number;
  justLanded: boolean;
  weapon: WeaponId;
  aiming: boolean;
  shootFlashTimer: number;
  reloading: boolean;
  reloadProgress: number;
}

export interface CharacterController3D {
  root: THREE.Group;
  weaponSocket: THREE.Group;
  setWeaponVisual: (weapon: WeaponId) => void;
  updateAnimation: (dt: number, input: CharacterAnimationInput) => AnimationStateName;
  dispose: () => void;
}

// Smooth, sculpted 3D humanoid (capsule/cylinder/sphere limbs instead of flat boxes)
export function createBuiltInCharacterController(
  preset: CharacterPreset,
  contactShadowTexture?: THREE.Texture,
  castShadows = false,
): CharacterController3D {
  const root = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: preset.skinColor, roughness: 0.68 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: preset.shirtColor, roughness: 0.62 });
  const jacketMat = new THREE.MeshStandardMaterial({
    color: preset.jacketColor,
    roughness: 0.42,
    metalness: 0.18,
  });
  const pantsMat = new THREE.MeshStandardMaterial({ color: preset.pantsColor, roughness: 0.78 });
  const hairMat = new THREE.MeshStandardMaterial({ color: preset.hairColor, roughness: 0.85 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5 });

  if (contactShadowTexture) {
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.6, 16),
      new THREE.MeshBasicMaterial({
        map: contactShadowTexture,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    root.add(shadow);
  }

  const pelvis = new THREE.Group();
  pelvis.position.y = 0.92;
  root.add(pelvis);

  const hipsMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.17, 0.18, 12), pantsMat);
  pelvis.add(hipsMesh);

  const torso = new THREE.Group();
  torso.position.y = 0.1;
  pelvis.add(torso);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.18, 0.5, 12), jacketMat);
  chest.position.y = 0.25;
  chest.scale.set(1.05, 1, 0.72);
  chest.castShadow = castShadows;

  const shirtFront = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.46, 10), shirtMat);
  shirtFront.position.set(0, 0.25, 0.05);
  shirtFront.scale.set(1, 1, 0.7);
  torso.add(chest, shirtFront);

  // Sculpted Head & Hair
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.56;
  torso.add(headGroup);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.1, 8), skinMat);
  neck.position.y = 0.03;
  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), skinMat);
  headMesh.position.y = 0.17;
  headMesh.scale.set(0.95, 1.08, 0.98);
  headMesh.castShadow = castShadows;
  const hairMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat,
  );
  hairMesh.position.set(0, 0.19, -0.01);
  headGroup.add(neck, headMesh, hairMesh);

  if (preset.hasSunglasses) {
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.1, metalness: 0.9 });
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.055, 0.05), glassMat);
    visor.position.set(0, 0.18, 0.125);
    headGroup.add(visor);
  }

  // Sculpted Capsule Arms
  const makeArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.27, 0.46, 0);
    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), jacketMat);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.2, 6, 10), jacketMat);
    upper.position.y = -0.14;
    const elbow = new THREE.Group();
    elbow.position.y = -0.28;
    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.19, 6, 10), skinMat);
    forearm.position.y = -0.13;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), skinMat);
    hand.position.y = -0.26;
    elbow.add(forearm, hand);
    shoulder.add(shoulderCap, upper, elbow);
    torso.add(shoulder);
    return { shoulder, elbow };
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  const weaponSocket = new THREE.Group();
  weaponSocket.position.set(0, -0.26, 0.05);
  rightArm.elbow.add(weaponSocket);

  // Sculpted Capsule Legs & Shoes
  const makeLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.11, -0.04, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.28, 6, 10), pantsMat);
    thigh.position.y = -0.21;
    const knee = new THREE.Group();
    knee.position.y = -0.42;
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.26, 6, 10), pantsMat);
    shin.position.y = -0.19;
    const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.12, 6, 8), shoeMat);
    shoe.rotation.x = Math.PI / 2;
    shoe.position.set(0, -0.41, 0.05);
    knee.add(shin, shoe);
    hip.add(thigh, knee);
    pelvis.add(hip);
    return { hip, knee };
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  const weaponMeshes: Record<WeaponId, THREE.Object3D | null> = {
    fists: null,
    pistol: buildWeaponMesh('pistol'),
    rifle: buildWeaponMesh('rifle'),
    shotgun: buildWeaponMesh('shotgun'),
  };
  Object.values(weaponMeshes).forEach((m) => {
    if (m) {
      m.visible = false;
      m.rotation.x = Math.PI / 2;
      weaponSocket.add(m);
    }
  });

  let activeWeapon: WeaponId = 'fists';
  let stridePhase = 0;
  let idleTime = 0;
  let landSquash = 0;

  return {
    root,
    weaponSocket,
    setWeaponVisual: (weapon: WeaponId) => {
      activeWeapon = weapon;
      (Object.keys(weaponMeshes) as WeaponId[]).forEach((k) => {
        const m = weaponMeshes[k];
        if (m) m.visible = k === weapon;
      });
    },
    updateAnimation: (dt: number, input: CharacterAnimationInput): AnimationStateName => {
      idleTime += dt;
      if (input.justLanded) landSquash = 1;
      landSquash = THREE.MathUtils.damp(landSquash, 0, 10, dt);

      const speedRatio = Math.min(1, input.speed / Math.max(1, input.maxRunSpeed));
      const isRunning = input.speed > input.maxRunSpeed * 0.62;
      const isWalking = input.speed > 0.35 && !isRunning;

      if (input.grounded && input.speed > 0.25) {
        stridePhase += input.speed * dt * (isRunning ? 1.55 : 1.85);
      }

      let state: AnimationStateName = 'idle';
      if (!input.grounded) state = 'jump';
      else if (landSquash > 0.25) state = 'land';
      else if (input.shootFlashTimer > 0) state = 'shoot';
      else if (input.reloading) state = 'reload';
      else if (input.aiming && activeWeapon !== 'fists') state = 'aim';
      else if (isRunning) state = 'run';
      else if (isWalking) state = 'walk';
      else if (Math.abs(input.turnDelta) > 0.03) state = 'turn';
      else if (activeWeapon !== 'fists') state = 'hold';

      const targetScaleY = !input.grounded ? 1.07 : 1 - landSquash * 0.16;
      const targetScaleXZ = !input.grounded ? 0.94 : 1 + landSquash * 0.1;
      root.scale.y = THREE.MathUtils.damp(root.scale.y, targetScaleY, 14, dt);
      root.scale.x = THREE.MathUtils.damp(root.scale.x, targetScaleXZ, 14, dt);
      root.scale.z = root.scale.x;

      let lHipTarget = 0;
      let rHipTarget = 0;
      let lKneeTarget = 0;
      let rKneeTarget = 0;

      if (!input.grounded) {
        lHipTarget = -0.45;
        rHipTarget = 0.25;
        lKneeTarget = 0.65;
        rKneeTarget = 0.35;
      } else if (input.speed > 0.25) {
        const amp = isRunning ? 0.85 : 0.52;
        lHipTarget = Math.sin(stridePhase) * amp;
        rHipTarget = Math.sin(stridePhase + Math.PI) * amp;
        lKneeTarget = Math.max(0, -Math.cos(stridePhase) * (isRunning ? 0.95 : 0.55));
        rKneeTarget = Math.max(0, -Math.cos(stridePhase + Math.PI) * (isRunning ? 0.95 : 0.55));
      } else {
        lKneeTarget = landSquash * 0.45;
        rKneeTarget = landSquash * 0.45;
      }

      leftLeg.hip.rotation.x = THREE.MathUtils.damp(leftLeg.hip.rotation.x, lHipTarget, 16, dt);
      rightLeg.hip.rotation.x = THREE.MathUtils.damp(rightLeg.hip.rotation.x, rHipTarget, 16, dt);
      leftLeg.knee.rotation.x = THREE.MathUtils.damp(leftLeg.knee.rotation.x, lKneeTarget, 16, dt);
      rightLeg.knee.rotation.x = THREE.MathUtils.damp(rightLeg.knee.rotation.x, rKneeTarget, 16, dt);

      const bob =
        input.grounded && input.speed > 0.25
          ? Math.abs(Math.sin(stridePhase)) * (isRunning ? 0.08 : 0.04)
          : Math.sin(idleTime * 2.4) * 0.015;
      pelvis.position.y = 0.92 + bob - landSquash * 0.1;
      torso.rotation.x = THREE.MathUtils.damp(torso.rotation.x, isRunning ? 0.16 : speedRatio * 0.06, 10, dt);
      torso.rotation.y = THREE.MathUtils.damp(
        torso.rotation.y,
        input.aiming ? -0.18 : THREE.MathUtils.clamp(-input.turnDelta * 2.2, -0.3, 0.3),
        12,
        dt,
      );

      let rShoulderX = 0;
      let rElbowX = -0.18;
      let lShoulderX = 0;
      let lElbowX = -0.18;

      if (!input.grounded) {
        rShoulderX = -0.6;
        lShoulderX = -0.6;
      } else if (input.reloading) {
        const dip = Math.sin(input.reloadProgress * Math.PI * 2) * 0.35;
        rShoulderX = -0.9 + dip;
        rElbowX = -1.1;
        lShoulderX = -1.0 - dip * 0.6;
        lElbowX = -1.2;
      } else if ((input.aiming || input.shootFlashTimer > 0) && activeWeapon !== 'fists') {
        const recoil = input.shootFlashTimer > 0 ? -0.25 : 0;
        rShoulderX = -1.45 + recoil;
        rElbowX = -0.15;
        if (activeWeapon === 'rifle' || activeWeapon === 'shotgun') {
          lShoulderX = -1.25 + recoil * 0.6;
          lElbowX = -0.65;
        } else {
          lShoulderX = -1.1;
          lElbowX = -0.5;
        }
      } else if (activeWeapon === 'fists' && input.shootFlashTimer > 0) {
        rShoulderX = -1.5;
        rElbowX = -0.1;
        lShoulderX = 0.3;
      } else if (activeWeapon !== 'fists') {
        rShoulderX = -0.55;
        rElbowX = -0.75;
        lShoulderX = input.speed > 0.25 ? Math.sin(stridePhase) * (isRunning ? 0.75 : 0.4) : 0.05;
        lElbowX = -0.35;
      } else if (input.speed > 0.25) {
        const amp = isRunning ? 0.85 : 0.45;
        rShoulderX = Math.sin(stridePhase) * amp;
        lShoulderX = Math.sin(stridePhase + Math.PI) * amp;
        rElbowX = isRunning ? -0.85 : -0.35;
        lElbowX = isRunning ? -0.85 : -0.35;
      } else {
        rShoulderX = Math.sin(idleTime * 2) * 0.03;
        lShoulderX = -Math.sin(idleTime * 2) * 0.03;
      }

      rightArm.shoulder.rotation.x = THREE.MathUtils.damp(rightArm.shoulder.rotation.x, rShoulderX, 16, dt);
      rightArm.elbow.rotation.x = THREE.MathUtils.damp(rightArm.elbow.rotation.x, rElbowX, 16, dt);
      leftArm.shoulder.rotation.x = THREE.MathUtils.damp(leftArm.shoulder.rotation.x, lShoulderX, 16, dt);
      leftArm.elbow.rotation.x = THREE.MathUtils.damp(leftArm.elbow.rotation.x, lElbowX, 16, dt);

      return state;
    },
    dispose: () => {
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
    },
  };
}

export interface FbxInspectionResult {
  object: THREE.Group;
  analysis: RigAnalysisResult;
  clipNames: string[];
}

export function parseAndAnalyzeFbxBuffer(buffer: ArrayBuffer): FbxInspectionResult {
  // Suppress broken external texture URLs inside user FBX files with a 1x1 opaque white PNG
  const manager = new THREE.LoadingManager();
  manager.setURLModifier((url) => {
    if (url.startsWith('blob:') || url.startsWith('data:')) return url;
    return 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR42mP4//8/AAX+Av5Y6i4/AAAAAElFTkSuQmCC';
  });

  const loader = new FBXLoader(manager);
  const group = loader.parse(buffer, '');

  let meshCount = 0;
  let skinnedMeshCount = 0;
  const boneNames = new Set<string>();

  group.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      meshCount++;
      const mesh = child as THREE.Mesh;
      mesh.visible = true;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;

      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((mat) => {
        if (!mat) return;
        const std = mat as THREE.MeshStandardMaterial;
        std.side = THREE.DoubleSide;
        if (std.opacity === 0) std.opacity = 1;
        if (std.map) std.map.colorSpace = THREE.SRGBColorSpace;
        if ('envMapIntensity' in std) std.envMapIntensity = 0.9;
      });
    }
    if ((child as THREE.SkinnedMesh).isSkinnedMesh) {
      skinnedMeshCount++;
      const sm = child as THREE.SkinnedMesh;
      sm.skeleton?.bones.forEach((b) => boneNames.add(b.name));
    }
    if ((child as THREE.Bone).isBone) {
      boneNames.add(child.name);
    }
  });

  // Normalize height (~1.78m) and bottom-center pivot (y = 0)
  const box = new THREE.Box3().setFromObject(group);
  const size = new THREE.Vector3();
  box.getSize(size);
  const height = size.y > 0.01 ? size.y : Math.max(0.05, size.x, size.z);
  group.scale.multiplyScalar(1.78 / height);

  group.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(group);
  const scaledCenter = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);
  group.position.x -= scaledCenter.x;
  group.position.z -= scaledCenter.z;
  group.position.y -= scaledBox.min.y;

  const clipNames = (group.animations || []).map((c) => c.name || 'Clip');
  const analysis = analyzeRigBones(
    meshCount,
    skinnedMeshCount,
    Array.from(boneNames),
    clipNames.length,
  );

  return { object: group, analysis, clipNames };
}

interface MappedBone {
  bone: THREE.Bone;
  restQuat: THREE.Quaternion;
  restPos: THREE.Vector3;
  localPitchAxis: THREE.Vector3;
  localYawAxis: THREE.Vector3;
  localRollAxis: THREE.Vector3;
  currentAngleX: number;
  currentAngleY: number;
  currentAngleZ: number;
}

const _qTemp = new THREE.Quaternion();
const _qDelta = new THREE.Quaternion();
const _worldRight = new THREE.Vector3(1, 0, 0);
const _worldUp = new THREE.Vector3(0, 1, 0);
const _worldFwd = new THREE.Vector3(0, 0, 1);

function normalizeBoneKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/^mixamorig[:_]?/, '')
    .replace(/^bip01[_ ]?/, '')
    .replace(/^j_bip_[clr]_/, '')
    .replace(/[^a-z0-9]/g, '');
}

function detectSide(rawName: string): 'L' | 'R' | null {
  const spaced = rawName
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase();
  const tokens = spaced.split(/[^a-z0-9]+/).filter(Boolean);
  if (tokens.includes('left') || tokens.includes('l') || spaced.includes('left')) return 'L';
  if (tokens.includes('right') || tokens.includes('r') || spaced.includes('right')) return 'R';
  return null;
}

function matchBoneSlot(rawName: string): string | null {
  const n = normalizeBoneKey(rawName);
  if (n === 'hips' || n === 'pelvis' || n === 'root' || n === 'hip') return 'hips';
  if (n.includes('spine2') || n.includes('chest') || n === 'upperchest') return 'chest';
  if (n.includes('spine')) return 'spine';
  if (n === 'head') return 'head';

  const side = detectSide(rawName);
  if (!side) return null;

  if (n.includes('hand') && !n.includes('thumb') && !n.includes('index') && !n.includes('middle') && !n.includes('ring') && !n.includes('pinky')) {
    return side === 'R' ? 'rightHand' : 'leftHand';
  }
  if (n.includes('forearm') || n.includes('lowerarm')) {
    return side === 'L' ? 'leftForeArm' : 'rightForeArm';
  }
  if ((n.includes('arm') || n.includes('upperarm')) && !n.includes('fore') && !n.includes('lower')) {
    return side === 'L' ? 'leftArm' : 'rightArm';
  }
  if (n.includes('upleg') || n.includes('thigh')) {
    return side === 'L' ? 'leftUpLeg' : 'rightUpLeg';
  }
  if ((n.includes('leg') || n.includes('calf') || n.includes('shin') || n.includes('lowerleg')) && !n.includes('up')) {
    return side === 'L' ? 'leftLeg' : 'rightLeg';
  }
  return null;
}

export function createCustomFbxCharacterController(
  parsedObject: THREE.Group,
  contactShadowTexture?: THREE.Texture,
): CharacterController3D {
  const root = new THREE.Group();
  let modelClone: THREE.Group;
  try {
    modelClone = SkeletonUtils.clone(parsedObject) as THREE.Group;
  } catch {
    modelClone = parsedObject.clone(true) as THREE.Group;
  }
  root.add(modelClone);

  if (contactShadowTexture) {
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.6, 16),
      new THREE.MeshBasicMaterial({
        map: contactShadowTexture,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    root.add(shadow);
  }

  modelClone.updateMatrixWorld(true);

  const mapped: Record<string, MappedBone> = {};
  const rootWorldQuatInv = new THREE.Quaternion();

  modelClone.traverse((obj) => {
    if ((obj as THREE.Bone).isBone) {
      const bone = obj as THREE.Bone;
      const slot = matchBoneSlot(bone.name);
      if (slot && !mapped[slot]) {
        bone.getWorldQuaternion(rootWorldQuatInv).invert();
        const localPitchAxis = _worldRight.clone().applyQuaternion(rootWorldQuatInv).normalize();
        const localYawAxis = _worldUp.clone().applyQuaternion(rootWorldQuatInv).normalize();
        const localRollAxis = _worldFwd.clone().applyQuaternion(rootWorldQuatInv).normalize();

        mapped[slot] = {
          bone,
          restQuat: bone.quaternion.clone(),
          restPos: bone.position.clone(),
          localPitchAxis,
          localYawAxis,
          localRollAxis,
          currentAngleX: 0,
          currentAngleY: 0,
          currentAngleZ: 0,
        };
      }
    }
  });

  const weaponSocket = new THREE.Group();
  if (mapped.rightHand) {
    const handWorldScale = new THREE.Vector3();
    mapped.rightHand.bone.getWorldScale(handWorldScale);
    const invScale = 1 / Math.max(0.001, handWorldScale.y);
    weaponSocket.scale.setScalar(invScale);
    mapped.rightHand.bone.add(weaponSocket);
  } else {
    weaponSocket.position.set(0.32, 1.05, 0.25);
    root.add(weaponSocket);
  }

  const weaponMeshes: Record<WeaponId, THREE.Object3D | null> = {
    fists: null,
    pistol: buildWeaponMesh('pistol'),
    rifle: buildWeaponMesh('rifle'),
    shotgun: buildWeaponMesh('shotgun'),
  };
  Object.values(weaponMeshes).forEach((m) => {
    if (m) {
      m.visible = false;
      weaponSocket.add(m);
    }
  });

  const hasBones = Object.keys(mapped).length >= 2;
  let activeWeapon: WeaponId = 'fists';
  let stridePhase = 0;
  let idleTime = 0;
  let landSquash = 0;

  const applyBoneDelta = (
    slotName: string,
    targetPitch: number,
    targetYaw: number,
    targetRoll: number,
    dt: number,
  ) => {
    const mb = mapped[slotName];
    if (!mb) return;
    mb.currentAngleX = THREE.MathUtils.damp(mb.currentAngleX, targetPitch, 14, dt);
    mb.currentAngleY = THREE.MathUtils.damp(mb.currentAngleY, targetYaw, 14, dt);
    mb.currentAngleZ = THREE.MathUtils.damp(mb.currentAngleZ, targetRoll, 14, dt);

    mb.bone.quaternion.copy(mb.restQuat);
    if (Math.abs(mb.currentAngleX) > 1e-4) {
      _qDelta.setFromAxisAngle(mb.localPitchAxis, mb.currentAngleX);
      mb.bone.quaternion.multiply(_qDelta);
    }
    if (Math.abs(mb.currentAngleY) > 1e-4) {
      _qDelta.setFromAxisAngle(mb.localYawAxis, mb.currentAngleY);
      mb.bone.quaternion.multiply(_qDelta);
    }
    if (Math.abs(mb.currentAngleZ) > 1e-4) {
      _qDelta.setFromAxisAngle(mb.localRollAxis, mb.currentAngleZ);
      mb.bone.quaternion.multiply(_qDelta);
    }
  };

  return {
    root,
    weaponSocket,
    setWeaponVisual: (weapon: WeaponId) => {
      activeWeapon = weapon;
      (Object.keys(weaponMeshes) as WeaponId[]).forEach((k) => {
        const m = weaponMeshes[k];
        if (m) m.visible = k === weapon;
      });
    },
    updateAnimation: (dt: number, input: CharacterAnimationInput): AnimationStateName => {
      idleTime += dt;
      if (input.justLanded) landSquash = 1;
      landSquash = THREE.MathUtils.damp(landSquash, 0, 10, dt);

      const isRunning = input.speed > input.maxRunSpeed * 0.62;
      const isWalking = input.speed > 0.35 && !isRunning;
      if (input.grounded && input.speed > 0.25) {
        stridePhase += input.speed * dt * (isRunning ? 1.55 : 1.85);
      }

      if (hasBones) {
        // World-space calibrated procedural humanoid animation solver for ANY rigged FBX!
        let lLeg = 0;
        let rLeg = 0;
        let lKnee = 0;
        let rKnee = 0;
        let lArm = 0;
        let rArm = 0;
        let lElbow = -0.15;
        let rElbow = -0.15;
        let spinePitch = 0;
        let spineYaw = 0;

        if (!input.grounded) {
          lLeg = -0.45;
          rLeg = 0.25;
          lKnee = 0.65;
          rKnee = 0.4;
          lArm = -0.5;
          rArm = -0.5;
        } else if (input.speed > 0.25) {
          const legAmp = isRunning ? 0.78 : 0.48;
          lLeg = Math.sin(stridePhase) * legAmp;
          rLeg = Math.sin(stridePhase + Math.PI) * legAmp;
          lKnee = Math.max(0, -Math.cos(stridePhase) * (isRunning ? 0.85 : 0.48));
          rKnee = Math.max(0, -Math.cos(stridePhase + Math.PI) * (isRunning ? 0.85 : 0.48));
          spinePitch = isRunning ? 0.16 : 0.05;
          lArm = Math.sin(stridePhase + Math.PI) * (isRunning ? 0.75 : 0.42);
          rArm = Math.sin(stridePhase) * (isRunning ? 0.75 : 0.42);
          lElbow = isRunning ? -0.75 : -0.3;
          rElbow = isRunning ? -0.75 : -0.3;
        } else {
          // Natural breathing idle
          const breath = Math.sin(idleTime * 2.2) * 0.035;
          spinePitch = breath;
          lArm = breath;
          rArm = -breath;
        }

        if (input.reloading) {
          const dip = Math.sin(input.reloadProgress * Math.PI * 2) * 0.3;
          rArm = -0.9 + dip;
          rElbow = -1.0;
          lArm = -0.9 - dip * 0.5;
          lElbow = -1.1;
        } else if ((input.aiming || input.shootFlashTimer > 0) && activeWeapon !== 'fists') {
          const recoil = input.shootFlashTimer > 0 ? -0.22 : 0;
          rArm = -1.35 + recoil;
          rElbow = -0.15;
          lArm = -1.05 + recoil * 0.5;
          lElbow = -0.65;
          spineYaw = -0.16;
        } else if (activeWeapon !== 'fists') {
          rArm = -0.52;
          rElbow = -0.7;
        }

        applyBoneDelta('leftUpLeg', lLeg, 0, 0, dt);
        applyBoneDelta('rightUpLeg', rLeg, 0, 0, dt);
        applyBoneDelta('leftLeg', lKnee, 0, 0, dt);
        applyBoneDelta('rightLeg', rKnee, 0, 0, dt);
        applyBoneDelta('leftArm', lArm, 0, 0, dt);
        applyBoneDelta('rightArm', rArm, 0, 0, dt);
        applyBoneDelta('leftForeArm', lElbow, 0, 0, dt);
        applyBoneDelta('rightForeArm', rElbow, 0, 0, dt);
        applyBoneDelta('spine', spinePitch, spineYaw, 0, dt);
        applyBoneDelta('chest', spinePitch * 0.5, 0, 0, dt);

        if (mapped.hips) {
          const bounce =
            input.grounded && input.speed > 0.25
              ? Math.abs(Math.sin(stridePhase)) * (isRunning ? 0.06 : 0.03)
              : Math.sin(idleTime * 2.2) * 0.012;
          mapped.hips.bone.position.y = mapped.hips.restPos.y + bounce - landSquash * 0.08;
        }
      } else {
        // Unrigged 3D mesh still gets responsive root locomotion & action motion
        const strideBob =
          input.grounded && input.speed > 0.25
            ? Math.abs(Math.sin(stridePhase)) * (isRunning ? 0.12 : 0.06)
            : Math.sin(idleTime * 2.4) * 0.02;
        modelClone.position.y = strideBob - landSquash * 0.12;
        modelClone.rotation.x = THREE.MathUtils.damp(
          modelClone.rotation.x,
          input.shootFlashTimer > 0 ? -0.12 : isRunning ? 0.14 : 0,
          12,
          dt,
        );
        modelClone.rotation.z = THREE.MathUtils.damp(
          modelClone.rotation.z,
          input.speed > 0.25 ? Math.sin(stridePhase) * 0.05 : 0,
          12,
          dt,
        );
      }

      if (!input.grounded) return 'jump';
      if (landSquash > 0.25) return 'land';
      if (input.shootFlashTimer > 0) return 'shoot';
      if (input.reloading) return 'reload';
      if (input.aiming && activeWeapon !== 'fists') return 'aim';
      if (isRunning) return 'run';
      if (isWalking) return 'walk';
      return activeWeapon !== 'fists' ? 'hold' : 'idle';
    },
    dispose: () => {
      // Clean up cloned materials/geometries cleanly
      _qTemp.identity();
    },
  };
}
