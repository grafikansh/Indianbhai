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

export function createBuiltInCharacterController(
  preset: CharacterPreset,
  contactShadowTexture?: THREE.Texture,
  castShadows = false,
): CharacterController3D {
  const root = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: preset.skinColor, roughness: 0.72 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: preset.shirtColor, roughness: 0.68 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: preset.jacketColor, roughness: 0.45, metalness: 0.15 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: preset.pantsColor, roughness: 0.8 });
  const hairMat = new THREE.MeshStandardMaterial({ color: preset.hairColor, roughness: 0.85 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.55 });

  // Contact shadow disc
  if (contactShadowTexture) {
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.58, 16),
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

  // Pelvis / Body Rig
  const pelvis = new THREE.Group();
  pelvis.position.y = 0.92;
  root.add(pelvis);

  const hipsMesh = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.24), pantsMat);
  pelvis.add(hipsMesh);

  const torso = new THREE.Group();
  torso.position.y = 0.12;
  pelvis.add(torso);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.52, 0.26), jacketMat);
  chest.position.y = 0.26;
  chest.castShadow = castShadows;
  const shirtFront = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.46, 0.27), shirtMat);
  shirtFront.position.y = 0.25;
  torso.add(chest, shirtFront);

  // Head
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.58;
  torso.add(headGroup);
  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, 0.26), skinMat);
  headMesh.position.y = 0.14;
  headMesh.castShadow = castShadows;
  const hairMesh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.28), hairMat);
  hairMesh.position.set(0, 0.27, -0.01);
  headGroup.add(headMesh, hairMesh);

  if (preset.hasSunglasses) {
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.12, metalness: 0.85 });
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.065, 0.05), glassMat);
    visor.position.set(0, 0.16, 0.13);
    headGroup.add(visor);
  }

  // Arms
  const makeArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.29, 0.48, 0);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.3, 0.13), jacketMat);
    upper.position.y = -0.15;
    const elbow = new THREE.Group();
    elbow.position.y = -0.3;
    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.28, 0.11), skinMat);
    forearm.position.y = -0.14;
    elbow.add(forearm);
    shoulder.add(upper, elbow);
    torso.add(shoulder);
    return { shoulder, elbow };
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  const weaponSocket = new THREE.Group();
  weaponSocket.position.set(0, -0.28, 0.06);
  rightArm.elbow.add(weaponSocket);

  // Legs
  const makeLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.12, -0.05, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.42, 0.16), pantsMat);
    thigh.position.y = -0.21;
    const knee = new THREE.Group();
    knee.position.y = -0.42;
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.38, 0.14), pantsMat);
    shin.position.y = -0.19;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.24), shoeMat);
    shoe.position.set(0, -0.41, 0.04);
    knee.add(shin, shoe);
    hip.add(thigh, knee);
    pelvis.add(hip);
    return { hip, knee };
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Weapon models cache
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

      // Sync leg swing strictly to distance traveled -> zero foot sliding!
      if (input.grounded && input.speed > 0.25) {
        stridePhase += input.speed * dt * (isRunning ? 1.55 : 1.85);
      }

      let state: AnimationStateName = 'idle';
      if (!input.grounded) {
        state = 'jump';
      } else if (landSquash > 0.25) {
        state = 'land';
      } else if (input.shootFlashTimer > 0) {
        state = 'shoot';
      } else if (input.reloading) {
        state = 'reload';
      } else if (input.aiming && activeWeapon !== 'fists') {
        state = 'aim';
      } else if (isRunning) {
        state = 'run';
      } else if (isWalking) {
        state = 'walk';
      } else if (Math.abs(input.turnDelta) > 0.03) {
        state = 'turn';
      } else if (activeWeapon !== 'fists') {
        state = 'hold';
      }

      // Squash/stretch on jump & landing
      const targetScaleY = !input.grounded ? 1.07 : 1 - landSquash * 0.16;
      const targetScaleXZ = !input.grounded ? 0.94 : 1 + landSquash * 0.1;
      root.scale.y = THREE.MathUtils.damp(root.scale.y, targetScaleY, 14, dt);
      root.scale.x = THREE.MathUtils.damp(root.scale.x, targetScaleXZ, 14, dt);
      root.scale.z = root.scale.x;

      // Leg animation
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

      // Pelvis bob & torso lean
      const bob = input.grounded && input.speed > 0.25 ? Math.abs(Math.sin(stridePhase)) * (isRunning ? 0.08 : 0.04) : Math.sin(idleTime * 2.4) * 0.015;
      pelvis.position.y = 0.92 + bob - landSquash * 0.1;
      torso.rotation.x = THREE.MathUtils.damp(torso.rotation.x, isRunning ? 0.16 : speedRatio * 0.06, 10, dt);
      torso.rotation.y = THREE.MathUtils.damp(
        torso.rotation.y,
        input.aiming ? -0.18 : THREE.MathUtils.clamp(-input.turnDelta * 2.2, -0.3, 0.3),
        12,
        dt,
      );

      // Arm & Weapon poses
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
  const loader = new FBXLoader();
  const group = loader.parse(buffer, '');

  let meshCount = 0;
  let skinnedMeshCount = 0;
  const boneNames = new Set<string>();

  group.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      meshCount++;
      const mesh = child as THREE.Mesh;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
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

  // Normalize scale (~1.78m tall) and bottom-center pivot (y = 0)
  const box = new THREE.Box3().setFromObject(group);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const height = Math.max(0.01, size.y);
  const targetHeight = 1.78;
  const scaleFactor = targetHeight / height;
  group.scale.multiplyScalar(scaleFactor);

  // Recompute bounds after scaling to ground cleanly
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

export function createCustomFbxCharacterController(
  parsedObject: THREE.Group,
  contactShadowTexture?: THREE.Texture,
): CharacterController3D {
  const root = new THREE.Group();
  const modelClone = SkeletonUtils.clone(parsedObject) as THREE.Group;
  root.add(modelClone);

  if (contactShadowTexture) {
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.58, 16),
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

  // Locate key humanoid bones for retargeted procedural motion & weapon attachment
  const bones: Record<string, THREE.Bone | undefined> = {};
  modelClone.traverse((obj) => {
    if ((obj as THREE.Bone).isBone) {
      const n = obj.name.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (!bones.rightHand && (n.includes('righthand') || n.includes('handr'))) bones.rightHand = obj as THREE.Bone;
      if (!bones.rightArm && (n.includes('rightarm') || n.includes('upperarmr'))) bones.rightArm = obj as THREE.Bone;
      if (!bones.leftArm && (n.includes('leftarm') || n.includes('upperarml'))) bones.leftArm = obj as THREE.Bone;
      if (!bones.leftUpLeg && (n.includes('leftupleg') || n.includes('thighl'))) bones.leftUpLeg = obj as THREE.Bone;
      if (!bones.rightUpLeg && (n.includes('rightupleg') || n.includes('thighr'))) bones.rightUpLeg = obj as THREE.Bone;
      if (!bones.spine && n.includes('spine')) bones.spine = obj as THREE.Bone;
    }
  });

  const weaponSocket = new THREE.Group();
  if (bones.rightHand) {
    bones.rightHand.add(weaponSocket);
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

  const mixer = new THREE.AnimationMixer(modelClone);
  const clips = parsedObject.animations || [];
  const actions: Record<string, THREE.AnimationAction> = {};
  clips.forEach((clip) => {
    actions[clip.name.toLowerCase()] = mixer.clipAction(clip);
  });
  const firstAction = clips.length > 0 ? mixer.clipAction(clips[0]) : null;
  if (firstAction) firstAction.play();

  let activeWeapon: WeaponId = 'fists';
  let stridePhase = 0;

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
      const isRunning = input.speed > input.maxRunSpeed * 0.62;
      const isWalking = input.speed > 0.35 && !isRunning;
      if (input.grounded && input.speed > 0.25) {
        stridePhase += input.speed * dt * 1.75;
      }

      if (clips.length > 0) {
        // Match clip if named, else pace first clip to movement speed
        const targetClip =
          (isRunning && (actions['run'] || actions['running'])) ||
          (isWalking && (actions['walk'] || actions['walking'])) ||
          (!input.grounded && (actions['jump'] || actions['jumping'])) ||
          actions['idle'] ||
          firstAction;
        if (targetClip && !targetClip.isRunning()) {
          Object.values(actions).forEach((a) => a !== targetClip && a.fadeOut(0.18));
          targetClip.reset().fadeIn(0.18).play();
        }
        mixer.update(dt * (input.speed > 0.35 ? 1.15 : 0.85));
      } else {
        // Retargeted bone animation when FBX has skeleton but no embedded clips
        if (bones.leftUpLeg && bones.rightUpLeg) {
          const swing = input.grounded && input.speed > 0.25 ? Math.sin(stridePhase) * (isRunning ? 0.65 : 0.4) : 0;
          bones.leftUpLeg.rotation.x = THREE.MathUtils.damp(bones.leftUpLeg.rotation.x, swing, 14, dt);
          bones.rightUpLeg.rotation.x = THREE.MathUtils.damp(bones.rightUpLeg.rotation.x, -swing, 14, dt);
        }
        if (bones.rightArm) {
          const aimX = input.aiming && activeWeapon !== 'fists' ? -1.3 : activeWeapon !== 'fists' ? -0.5 : 0;
          bones.rightArm.rotation.x = THREE.MathUtils.damp(bones.rightArm.rotation.x, aimX, 14, dt);
        }
        if (bones.spine) {
          bones.spine.rotation.x = THREE.MathUtils.damp(bones.spine.rotation.x, isRunning ? 0.14 : 0, 10, dt);
        }
      }

      if (!input.grounded) return 'jump';
      if (input.shootFlashTimer > 0) return 'shoot';
      if (input.reloading) return 'reload';
      if (input.aiming && activeWeapon !== 'fists') return 'aim';
      if (isRunning) return 'run';
      if (isWalking) return 'walk';
      return activeWeapon !== 'fists' ? 'hold' : 'idle';
    },
    dispose: () => {
      mixer.stopAllAction();
    },
  };
}
