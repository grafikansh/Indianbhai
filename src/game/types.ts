export type GameState = 'loading' | 'title' | 'playing' | 'paused' | 'gameover';

export type GameMode =
  | 'free_roam'
  | 'survival'
  | 'team_battle'
  | 'mission_battle'
  | 'practice';

export type MissionId =
  | 'marine_gold'
  | 'chai_delivery'
  | 'street_cleanup'
  | 'coastal_heist'
  | 'survival_waves'
  | 'team_turf'
  | 'range_drill';

export type WeaponId = 'fists' | 'pistol' | 'rifle' | 'shotgun';

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  role: string;
  price: number;
  ammoPrice: number;
  magSize: number;
  maxReserve: number;
  fireCooldown: number;
  reloadDuration: number;
  damage: number;
  range: number;
  pellets: number;
  spreadRad: number;
  automatic: boolean;
  color: string;
}

export interface WeaponInventorySlot {
  id: WeaponId;
  owned: boolean;
  mag: number;
  reserve: number;
}

export interface RectObstacle {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
  kind: 'building' | 'wall' | 'prop' | 'bench' | 'tree';
}

export interface WorldZone {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
  kind: 'landmark' | 'shop' | 'safehouse' | 'park' | 'extraction' | 'docks';
}

export interface WeaponPickupData {
  id: string;
  weaponId: Exclude<WeaponId, 'fists'> | 'cash' | 'medkit';
  x: number;
  y: number;
  z: number;
  collected: boolean;
  respawnTimer: number;
}

export interface MissionStep {
  id: string;
  title: string;
  kind: 'visit' | 'collect' | 'enter' | 'interact' | 'eliminate' | 'extract';
  targetX: number;
  targetZ: number;
  targetLabel: string;
  requiredCount: number;
  currentCount: number;
  completed: boolean;
  rewardCash: number;
}

export interface MissionDefinition {
  id: MissionId;
  title: string;
  mode: GameMode;
  rewardCash: number;
  summary: string;
}

export interface MissionState {
  missionId: MissionId;
  mode: GameMode;
  objectiveTitle: string;
  objectiveDetail: string;
  steps: MissionStep[];
  activeStepIndex: number;
  wave: number;
  allyScore: number;
  enemyScore: number;
  targetScore: number;
  rewardCash: number;
  completed: boolean;
  failed: boolean;
}

export type AnimationStateName =
  | 'idle'
  | 'walk'
  | 'run'
  | 'turn'
  | 'jump'
  | 'land'
  | 'hold'
  | 'aim'
  | 'shoot'
  | 'reload';

export type NpcRole =
  | 'pedestrian'
  | 'talker'
  | 'shopkeeper'
  | 'park_sitter'
  | 'driver'
  | 'friendly'
  | 'hostile'
  | 'police';

export type VehicleKind = 'auto' | 'sedan' | 'muscle' | 'bike' | 'police';

export interface CharacterPreset {
  id: string;
  name: string;
  subtitle: string;
  shirtColor: string;
  jacketColor: string;
  pantsColor: string;
  skinColor: string;
  hairColor: string;
  hasSunglasses: boolean;
  isCustom: boolean;
  fbxStorageKey?: string;
  boneCount?: number;
  clipNames?: string[];
  rigStatus?: string;
}

export type GraphicsQuality = 'low' | 'balanced' | 'high';

export interface ControlCustomization {
  joystickSide: 'left' | 'right';
  buttonScale: number;
  autoAimAssist: boolean;
}

export interface GameSettings {
  cameraSensitivity: number;
  graphicsQuality: GraphicsQuality;
  soundVolume: number;
  musicEnabled: boolean;
  controls: ControlCustomization;
}

export interface MinimapBlip {
  x: number;
  z: number;
  kind: 'enemy' | 'ally' | 'police' | 'pickup' | 'cash' | 'vehicle' | 'objective';
}

export interface HudSnapshot {
  health: number;
  maxHealth: number;
  money: number;
  score: number;
  eliminations: number;
  elapsedSeconds: number;
  mode: GameMode;
  missionId: MissionId;
  equippedWeapon: WeaponId;
  inventory: WeaponInventorySlot[];
  reloading: boolean;
  reloadProgress: number;
  wantedStars: number;
  wantedCooldownRatio: number;
  inVehicle: boolean;
  vehicleName: string;
  vehicleSpeedKmh: number;
  nearbyPickup: { id: string; weaponId: WeaponPickupData['weaponId']; name: string } | null;
  nearbyVehicle: { id: string; name: string } | null;
  nearbyInteractable: { id: string; label: string } | null;
  objectiveTitle: string;
  objectiveDetail: string;
  objectiveMarker: { x: number; z: number } | null;
  wave: number;
  allyScore: number;
  enemyScore: number;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  blips: MinimapBlip[];
  toastMessage: string | null;
  animState: AnimationStateName;
  outcomeReason: string;
  victory: boolean;
}
