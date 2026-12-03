import {
  CharacterPreset,
  GameMode,
  GameSettings,
  MissionDefinition,
  MissionId,
  MissionState,
  RectObstacle,
  WeaponId,
  WeaponInventorySlot,
  WeaponPickupData,
  WeaponSpec,
} from './types';

export const WORLD_HALF_EXTENT = 160; // Big 320m x 320m open-world city

export const WEAPON_SPECS: Record<WeaponId, WeaponSpec> = {
  fists: {
    id: 'fists',
    name: 'Strike',
    role: 'Melee',
    price: 0,
    ammoPrice: 0,
    magSize: 0,
    maxReserve: 0,
    fireCooldown: 0.4,
    reloadDuration: 0,
    damage: 28,
    range: 2.7,
    pellets: 1,
    spreadRad: 0.1,
    automatic: false,
    color: '#94a3b8',
  },
  pistol: {
    id: 'pistol',
    name: 'Viper 9',
    role: 'Pistol',
    price: 150,
    ammoPrice: 40,
    magSize: 12,
    maxReserve: 96,
    fireCooldown: 0.22,
    reloadDuration: 1.1,
    damage: 36,
    range: 64,
    pellets: 1,
    spreadRad: 0.016,
    automatic: false,
    color: '#f59e0b',
  },
  rifle: {
    id: 'rifle',
    name: 'Shakti AR',
    role: 'Rifle',
    price: 400,
    ammoPrice: 80,
    magSize: 30,
    maxReserve: 180,
    fireCooldown: 0.1,
    reloadDuration: 1.4,
    damage: 26,
    range: 82,
    pellets: 1,
    spreadRad: 0.028,
    automatic: true,
    color: '#38bdf8',
  },
  shotgun: {
    id: 'shotgun',
    name: 'Garuda 12',
    role: 'Shotgun',
    price: 320,
    ammoPrice: 65,
    magSize: 6,
    maxReserve: 48,
    fireCooldown: 0.65,
    reloadDuration: 1.55,
    damage: 21,
    range: 34,
    pellets: 6,
    spreadRad: 0.1,
    automatic: false,
    color: '#ef4444',
  },
};

export const MEDKIT_PRICE = 60;

export const MISSION_CATALOG: MissionDefinition[] = [
  {
    id: 'marine_gold',
    title: 'Marine Gold Heist',
    mode: 'mission_battle',
    rewardCash: 600,
    summary: 'Bazaar -> Briefcase -> Clear Squad -> Safehouse',
  },
  {
    id: 'chai_delivery',
    title: 'Bazaar Express Run',
    mode: 'mission_battle',
    rewardCash: 350,
    summary: 'Pick up gear at Chai Bazaar -> Deliver to Pier Docks',
  },
  {
    id: 'street_cleanup',
    title: 'Syndicate Sweep',
    mode: 'mission_battle',
    rewardCash: 500,
    summary: 'Eliminate 6 Syndicate Enforcers in North Market',
  },
  {
    id: 'coastal_heist',
    title: 'Harbor Vault Raid',
    mode: 'mission_battle',
    rewardCash: 750,
    summary: 'Raid East Pier -> Grab Vault Case -> Escape Safehouse',
  },
  {
    id: 'survival_waves',
    title: 'Survival Waves',
    mode: 'survival',
    rewardCash: 250,
    summary: 'Endless waves · Earn $ per wave & KO',
  },
  {
    id: 'team_turf',
    title: 'Team Battle',
    mode: 'team_battle',
    rewardCash: 550,
    summary: 'First squad to 15 eliminations wins',
  },
  {
    id: 'range_drill',
    title: 'Practice Range',
    mode: 'practice',
    rewardCash: 150,
    summary: 'Hit 8 targets at Marine Chowk',
  },
];

export const BUILTIN_CHARACTERS: CharacterPreset[] = [
  {
    id: 'arjun',
    name: 'Arjun',
    subtitle: 'Leather Jacket',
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
    name: 'Vikram',
    subtitle: 'Crimson Vest',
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
    name: 'Meera',
    subtitle: 'Cobalt Recon',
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
    name: 'Rohan',
    subtitle: 'Saffron Runner',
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

export function createInitialInventory(
  mode: GameMode,
  ownedWeapons: WeaponId[] = ['fists'],
): WeaponInventorySlot[] {
  const ownedSet = new Set<WeaponId>(['fists', ...ownedWeapons]);
  if (mode === 'survival' || mode === 'practice') ownedSet.add('pistol');
  if (mode === 'team_battle') {
    ownedSet.add('pistol');
    ownedSet.add('rifle');
  }

  return (['fists', 'pistol', 'rifle', 'shotgun'] as WeaponId[]).map((id) => {
    const owned = ownedSet.has(id);
    const spec = WEAPON_SPECS[id];
    return {
      id,
      owned,
      mag: owned ? spec.magSize : 0,
      reserve: owned ? spec.magSize * 3 : 0,
    };
  });
}

export function buyWeaponFromShop(
  money: number,
  ownedWeapons: WeaponId[],
  weaponId: Exclude<WeaponId, 'fists'>,
): { success: boolean; money: number; ownedWeapons: WeaponId[]; message: string } {
  const spec = WEAPON_SPECS[weaponId];
  const alreadyOwned = ownedWeapons.includes(weaponId);
  const cost = alreadyOwned ? spec.ammoPrice : spec.price;
  if (money < cost) {
    return { success: false, money, ownedWeapons, message: `Need $${cost}` };
  }
  const nextOwned = alreadyOwned ? ownedWeapons : [...ownedWeapons, weaponId];
  return {
    success: true,
    money: money - cost,
    ownedWeapons: nextOwned,
    message: alreadyOwned ? `${spec.name} Ammo +` : `${spec.name} Unlocked!`,
  };
}

export function collectWeaponPickup(
  inventory: WeaponInventorySlot[],
  pickup: WeaponPickupData,
): {
  inventory: WeaponInventorySlot[];
  collected: boolean;
  grantedWeapon?: Exclude<WeaponId, 'fists'>;
  cashBonus: number;
  healAmount: number;
} {
  if (pickup.collected) {
    return { inventory, collected: false, cashBonus: 0, healAmount: 0 };
  }
  if (pickup.weaponId === 'cash') {
    return { inventory, collected: true, cashBonus: 120, healAmount: 0 };
  }
  if (pickup.weaponId === 'medkit') {
    return { inventory, collected: true, cashBonus: 0, healAmount: 45 };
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
  return {
    inventory: next,
    collected: true,
    grantedWeapon: pickup.weaponId,
    cashBonus: 25,
    healAmount: 0,
  };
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
  heat: number;
  stars: number;
  evadeTimer: number;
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
  const decayRate = 28;
  const nextHeat = Math.max(0, tracker.heat - decayRate * dt);
  return {
    heat: nextHeat,
    stars: computeWantedStars(nextHeat),
    evadeTimer: nextHeat <= 0 ? 0 : nextEvade,
  };
}

export function createInitialMissionState(mode: GameMode, missionId?: MissionId): MissionState {
  const resolvedId: MissionId =
    missionId ||
    (mode === 'survival'
      ? 'survival_waves'
      : mode === 'team_battle'
        ? 'team_turf'
        : mode === 'practice'
          ? 'range_drill'
          : 'marine_gold');

  if (mode === 'free_roam') {
    return {
      missionId: resolvedId,
      mode,
      objectiveTitle: 'Free Roam',
      objectiveDetail: 'Chai Bazaar / Docks / Pickups',
      steps: [
        {
          id: 'fr_shop',
          title: 'Visit Chai Bazaar',
          kind: 'enter',
          targetX: -24,
          targetZ: -20,
          targetLabel: 'Chai Bazaar',
          requiredCount: 1,
          currentCount: 0,
          completed: false,
          rewardCash: 150,
        },
        {
          id: 'fr_pickup',
          title: 'Collect Drop',
          kind: 'collect',
          targetX: 14,
          targetZ: -10,
          targetLabel: 'Drop',
          requiredCount: 1,
          currentCount: 0,
          completed: false,
          rewardCash: 100,
        },
      ],
      activeStepIndex: 0,
      wave: 1,
      allyScore: 0,
      enemyScore: 0,
      targetScore: 0,
      rewardCash: 250,
      completed: false,
      failed: false,
    };
  }

  if (mode === 'survival' || resolvedId === 'survival_waves') {
    return {
      missionId: 'survival_waves',
      mode: 'survival',
      objectiveTitle: 'Wave 1',
      objectiveDetail: 'Eliminate Hostiles',
      steps: [
        {
          id: 'surv_wave',
          title: 'Clear Wave',
          kind: 'eliminate',
          targetX: 0,
          targetZ: 0,
          targetLabel: 'Chowk',
          requiredCount: 4,
          currentCount: 0,
          completed: false,
          rewardCash: 250,
        },
      ],
      activeStepIndex: 0,
      wave: 1,
      allyScore: 0,
      enemyScore: 0,
      targetScore: 0,
      rewardCash: 250,
      completed: false,
      failed: false,
    };
  }

  if (mode === 'team_battle' || resolvedId === 'team_turf') {
    return {
      missionId: 'team_turf',
      mode: 'team_battle',
      objectiveTitle: 'Team Battle',
      objectiveDetail: '15 KOs',
      steps: [
        {
          id: 'tb_elim',
          title: 'Team KOs',
          kind: 'eliminate',
          targetX: 0,
          targetZ: 0,
          targetLabel: 'Zone',
          requiredCount: 15,
          currentCount: 0,
          completed: false,
          rewardCash: 550,
        },
      ],
      activeStepIndex: 0,
      wave: 1,
      allyScore: 0,
      enemyScore: 0,
      targetScore: 15,
      rewardCash: 550,
      completed: false,
      failed: false,
    };
  }

  if (mode === 'practice' || resolvedId === 'range_drill') {
    return {
      missionId: 'range_drill',
      mode: 'practice',
      objectiveTitle: 'Target Range',
      objectiveDetail: 'Hit 8 Targets',
      steps: [
        {
          id: 'pr_targets',
          title: 'Hit Targets',
          kind: 'eliminate',
          targetX: 0,
          targetZ: -26,
          targetLabel: 'Range',
          requiredCount: 8,
          currentCount: 0,
          completed: false,
          rewardCash: 150,
        },
      ],
      activeStepIndex: 0,
      wave: 1,
      allyScore: 0,
      enemyScore: 0,
      targetScore: 8,
      rewardCash: 150,
      completed: false,
      failed: false,
    };
  }

  // Distinct story/action missions
  if (resolvedId === 'chai_delivery') {
    return {
      missionId: 'chai_delivery',
      mode: 'mission_battle',
      objectiveTitle: 'Bazaar Express',
      objectiveDetail: 'Bazaar -> Docks',
      steps: [
        {
          id: 'cd_1',
          title: 'Visit Chai Bazaar',
          kind: 'interact',
          targetX: -24,
          targetZ: -20,
          targetLabel: 'Chai Bazaar',
          requiredCount: 1,
          currentCount: 0,
          completed: false,
          rewardCash: 100,
        },
        {
          id: 'cd_2',
          title: 'Deliver to East Pier',
          kind: 'extract',
          targetX: 118,
          targetZ: 0,
          targetLabel: 'East Pier',
          requiredCount: 1,
          currentCount: 0,
          completed: false,
          rewardCash: 250,
        },
      ],
      activeStepIndex: 0,
      wave: 1,
      allyScore: 0,
      enemyScore: 0,
      targetScore: 2,
      rewardCash: 350,
      completed: false,
      failed: false,
    };
  }

  if (resolvedId === 'street_cleanup') {
    return {
      missionId: 'street_cleanup',
      mode: 'mission_battle',
      objectiveTitle: 'Syndicate Sweep',
      objectiveDetail: 'North Market',
      steps: [
        {
          id: 'sc_1',
          title: 'Reach North Market',
          kind: 'enter',
          targetX: 0,
          targetZ: -96,
          targetLabel: 'North Market',
          requiredCount: 1,
          currentCount: 0,
          completed: false,
          rewardCash: 120,
        },
        {
          id: 'sc_2',
          title: 'Clear 6 Enforcers',
          kind: 'eliminate',
          targetX: 0,
          targetZ: -96,
          targetLabel: 'North Market',
          requiredCount: 6,
          currentCount: 0,
          completed: false,
          rewardCash: 380,
        },
      ],
      activeStepIndex: 0,
      wave: 1,
      allyScore: 0,
      enemyScore: 0,
      targetScore: 2,
      rewardCash: 500,
      completed: false,
      failed: false,
    };
  }

  if (resolvedId === 'coastal_heist') {
    return {
      missionId: 'coastal_heist',
      mode: 'mission_battle',
      objectiveTitle: 'Harbor Vault Raid',
      objectiveDetail: 'East Pier -> Safehouse',
      steps: [
        {
          id: 'ch_1',
          title: 'Collect Harbor Case',
          kind: 'collect',
          targetX: 118,
          targetZ: 0,
          targetLabel: 'East Pier',
          requiredCount: 1,
          currentCount: 0,
          completed: false,
          rewardCash: 200,
        },
        {
          id: 'ch_2',
          title: 'Clear 5 Guards',
          kind: 'eliminate',
          targetX: 118,
          targetZ: 0,
          targetLabel: 'East Pier',
          requiredCount: 5,
          currentCount: 0,
          completed: false,
          rewardCash: 250,
        },
        {
          id: 'ch_3',
          title: 'Escape Safehouse',
          kind: 'extract',
          targetX: -36,
          targetZ: 34,
          targetLabel: 'Safehouse',
          requiredCount: 1,
          currentCount: 0,
          completed: false,
          rewardCash: 300,
        },
      ],
      activeStepIndex: 0,
      wave: 1,
      allyScore: 0,
      enemyScore: 0,
      targetScore: 3,
      rewardCash: 750,
      completed: false,
      failed: false,
    };
  }

  // Default: Marine Gold Heist
  return {
    missionId: 'marine_gold',
    mode: 'mission_battle',
    objectiveTitle: 'Marine Gold',
    objectiveDetail: 'Chai Bazaar',
    steps: [
      {
        id: 'mb_1',
        title: 'Chai Bazaar',
        kind: 'interact',
        targetX: -24,
        targetZ: -20,
        targetLabel: 'Chai Bazaar',
        requiredCount: 1,
        currentCount: 0,
        completed: false,
        rewardCash: 100,
      },
      {
        id: 'mb_2',
        title: 'Park Briefcase',
        kind: 'collect',
        targetX: 28,
        targetZ: 24,
        targetLabel: 'Park Gazebo',
        requiredCount: 1,
        currentCount: 0,
        completed: false,
        rewardCash: 150,
      },
      {
        id: 'mb_3',
        title: 'Clear 5 Guards',
        kind: 'eliminate',
        targetX: 28,
        targetZ: 24,
        targetLabel: 'Ambush',
        requiredCount: 5,
        currentCount: 0,
        completed: false,
        rewardCash: 200,
      },
      {
        id: 'mb_4',
        title: 'Safehouse',
        kind: 'extract',
        targetX: -36,
        targetZ: 34,
        targetLabel: 'Safehouse',
        requiredCount: 1,
        currentCount: 0,
        completed: false,
        rewardCash: 150,
      },
    ],
    activeStepIndex: 0,
    wave: 1,
    allyScore: 0,
    enemyScore: 0,
    targetScore: 4,
    rewardCash: 600,
    completed: false,
    failed: false,
  };
}

export function computeSurvivalWaveEnemyCount(wave: number): number {
  return Math.min(14, 3 + wave * 2);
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
  'forearm',
  'arm',
  'leg',
  'foot',
  'bip',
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
      statusMessage: 'No 3D mesh',
    };
  }

  const normalized = boneNames.map((n) => n.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const matchedSet = new Set<string>();
  for (const b of normalized) {
    for (const kw of HUMANOID_BONE_KEYWORDS) {
      if (b.includes(kw)) matchedSet.add(kw);
    }
  }
  const matchedBones = Array.from(matchedSet);

  return {
    compatible: true,
    meshCount,
    skinnedMeshCount,
    boneCount: boneNames.length,
    matchedBones,
    hasEmbeddedAnimations: animationCount > 0,
    statusMessage:
      boneNames.length > 0
        ? `${boneNames.length} Bones · Procedural + Clip Anim`
        : '3D Mesh · Procedural Anim',
  };
}
