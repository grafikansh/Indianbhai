import {
  CharacterPreset,
  GameMode,
  GameSettings,
  MissionState,
  RectObstacle,
  WeaponId,
  WeaponInventorySlot,
  WeaponPickupData,
  WeaponSpec,
} from './types';

export const WORLD_HALF_EXTENT = 88; // Compact 176m x 176m playable city

export const WEAPON_SPECS: Record<WeaponId, WeaponSpec> = {
  fists: {
    id: 'fists',
    name: 'Street Strike',
    role: 'Close Combat',
    magSize: 0,
    maxReserve: 0,
    fireCooldown: 0.42,
    reloadDuration: 0,
    damage: 24,
    range: 2.6,
    pellets: 1,
    spreadRad: 0.1,
    automatic: false,
    color: '#94a3b8',
  },
  pistol: {
    id: 'pistol',
    name: 'Viper 9',
    role: 'Sidearm · Crisp Accuracy',
    magSize: 12,
    maxReserve: 72,
    fireCooldown: 0.24,
    reloadDuration: 1.15,
    damage: 34,
    range: 56,
    pellets: 1,
    spreadRad: 0.018,
    automatic: false,
    color: '#f59e0b',
  },
  rifle: {
    id: 'rifle',
    name: 'Shakti AR',
    role: 'Carbine · Rapid Fire',
    magSize: 28,
    maxReserve: 140,
    fireCooldown: 0.11,
    reloadDuration: 1.45,
    damage: 24,
    range: 72,
    pellets: 1,
    spreadRad: 0.032,
    automatic: true,
    color: '#38bdf8',
  },
  shotgun: {
    id: 'shotgun',
    name: 'Garuda 12',
    role: 'Scatter · Heavy Impact',
    magSize: 6,
    maxReserve: 36,
    fireCooldown: 0.68,
    reloadDuration: 1.65,
    damage: 19,
    range: 30,
    pellets: 6,
    spreadRad: 0.11,
    automatic: false,
    color: '#ef4444',
  },
};

export const BUILTIN_CHARACTERS: CharacterPreset[] = [
  {
    id: 'arjun',
    name: 'Arjun (Bhai)',
    subtitle: 'Signature Leather Jacket · Mumbai Street Hero',
    shirtColor: '#f59e0b',
    jacketColor: '#18181b',
    pantsColor: '#1e293b',
    skinColor: '#c68642',
    hairColor: '#111827',
    hasSunglasses: true,
    isCustom: false,
  },
  {
    id: 'vikram',
    name: 'Vikram (Enforcer)',
    subtitle: 'Crimson Kurta Vest · Heavy Brawler',
    shirtColor: '#dc2626',
    jacketColor: '#27272a',
    pantsColor: '#0f172a',
    skinColor: '#b97a3d',
    hairColor: '#1f2937',
    hasSunglasses: true,
    isCustom: false,
  },
  {
    id: 'meera',
    name: 'Meera (Agent)',
    subtitle: 'Cobalt Tactical Vest · Rapid Recon',
    shirtColor: '#0ea5e9',
    jacketColor: '#1e293b',
    pantsColor: '#111827',
    skinColor: '#d29356',
    hairColor: '#0f172a',
    hasSunglasses: false,
    isCustom: false,
  },
  {
    id: 'rohan',
    name: 'Rohan (Street)',
    subtitle: 'Saffron Hoodie · Parkour Runner',
    shirtColor: '#ea580c',
    jacketColor: '#f97316',
    pantsColor: '#334155',
    skinColor: '#c07f40',
    hairColor: '#18181b',
    hasSunglasses: false,
    isCustom: false,
  },
];

export const DEFAULT_SETTINGS: GameSettings = {
  cameraSensitivity: 1.0,
  graphicsQuality: 'balanced',
  soundVolume: 0.75,
  musicEnabled: true,
  controls: {
    joystickSide: 'left',
    buttonScale: 1.0,
    autoAimAssist: true,
  },
};

export const GAME_MODE_META: Array<{
  id: GameMode;
  title: string;
  tagline: string;
  objectiveSummary: string;
}> = [
  {
    id: 'free_roam',
    title: 'Free Roam',
    tagline: 'Explore the city, drive any vehicle, collect gear, and trigger police chases.',
    objectiveSummary: 'Explore Marine Chowk, enter shops, or collect weapons.',
  },
  {
    id: 'survival',
    title: 'Survival',
    tagline: 'Hold out against escalating waves of rival street squads.',
    objectiveSummary: 'Defeat incoming hostile waves and stay alive.',
  },
  {
    id: 'team_battle',
    title: 'Team Battle',
    tagline: 'Fight alongside friendly allies to reach 15 eliminations first.',
    objectiveSummary: 'First team to 15 eliminations wins the district.',
  },
  {
    id: 'mission_battle',
    title: 'Mission Battle',
    tagline: 'Complete multi-stage heist & combat objectives across the city.',
    objectiveSummary: 'Follow waypoints: Shop -> Briefcase -> Clear Squad -> Extract.',
  },
  {
    id: 'practice',
    title: 'Practice Mode',
    tagline: 'Train movement, aiming, shooting, and weapon switching at the Chowk range.',
    objectiveSummary: 'Pick up weapons and hit 8 practice targets.',
  },
];

export function createInitialInventory(mode: GameMode): WeaponInventorySlot[] {
  const startWithPistol = mode === 'survival' || mode === 'team_battle' || mode === 'practice';
  const startWithRifle = mode === 'team_battle';
  return [
    { id: 'fists', owned: true, mag: 0, reserve: 0 },
    {
      id: 'pistol',
      owned: startWithPistol,
      mag: startWithPistol ? WEAPON_SPECS.pistol.magSize : 0,
      reserve: startWithPistol ? 48 : 0,
    },
    {
      id: 'rifle',
      owned: startWithRifle,
      mag: startWithRifle ? WEAPON_SPECS.rifle.magSize : 0,
      reserve: startWithRifle ? 84 : 0,
    },
    { id: 'shotgun', owned: false, mag: 0, reserve: 0 },
  ];
}

export function collectWeaponPickup(
  inventory: WeaponInventorySlot[],
  pickup: WeaponPickupData,
): { inventory: WeaponInventorySlot[]; collected: boolean; grantedWeapon: Exclude<WeaponId, 'fists'> } {
  if (pickup.collected) {
    return { inventory, collected: false, grantedWeapon: pickup.weaponId };
  }
  const spec = WEAPON_SPECS[pickup.weaponId];
  const next = inventory.map((slot) => {
    if (slot.id !== pickup.weaponId) return slot;
    if (!slot.owned) {
      return {
        ...slot,
        owned: true,
        mag: spec.magSize,
        reserve: Math.min(spec.maxReserve, spec.magSize * 3),
      };
    }
    return {
      ...slot,
      reserve: Math.min(spec.maxReserve, slot.reserve + spec.magSize * 2),
    };
  });
  return { inventory: next, collected: true, grantedWeapon: pickup.weaponId };
}

export function canFireWeapon(slot: WeaponInventorySlot, reloading: boolean): boolean {
  if (reloading) return false;
  if (slot.id === 'fists') return true;
  return slot.owned && slot.mag > 0;
}

export function consumeShotAmmo(slot: WeaponInventorySlot): WeaponInventorySlot {
  if (slot.id === 'fists') return slot;
  return {
    ...slot,
    mag: Math.max(0, slot.mag - 1),
  };
}

export function canReloadWeapon(slot: WeaponInventorySlot, reloading: boolean): boolean {
  if (reloading || slot.id === 'fists' || !slot.owned) return false;
  const spec = WEAPON_SPECS[slot.id];
  return slot.mag < spec.magSize && slot.reserve > 0;
}

export function finishReloadWeapon(slot: WeaponInventorySlot): WeaponInventorySlot {
  if (slot.id === 'fists') return slot;
  const spec = WEAPON_SPECS[slot.id];
  const needed = spec.magSize - slot.mag;
  const transfer = Math.min(needed, slot.reserve);
  return {
    ...slot,
    mag: slot.mag + transfer,
    reserve: slot.reserve - transfer,
  };
}

export function resolveCircleRectCollision(
  x: number,
  z: number,
  radius: number,
  rect: RectObstacle,
): { x: number; z: number; collided: boolean } {
  const closestX = Math.max(rect.minX, Math.min(x, rect.maxX));
  const closestZ = Math.max(rect.minZ, Math.min(z, rect.maxZ));
  const dx = x - closestX;
  const dz = z - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq >= radius * radius) {
    return { x, z, collided: false };
  }

  if (distSq > 1e-6) {
    const dist = Math.sqrt(distSq);
    const overlap = radius - dist;
    return {
      x: x + (dx / dist) * overlap,
      z: z + (dz / dist) * overlap,
      collided: true,
    };
  }

  // Center is inside rect: push out along nearest edge
  const leftDist = Math.abs(x - rect.minX);
  const rightDist = Math.abs(rect.maxX - x);
  const topDist = Math.abs(z - rect.minZ);
  const bottomDist = Math.abs(rect.maxZ - z);
  const minEdge = Math.min(leftDist, rightDist, topDist, bottomDist);

  if (minEdge === leftDist) return { x: rect.minX - radius, z, collided: true };
  if (minEdge === rightDist) return { x: rect.maxX + radius, z, collided: true };
  if (minEdge === topDist) return { x, z: rect.minZ - radius, collided: true };
  return { x, z: rect.maxZ + radius, collided: true };
}

export function clampToWorldBounds(
  x: number,
  z: number,
  radius: number,
  limit = WORLD_HALF_EXTENT,
): { x: number; z: number } {
  const maxPos = limit - radius;
  return {
    x: Math.max(-maxPos, Math.min(maxPos, x)),
    z: Math.max(-maxPos, Math.min(maxPos, z)),
  };
}

export interface WantedTracker {
  heat: number; // 0..500
  stars: number; // 0..5
  evadeTimer: number; // seconds without committing heat or being seen closely
}

export function computeWantedStars(heat: number): number {
  if (heat <= 0) return 0;
  if (heat < 90) return 1;
  if (heat < 180) return 2;
  if (heat < 280) return 3;
  if (heat < 390) return 4;
  return 5;
}

export function addWantedHeat(tracker: WantedTracker, amount: number): WantedTracker {
  const heat = Math.min(500, Math.max(0, tracker.heat + amount));
  return {
    heat,
    stars: computeWantedStars(heat),
    evadeTimer: 0,
  };
}

export function updateWantedTracker(
  tracker: WantedTracker,
  dt: number,
  isDetectedByPolice: boolean,
): WantedTracker {
  if (tracker.heat <= 0) {
    return { heat: 0, stars: 0, evadeTimer: 0 };
  }
  if (isDetectedByPolice) {
    return { ...tracker, evadeTimer: 0 };
  }
  const nextEvade = tracker.evadeTimer + dt;
  if (nextEvade < 5.0) {
    return { ...tracker, evadeTimer: nextEvade };
  }
  const decayRate = 28; // heat points per second once evading
  const nextHeat = Math.max(0, tracker.heat - decayRate * dt);
  return {
    heat: nextHeat,
    stars: computeWantedStars(nextHeat),
    evadeTimer: nextHeat <= 0 ? 0 : nextEvade,
  };
}

export function createInitialMissionState(mode: GameMode): MissionState {
  if (mode === 'free_roam') {
    return {
      mode,
      objectiveTitle: 'Explore INDIANBHAI City',
      objectiveDetail: 'Visit Chai Bazaar, pick up weapons, drive vehicles, or explore enterable buildings.',
      steps: [
        {
          id: 'fr_shop',
          title: 'Visit & Enter Chai Bazaar Shop',
          kind: 'enter',
          targetX: -24,
          targetZ: -20,
          targetLabel: 'Chai Bazaar',
          requiredCount: 1,
          currentCount: 0,
          completed: false,
        },
        {
          id: 'fr_pickup',
          title: 'Collect a City Weapon',
          kind: 'collect',
          targetX: 16,
          targetZ: -12,
          targetLabel: 'Weapon Drop',
          requiredCount: 1,
          currentCount: 0,
          completed: false,
        },
      ],
      activeStepIndex: 0,
      wave: 1,
      allyScore: 0,
      enemyScore: 0,
      targetScore: 0,
      completed: false,
      failed: false,
    };
  }

  if (mode === 'survival') {
    return {
      mode,
      objectiveTitle: 'Survival · Wave 1',
      objectiveDetail: 'Eliminate all hostile squad members attacking Marine Chowk.',
      steps: [
        {
          id: 'surv_wave',
          title: 'Clear Incoming Hostiles',
          kind: 'eliminate',
          targetX: 0,
          targetZ: 0,
          targetLabel: 'Chowk Arena',
          requiredCount: 4,
          currentCount: 0,
          completed: false,
        },
      ],
      activeStepIndex: 0,
      wave: 1,
      allyScore: 0,
      enemyScore: 0,
      targetScore: 0,
      completed: false,
      failed: false,
    };
  }

  if (mode === 'team_battle') {
    return {
      mode,
      objectiveTitle: 'Team Battle · First to 15',
      objectiveDetail: 'Lead your Saffron squad against the Rival Syndicate.',
      steps: [
        {
          id: 'tb_elim',
          title: 'Reach 15 Team Eliminations',
          kind: 'eliminate',
          targetX: 0,
          targetZ: 0,
          targetLabel: 'Battle Zone',
          requiredCount: 15,
          currentCount: 0,
          completed: false,
        },
      ],
      activeStepIndex: 0,
      wave: 1,
      allyScore: 0,
      enemyScore: 0,
      targetScore: 15,
      completed: false,
      failed: false,
    };
  }

  if (mode === 'mission_battle') {
    return {
      mode,
      objectiveTitle: 'Operation Marine Gold',
      objectiveDetail: 'Talk to Shopkeeper Vikram inside Chai Bazaar.',
      steps: [
        {
          id: 'mb_1',
          title: 'Enter Chai Bazaar & Talk to Shopkeeper',
          kind: 'interact',
          targetX: -24,
          targetZ: -20,
          targetLabel: 'Chai Bazaar',
          requiredCount: 1,
          currentCount: 0,
          completed: false,
        },
        {
          id: 'mb_2',
          title: 'Recover the Syndicate Briefcase at Park Gazebo',
          kind: 'collect',
          targetX: 28,
          targetZ: 24,
          targetLabel: 'Park Gazebo',
          requiredCount: 1,
          currentCount: 0,
          completed: false,
        },
        {
          id: 'mb_3',
          title: 'Neutralize 5 Syndicate Enforcers',
          kind: 'eliminate',
          targetX: 28,
          targetZ: 24,
          targetLabel: 'Ambush Zone',
          requiredCount: 5,
          currentCount: 0,
          completed: false,
        },
        {
          id: 'mb_4',
          title: 'Escape to Safehouse Garage',
          kind: 'extract',
          targetX: -36,
          targetZ: 34,
          targetLabel: 'Safehouse',
          requiredCount: 1,
          currentCount: 0,
          completed: false,
        },
      ],
      activeStepIndex: 0,
      wave: 1,
      allyScore: 0,
      enemyScore: 0,
      targetScore: 4,
      completed: false,
      failed: false,
    };
  }

  // Practice mode
  return {
    mode,
    objectiveTitle: 'Practice Range',
    objectiveDetail: 'Collect a weapon and hit 8 practice targets around the Chowk.',
    steps: [
      {
        id: 'pr_targets',
        title: 'Hit 8 Practice Targets',
        kind: 'eliminate',
        targetX: 0,
        targetZ: -24,
        targetLabel: 'Target Range',
        requiredCount: 8,
        currentCount: 0,
        completed: false,
      },
    ],
    activeStepIndex: 0,
    wave: 1,
    allyScore: 0,
    enemyScore: 0,
    targetScore: 8,
    completed: false,
    failed: false,
  };
}

export function computeSurvivalWaveEnemyCount(wave: number): number {
  return Math.min(12, 3 + wave * 2);
}

export interface RigAnalysisResult {
  compatible: boolean;
  meshCount: number;
  skinnedMeshCount: number;
  boneCount: number;
  matchedBones: string[];
  hasEmbeddedAnimations: boolean;
  statusMessage: string;
}

const HUMANOID_BONE_KEYWORDS = [
  'hips',
  'pelvis',
  'spine',
  'chest',
  'neck',
  'head',
  'leftarm',
  'rightarm',
  'leftforearm',
  'rightforearm',
  'lefthand',
  'righthand',
  'leftupleg',
  'rightupleg',
  'leftleg',
  'rightleg',
  'thigh',
  'calf',
  'shoulder',
  'upperarm',
  'lowerarm',
];

export function analyzeRigBones(
  meshCount: number,
  skinnedMeshCount: number,
  boneNames: string[],
  animationCount: number,
): RigAnalysisResult {
  if (meshCount <= 0) {
    return {
      compatible: false,
      meshCount: 0,
      skinnedMeshCount: 0,
      boneCount: 0,
      matchedBones: [],
      hasEmbeddedAnimations: false,
      statusMessage: 'Incompatible FBX: No 3D meshes found in file.',
    };
  }

  const normalized = boneNames.map((n) => n.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const matchedSet = new Set<string>();
  for (const b of normalized) {
    for (const kw of HUMANOID_BONE_KEYWORDS) {
      if (b.includes(kw)) {
        matchedSet.add(kw);
      }
    }
  }
  const matchedBones = Array.from(matchedSet);

  if (skinnedMeshCount === 0 || boneNames.length === 0) {
    return {
      compatible: false,
      meshCount,
      skinnedMeshCount,
      boneCount: boneNames.length,
      matchedBones,
      hasEmbeddedAnimations: animationCount > 0,
      statusMessage:
        'Unrigged static model detected (no skeleton or SkinnedMesh). Rigid fallback preview is available, but full character animations require a rigged humanoid FBX.',
    };
  }

  if (matchedBones.length < 3 && animationCount === 0) {
    return {
      compatible: false,
      meshCount,
      skinnedMeshCount,
      boneCount: boneNames.length,
      matchedBones,
      hasEmbeddedAnimations: false,
      statusMessage: `Incompatible rig: Found ${boneNames.length} bones, but could not map standard humanoid joints or embedded clips.`,
    };
  }

  return {
    compatible: true,
    meshCount,
    skinnedMeshCount,
    boneCount: boneNames.length,
    matchedBones,
    hasEmbeddedAnimations: animationCount > 0,
    statusMessage: `Rigged humanoid verified (${boneNames.length} bones, ${animationCount} embedded clip${animationCount === 1 ? '' : 's'}). Animation retargeting ready.`,
  };
}
