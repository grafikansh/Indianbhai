import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AudioEngine } from './audio';
import {
  CharacterController3D,
  createBuiltInCharacterController,
  createCustomFbxCharacterController,
  parseAndAnalyzeFbxBuffer,
} from './characters';
import { buildCityWorld, CityBuildResult } from './cityBuilder';
import { NpcEntity, NpcManager } from './npcs';
import {
  addWantedHeat,
  BUILTIN_CHARACTERS,
  buyWeaponFromShop,
  canFireWeapon,
  canReloadWeapon,
  clampToWorldBounds,
  collectWeaponPickup,
  computeSurvivalWaveEnemyCount,
  consumeShotAmmo,
  createInitialInventory,
  createInitialMissionState,
  finishReloadWeapon,
  MEDKIT_PRICE,
  resolveCircleRectCollision,
  updateWantedTracker,
  WantedTracker,
  WEAPON_SPECS,
} from './rules';
import {
  loadFbxBuffer,
  loadMoney,
  loadOwnedWeapons,
  saveMoney,
  saveOwnedWeapons,
} from './storage';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  AnimationStateName,
  CharacterPreset,
  GameMode,
  GameSettings,
  GameState,
  HudSnapshot,
  MinimapBlip,
  MissionId,
  MissionState,
  WeaponId,
  WeaponInventorySlot,
  WeaponPickupData,
} from './types';
import { VehicleEntity, VehicleManager } from './vehicles';
import { createWeaponPickups, PickupObject3D, PooledParticleSystem } from './weapons';

// Pre-allocated math scratch objects for zero-GC render loop
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onStateChange: (state: GameState) => void;
  onEconomyChange?: (money: number, ownedWeapons: WeaponId[]) => void;
  onReady: () => void;
}

export class IndianBhaiEngine {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private keyLight: THREE.DirectionalLight;
  private isSoftwareGl: boolean;

  private textures: ProceduralTextureSet;
  private city: CityBuildResult;
  private npcs: NpcManager;
  private vehicles: VehicleManager;
  private pickups: PickupObject3D[];
  private particles: PooledParticleSystem;
  private audio = new AudioEngine();

  private playerGroup = new THREE.Group();
  private playerController: CharacterController3D;
  private missionBeaconMesh: THREE.Mesh;
  private briefcaseMesh: THREE.Group;

  // Game state
  private gameState: GameState = 'loading';
  private mode: GameMode = 'free_roam';
  private missionId: MissionId = 'marine_gold';
  private settings: GameSettings;
  private activeCharacter: CharacterPreset = BUILTIN_CHARACTERS[0];

  // Player physics, economy & combat state
  private playerX = 0;
  private playerY = 0;
  private playerZ = 14;
  private playerYaw = Math.PI; // Facing -Z toward Marine Chowk Arch!
  private playerVelY = 0;
  private playerGrounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private playerSpeed = 0;
  private health = 100;
  private maxHealth = 100;
  private money = loadMoney();
  private ownedWeapons: WeaponId[] = loadOwnedWeapons();
  private score = 0;
  private eliminations = 0;
  private elapsedSeconds = 0;

  private inventory: WeaponInventorySlot[] = createInitialInventory('free_roam', this.ownedWeapons);
  private equippedWeapon: WeaponId = 'fists';
  private fireTimer = 0;
  private reloading = false;
  private reloadTimer = 0;
  private shootFlashTimer = 0;
  private footstepTimer = 0;
  private hitstopTimer = 0;
  private cameraTrauma = 0;

  // Camera orbit (camYaw=0 looks along -Z, matching playerYaw=Math.PI)
  private camYaw = 0;
  private camPitch = 0.22;
  private camPos = new THREE.Vector3(0, 3.6, 19.6);
  private camLook = new THREE.Vector3(0, 1.55, 14);
  private tourAngle = 0;

  // Vehicle state
  private currentVehicle: VehicleEntity | null = null;

  // Wanted & Mission
  private wanted: WantedTracker = { heat: 0, stars: 0, evadeTimer: 0 };
  private mission: MissionState = createInitialMissionState('free_roam');
  private toastMessage: string | null = null;
  private toastTimer = 0;
  private muted = false;
  private animState: AnimationStateName = 'idle';
  private outcomeReason = '';
  private victory = false;

  // Unified input state
  private keys = new Set<string>();
  private joyX = 0;
  private joyY = 0;
  private touchRun = false;
  private touchAim = false;
  private touchFire = false;
  private mouseFire = false;
  private mouseAim = false;
  private pointerDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  private frameId = 0;
  private lastTime = performance.now();
  private hudEmitAccum = 0;
  private disposed = false;

  constructor(
    private container: HTMLElement,
    initialSettings: GameSettings,
    private callbacks: EngineCallbacks,
  ) {
    this.settings = initialSettings;

    // Detect software WebGL (SwiftShader / llvmpipe / headless)
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && initialSettings.graphicsQuality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.applyGraphicsQuality(initialSettings.graphicsQuality);
    this.renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const skyColor = new THREE.Color(0xf59e6c);
    this.scene.background = skyColor;
    this.scene.fog = new THREE.FogExp2(0xe6956c, 0.0062);

    this.camera = new THREE.PerspectiveCamera(
      60,
      (container.clientWidth || 1280) / (container.clientHeight || 720),
      0.2,
      360,
    );

    // Studio RoomEnvironment reflection map
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Warm golden-hour key light + cool sky/ground HemisphereLight fill
    const hemi = new THREE.HemisphereLight(0x9ec5ff, 0x3b2f2f, 0.78);
    this.scene.add(hemi);

    this.keyLight = new THREE.DirectionalLight(0xfff1d6, 2.0);
    this.keyLight.position.set(45, 72, 35);
    this.keyLight.castShadow = this.renderer.shadowMap.enabled;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.left = -85;
    this.keyLight.shadow.camera.right = 85;
    this.keyLight.shadow.camera.top = 85;
    this.keyLight.shadow.camera.bottom = -85;
    this.keyLight.shadow.camera.near = 10;
    this.keyLight.shadow.camera.far = 190;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    // Build textures & city
    const maxAniso = this.isSoftwareGl ? 1 : Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.textures = createProceduralTextures(maxAniso);
    this.city = buildCityWorld(this.scene, this.textures, this.renderer.shadowMap.enabled);
    this.pickups = createWeaponPickups(this.scene, this.textures.contactShadowTexture);
    this.particles = new PooledParticleSystem(this.scene);
    this.vehicles = new VehicleManager(this.scene, this.renderer.shadowMap.enabled);
    this.npcs = new NpcManager(this.scene, this.textures.contactShadowTexture);
    this.npcs.spawnCityCrowd('free_roam', this.city.benchSeats);

    // Mission beacon & briefcase prop
    this.missionBeaconMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(1.3, 1.3, 14, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.missionBeaconMesh.visible = false;
    this.scene.add(this.missionBeaconMesh);

    this.briefcaseMesh = new THREE.Group();
    const caseBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.52, 0.25),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3, metalness: 0.65 }),
    );
    this.briefcaseMesh.add(caseBody);
    this.briefcaseMesh.visible = false;
    this.scene.add(this.briefcaseMesh);

    // Player group
    this.playerController = createBuiltInCharacterController(
      this.activeCharacter,
      this.textures.contactShadowTexture,
      this.renderer.shadowMap.enabled,
    );
    this.playerGroup.add(this.playerController.root);
    this.playerGroup.position.set(this.playerX, 0, this.playerZ);
    this.playerGroup.rotation.y = this.playerYaw;
    this.scene.add(this.playerGroup);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.attachEvents();
    this.audio.setSettings(initialSettings.soundVolume, initialSettings.musicEnabled, false);

    this.setGameState('title');
    this.emitHud();
    this.scheduleNextFrame();
  }

  public applySettings(next: GameSettings) {
    this.settings = next;
    this.applyGraphicsQuality(next.graphicsQuality);
    this.audio.setSettings(next.soundVolume, next.musicEnabled, this.muted);
  }

  private applyGraphicsQuality(quality: GameSettings['graphicsQuality']) {
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      return;
    }
    const maxDpr = quality === 'low' ? 1 : quality === 'balanced' ? 1.5 : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.renderer.shadowMap.enabled = quality !== 'low';
    if (this.keyLight) {
      this.keyLight.castShadow = quality !== 'low';
    }
  }

  public async setActiveCharacter(preset: CharacterPreset) {
    this.activeCharacter = preset;
    this.playerGroup.remove(this.playerController.root);
    this.playerController.dispose();

    let created: CharacterController3D | null = null;
    if (preset.isCustom && preset.fbxStorageKey) {
      const buf = await loadFbxBuffer(preset.fbxStorageKey);
      if (buf) {
        try {
          const parsed = parseAndAnalyzeFbxBuffer(buf);
          created = createCustomFbxCharacterController(parsed.object, this.textures.contactShadowTexture);
        } catch {
          created = null;
        }
      }
    }
    if (!created) {
      created = createBuiltInCharacterController(
        preset,
        this.textures.contactShadowTexture,
        this.renderer.shadowMap.enabled,
      );
    }
    this.playerController = created;
    this.playerController.setWeaponVisual(this.equippedWeapon);
    this.playerGroup.add(this.playerController.root);
  }

  public getEconomy(): { money: number; ownedWeapons: WeaponId[] } {
    return { money: this.money, ownedWeapons: [...this.ownedWeapons] };
  }

  private addMoney(delta: number) {
    if (delta === 0) return;
    this.money = Math.max(0, Math.round(this.money + delta));
    saveMoney(this.money);
    this.callbacks.onEconomyChange?.(this.money, [...this.ownedWeapons]);
  }

  public buyWeapon(weaponId: Exclude<WeaponId, 'fists'>): { success: boolean; message: string } {
    const res = buyWeaponFromShop(this.money, this.ownedWeapons, weaponId);
    if (!res.success) {
      this.showToast(res.message);
      return { success: false, message: res.message };
    }
    this.money = res.money;
    this.ownedWeapons = res.ownedWeapons;
    saveMoney(this.money);
    saveOwnedWeapons(this.ownedWeapons);

    const spec = WEAPON_SPECS[weaponId];
    this.inventory = this.inventory.map((slot) => {
      if (slot.id !== weaponId) return slot;
      if (!slot.owned) {
        return { ...slot, owned: true, mag: spec.magSize, reserve: spec.magSize * 3 };
      }
      return { ...slot, reserve: Math.min(spec.maxReserve, slot.reserve + spec.magSize * 2) };
    });

    if (this.gameState === 'playing') {
      this.equipWeapon(weaponId);
    }
    this.audio.playPickup();
    this.showToast(res.message);
    this.callbacks.onEconomyChange?.(this.money, [...this.ownedWeapons]);
    this.emitHud();
    return { success: true, message: res.message };
  }

  public buyMedkit(): { success: boolean; message: string } {
    if (this.money < MEDKIT_PRICE) {
      const msg = `Need $${MEDKIT_PRICE}`;
      this.showToast(msg);
      return { success: false, message: msg };
    }
    this.addMoney(-MEDKIT_PRICE);
    this.health = Math.min(this.maxHealth, this.health + 45);
    this.audio.playPickup();
    this.showToast('+45 HP');
    this.emitHud();
    return { success: true, message: '+45 HP' };
  }

  public startNewGame(mode: GameMode, missionId?: MissionId) {
    this.audio.unlock();
    this.mode = mode;
    this.mission = createInitialMissionState(mode, missionId);
    this.missionId = this.mission.missionId;
    this.health = 100;
    this.maxHealth = 100;
    this.score = 0;
    this.eliminations = 0;
    this.elapsedSeconds = 0;
    this.wanted = { heat: 0, stars: 0, evadeTimer: 0 };
    this.reloading = false;
    this.reloadTimer = 0;
    this.fireTimer = 0;
    this.currentVehicle = null;
    this.playerGroup.visible = true;
    this.outcomeReason = '';
    this.victory = false;

    // Spawn player on open avenue facing the Marine Chowk Arch
    this.playerX = 0;
    this.playerY = 0;
    this.playerZ = 14;
    this.playerYaw = Math.PI;
    this.camYaw = 0;
    this.camPitch = 0.22;
    this.camPos.set(0, 3.6, 19.6);
    this.camLook.set(0, 1.55, 14);
    this.playerGroup.position.set(this.playerX, 0, this.playerZ);
    this.playerGroup.rotation.y = this.playerYaw;
    this.playerVelY = 0;
    this.playerGrounded = true;
    this.playerSpeed = 0;

    this.inventory = createInitialInventory(mode, this.ownedWeapons);
    const preferredOrder: WeaponId[] = ['rifle', 'shotgun', 'pistol', 'fists'];
    const bestOwned = preferredOrder.find((id) => this.inventory.find((s) => s.id === id)?.owned) || 'fists';
    const defaultWep: WeaponId =
      mode === 'team_battle'
        ? 'rifle'
        : mode === 'survival' || mode === 'practice'
          ? bestOwned === 'fists'
            ? 'pistol'
            : bestOwned
          : bestOwned;
    this.equipWeapon(defaultWep);

    // Reset pickups, vehicles, NPCs
    this.pickups.forEach((p) => {
      p.data.collected = false;
      p.data.respawnTimer = 0;
      p.group.visible = true;
    });
    this.vehicles.spawnInitialVehicles();
    this.npcs.spawnCityCrowd(mode, this.city.benchSeats);

    if (mode === 'survival') {
      this.npcs.spawnHostileWave(computeSurvivalWaveEnemyCount(1), this.playerX, this.playerZ);
    } else if (this.missionId === 'street_cleanup') {
      this.npcs.spawnHostileWave(6, 0, -96);
    }

    this.toastMessage = null;
    this.toastTimer = 0;
    this.setGameState('playing');
    this.emitHud();
  }

  public setGameState(next: GameState) {
    this.gameState = next;
    document.body.dataset.state = next;
    this.keys.clear();
    this.touchFire = false;
    this.mouseFire = false;
    this.audio.setActiveGameplay(next === 'playing');
    this.callbacks.onStateChange(next);
  }

  public togglePause() {
    if (this.gameState === 'playing') {
      this.setGameState('paused');
    } else if (this.gameState === 'paused') {
      this.setGameState('playing');
    }
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    this.audio.setSettings(this.settings.soundVolume, this.settings.musicEnabled, this.muted);
    return this.muted;
  }

  public equipWeapon(weaponId: WeaponId) {
    const slot = this.inventory.find((s) => s.id === weaponId);
    if (!slot || !slot.owned) return;
    this.equippedWeapon = weaponId;
    this.reloading = false;
    this.reloadTimer = 0;
    this.playerController.setWeaponVisual(weaponId);
    this.emitHud();
  }

  public cycleWeapon() {
    const owned = this.inventory.filter((s) => s.owned);
    if (owned.length <= 1) return;
    const idx = owned.findIndex((s) => s.id === this.equippedWeapon);
    const next = owned[(idx + 1) % owned.length];
    this.equipWeapon(next.id);
    this.audio.playUiClick();
  }

  public triggerReload() {
    const slot = this.inventory.find((s) => s.id === this.equippedWeapon);
    if (!slot || !canReloadWeapon(slot, this.reloading)) return;
    this.reloading = true;
    this.reloadTimer = WEAPON_SPECS[slot.id].reloadDuration;
    this.audio.playReload();
    this.emitHud();
  }

  public triggerJump() {
    if (this.currentVehicle) return;
    this.jumpBufferTimer = 0.14;
  }

  public setJoystick(dx: number, dy: number) {
    this.joyX = THREE.MathUtils.clamp(dx, -1, 1);
    this.joyY = THREE.MathUtils.clamp(dy, -1, 1);
  }

  public addCameraLookDelta(dx: number, dy: number) {
    const sens = 0.0048 * this.settings.cameraSensitivity;
    this.camYaw -= dx * sens;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * sens, -0.25, 0.92);
  }

  public setTouchControl(name: 'run' | 'aim' | 'fire', active: boolean) {
    if (name === 'run') this.touchRun = active;
    if (name === 'aim') this.touchAim = active;
    if (name === 'fire') {
      this.audio.unlock();
      this.touchFire = active;
    }
  }

  public triggerContextAction() {
    if (this.gameState !== 'playing') return;
    this.audio.unlock();

    // 1. If driving -> exit vehicle
    if (this.currentVehicle) {
      this.exitVehicle();
      return;
    }

    // 2. Nearby Weapon / Cash / Medkit Pickup
    const pickup = this.findNearestPickup();
    if (pickup) {
      const res = collectWeaponPickup(this.inventory, pickup.data);
      if (res.collected) {
        this.inventory = res.inventory;
        pickup.data.collected = true;
        pickup.data.respawnTimer = 25;
        pickup.group.visible = false;
        if (res.cashBonus > 0) this.addMoney(res.cashBonus);
        if (res.healAmount > 0) {
          this.health = Math.min(this.maxHealth, this.health + res.healAmount);
        }
        if (res.grantedWeapon) {
          this.equipWeapon(res.grantedWeapon);
          this.showToast(`${WEAPON_SPECS[res.grantedWeapon].name} +$${res.cashBonus}`);
        } else if (res.healAmount > 0) {
          this.showToast(`+${res.healAmount} HP`);
        } else {
          this.showToast(`+$${res.cashBonus}`);
        }
        this.audio.playPickup();
        this.particles.burst(pickup.data.x, 0.8, pickup.data.z, 12, 0xfbbf24, 4.5);
        this.advanceMissionTrigger('collect', pickup.data.x, pickup.data.z);
        this.emitHud();
        return;
      }
    }

    // 3. Nearby Vehicle -> enter
    const veh = this.findNearestVehicle();
    if (veh) {
      this.enterVehicle(veh);
      return;
    }

    // 4. Nearby Interactable (Shopkeeper or Briefcase)
    const interactable = this.findNearestInteractable();
    if (interactable) {
      this.audio.playPickup();
      if (interactable.id === 'briefcase') {
        const bx = this.missionId === 'coastal_heist' ? 118 : 28;
        const bz = this.missionId === 'coastal_heist' ? 0 : 24;
        this.showToast('+$150');
        this.advanceMissionTrigger('collect', bx, bz);
        this.npcs.spawnHostileWave(5, bx, bz);
      } else if (interactable.id === 'shopkeeper') {
        this.health = this.maxHealth;
        this.showToast('+HP');
        this.advanceMissionTrigger('interact', -24, -20);
      }
      this.emitHud();
    }
  }

  private enterVehicle(veh: VehicleEntity) {
    this.currentVehicle = veh;
    veh.occupiedByPlayer = true;
    veh.aiDriven = false;
    this.playerGroup.visible = false;
    this.reloading = false;
    this.audio.playUiClick();
    this.emitHud();
  }

  private exitVehicle() {
    if (!this.currentVehicle) return;
    const veh = this.currentVehicle;
    veh.occupiedByPlayer = false;
    // Place player safely to the left side of vehicle
    const exitX = veh.x - Math.cos(veh.yaw) * 2.1;
    const exitZ = veh.z + Math.sin(veh.yaw) * 2.1;
    const bounded = clampToWorldBounds(exitX, exitZ, 0.5);
    this.playerX = bounded.x;
    this.playerZ = bounded.z;
    this.playerY = 0;
    this.playerVelY = 0;
    this.playerGrounded = true;
    this.playerYaw = veh.yaw;
    this.playerGroup.visible = true;
    this.currentVehicle = null;
    this.audio.stopEngineSound();
    this.audio.playUiClick();
    this.emitHud();
  }

  private showToast(msg: string) {
    this.toastMessage = msg;
    this.toastTimer = 2.6;
  }

  private findNearestPickup(): PickupObject3D | null {
    let best: PickupObject3D | null = null;
    let minD = 2.8;
    for (const p of this.pickups) {
      if (p.data.collected) continue;
      const d = Math.hypot(p.data.x - this.playerX, p.data.z - this.playerZ);
      if (d < minD) {
        minD = d;
        best = p;
      }
    }
    return best;
  }

  private findNearestVehicle(): VehicleEntity | null {
    if (this.currentVehicle) return null;
    let best: VehicleEntity | null = null;
    let minD = 3.8;
    for (const v of this.vehicles.vehicles) {
      const d = Math.hypot(v.x - this.playerX, v.z - this.playerZ);
      if (d < minD) {
        minD = d;
        best = v;
      }
    }
    return best;
  }

  private findNearestInteractable(): { id: string; label: string } | null {
    const shopDist = Math.hypot(this.playerX - -24, this.playerZ - -21.5);
    if (shopDist < 4.2) {
      return { id: 'shopkeeper', label: 'Chai Bazaar' };
    }
    if (this.mode === 'mission_battle') {
      const step = this.mission.steps[this.mission.activeStepIndex];
      if (step && (step.id === 'mb_2' || step.id === 'ch_1')) {
        if (Math.hypot(this.playerX - step.targetX, this.playerZ - step.targetZ) < 4.0) {
          return { id: 'briefcase', label: 'Case' };
        }
      }
    }
    return null;
  }

  private advanceMissionTrigger(kind: 'enter' | 'collect' | 'interact' | 'eliminate' | 'extract', x = 0, z = 0) {
    if (this.mission.completed || this.mission.failed) return;
    const step = this.mission.steps[this.mission.activeStepIndex];
    if (!step) return;

    if (step.kind !== kind) return;
    if (kind === 'enter' || kind === 'extract') {
      if (Math.hypot(x - step.targetX, z - step.targetZ) > 7.5) return;
    }

    step.currentCount++;
    if (step.currentCount >= step.requiredCount) {
      step.completed = true;
      if (step.rewardCash > 0) {
        this.addMoney(step.rewardCash);
        this.showToast(`+$${step.rewardCash}`);
      }
      if (this.mission.activeStepIndex + 1 < this.mission.steps.length) {
        this.mission.activeStepIndex++;
        const nextStep = this.mission.steps[this.mission.activeStepIndex];
        this.mission.objectiveDetail = nextStep.title;
      } else if (this.mode === 'survival') {
        this.mission.wave++;
        step.currentCount = 0;
        step.completed = false;
        const count = computeSurvivalWaveEnemyCount(this.mission.wave);
        step.requiredCount = count;
        this.mission.objectiveTitle = `Wave ${this.mission.wave}`;
        this.mission.objectiveDetail = `KO ${count}`;
        this.npcs.spawnHostileWave(count, this.playerX, this.playerZ);
        this.health = Math.min(this.maxHealth, this.health + 25);
        this.showToast(`Wave ${this.mission.wave} · +$${step.rewardCash}`);
      } else if (this.mode !== 'free_roam') {
        this.mission.completed = true;
        this.victory = true;
        this.outcomeReason = `+$${this.mission.rewardCash}`;
        this.audio.playPickup();
        this.setGameState('gameover');
      } else {
        this.mission.objectiveDetail = 'Free Roam';
      }
    }
  }

  private attemptPlayerFire() {
    const slot = this.inventory.find((s) => s.id === this.equippedWeapon);
    if (!slot || !canFireWeapon(slot, this.reloading) || this.fireTimer > 0) {
      if (slot && slot.id !== 'fists' && slot.mag === 0 && slot.reserve > 0 && !this.reloading) {
        this.triggerReload();
      }
      return;
    }

    const spec = WEAPON_SPECS[slot.id];
    this.fireTimer = spec.fireCooldown;
    this.shootFlashTimer = 0.14;
    this.audio.playWeaponFire(slot.id);
    this.cameraTrauma = Math.min(0.65, this.cameraTrauma + (slot.id === 'shotgun' ? 0.32 : 0.14));

    if (slot.id !== 'fists') {
      this.inventory = this.inventory.map((s) => (s.id === slot.id ? consumeShotAmmo(s) : s));
    }

    // Gentle auto-aim assist toward nearby hostile/police NPC in front cone if enabled
    let aimYaw = this.camYaw;
    if (this.settings.controls.autoAimAssist) {
      const camForwardX = -Math.sin(this.camYaw);
      const camForwardZ = -Math.cos(this.camYaw);
      let bestScore = 0.86;
      for (const npc of this.npcs.npcs) {
        if (npc.dead || (npc.role !== 'hostile' && npc.role !== 'police')) continue;
        const dx = npc.x - this.playerX;
        const dz = npc.z - this.playerZ;
        const dist = Math.hypot(dx, dz);
        if (dist > spec.range || dist < 0.5) continue;
        const dot = (dx / dist) * camForwardX + (dz / dist) * camForwardZ;
        if (dot > bestScore) {
          bestScore = dot;
          aimYaw = Math.atan2(-dx, -dz);
        }
      }
    }

    // Face shot direction cleanly
    this.playerYaw = aimYaw + Math.PI;

    // Muzzle flash particle
    const muzzleX = this.playerX + Math.sin(this.playerYaw) * 0.7;
    const muzzleZ = this.playerZ + Math.cos(this.playerYaw) * 0.7;
    if (slot.id !== 'fists') {
      this.particles.burst(muzzleX, 1.32, muzzleZ, 5, 0xfef08a, 4.2);
    }

    // Hit detection per pellet along aim direction
    for (let p = 0; p < spec.pellets; p++) {
      const spread = (Math.random() - 0.5) * 2 * spec.spreadRad;
      const dirX = -Math.sin(aimYaw + spread);
      const dirZ = -Math.cos(aimYaw + spread);

      let bestNpc: NpcEntity | null = null;
      let bestDist = spec.range;

      for (const npc of this.npcs.npcs) {
        if (npc.dead) continue;
        const nx = npc.x - this.playerX;
        const nz = npc.z - this.playerZ;
        const proj = nx * dirX + nz * dirZ;
        if (proj < 0 || proj > bestDist) continue;
        const perp = Math.abs(nx * -dirZ + nz * dirX);
        if (perp < 0.72) {
          bestDist = proj;
          bestNpc = npc;
        }
      }

      if (bestNpc) {
        const killed = this.npcs.damageNpc(bestNpc, spec.damage);
        this.particles.burst(bestNpc.x, 1.2, bestNpc.z, killed ? 16 : 6, 0xf97316, 5.2);
        this.audio.playHit(killed);
        if (killed) {
          this.hitstopTimer = 0.045;
          this.eliminations++;
          this.score += bestNpc.role === 'police' ? 150 : 100;
          if (bestNpc.role === 'hostile') {
            this.addMoney(bestNpc.isPracticeTarget ? 20 : 60);
          } else if (bestNpc.role === 'police') {
            this.addMoney(90);
          }
          if (bestNpc.role === 'hostile' || bestNpc.isPracticeTarget) {
            this.mission.allyScore++;
            this.advanceMissionTrigger('eliminate');
          }
          if (bestNpc.role === 'pedestrian' || bestNpc.role === 'police' || bestNpc.role === 'talker') {
            this.wanted = addWantedHeat(this.wanted, 95);
            this.audio.playPoliceChirp();
          }
        } else if (bestNpc.role === 'pedestrian' || bestNpc.role === 'police') {
          this.wanted = addWantedHeat(this.wanted, 45);
        }
      } else {
        // Wall or ground spark at max range / building hit
        const impactX = this.playerX + dirX * Math.min(spec.range, 16);
        const impactZ = this.playerZ + dirZ * Math.min(spec.range, 16);
        this.particles.burst(impactX, 1.1, impactZ, 3, 0x94a3b8, 2.8);
      }
    }

    // Firing gun in Free Roam attracts subtle police attention
    if (this.mode === 'free_roam' && slot.id !== 'fists') {
      this.wanted = addWantedHeat(this.wanted, 18);
    }
  }

  private scheduleNextFrame() {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick() {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    if (this.gameState === 'title') {
      this.tourAngle += dt * 0.14;
      this.vehicles.update(dt, this.city.obstacles, { x: 999, z: 999 }, 0);
      this.npcs.update(dt, 999, 999, true, 0, this.city.obstacles, () => {});
      const r = 34;
      this.camera.position.set(Math.sin(this.tourAngle) * r, 11.5, Math.cos(this.tourAngle) * r - 6);
      this.camera.lookAt(0, 3.2, -10);
    } else if (this.gameState === 'playing') {
      this.updateSimulation(dt);
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  }

  private updateSimulation(dt: number) {
    this.elapsedSeconds += dt;
    this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.4);

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastMessage = null;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.particles.update(dt);
      return;
    }

    // Pickups spin & respawn
    for (const p of this.pickups) {
      if (p.data.collected) {
        p.data.respawnTimer -= dt;
        if (p.data.respawnTimer <= 0) {
          p.data.collected = false;
          p.group.visible = true;
        }
      } else {
        p.model.rotation.y += dt * 1.6;
        p.model.position.y = 0.85 + Math.sin(this.elapsedSeconds * 3) * 0.08;
      }
    }

    // Mission briefcase visibility
    const activeStep = this.mission.steps[this.mission.activeStepIndex];
    if (this.mode === 'mission_battle' && activeStep && (activeStep.id === 'mb_2' || activeStep.id === 'ch_1')) {
      this.briefcaseMesh.visible = true;
      this.briefcaseMesh.position.set(
        activeStep.targetX,
        0.9 + Math.sin(this.elapsedSeconds * 3) * 0.1,
        activeStep.targetZ,
      );
      this.briefcaseMesh.rotation.y += dt * 1.8;
    } else {
      this.briefcaseMesh.visible = false;
    }

    if (activeStep && this.mode !== 'survival' && this.mode !== 'team_battle') {
      this.missionBeaconMesh.visible = true;
      this.missionBeaconMesh.position.set(activeStep.targetX, 7, activeStep.targetZ);
    } else {
      this.missionBeaconMesh.visible = false;
    }

    // Gather movement input (WASD / Arrows + Touch Joystick)
    let inX = this.joyX;
    let inY = this.joyY;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inY -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inY += 1;
    const inLen = Math.hypot(inX, inY);
    if (inLen > 1) {
      inX /= inLen;
      inY /= inLen;
    }

    if (this.currentVehicle) {
      // Vehicle driving physics
      const veh = this.currentVehicle;
      const throttle = -inY; // W / Joy Up = +1
      const steer = -inX; // A / Joy Left = +1
      const targetSpd = throttle * veh.maxSpeed;
      const accelRate = throttle !== 0 ? 3.2 : 2.1;
      veh.speed = THREE.MathUtils.damp(veh.speed, targetSpd, accelRate, dt);
      if (Math.abs(veh.speed) > 0.4) {
        const dirSign = veh.speed >= 0 ? 1 : -1;
        veh.yaw += steer * 2.2 * dirSign * Math.min(1, Math.abs(veh.speed) / 6) * dt;
      }

      veh.x += Math.sin(veh.yaw) * veh.speed * dt;
      veh.z += Math.cos(veh.yaw) * veh.speed * dt;

      for (const obs of this.city.obstacles) {
        if (obs.kind === 'bench') continue;
        const res = resolveCircleRectCollision(veh.x, veh.z, veh.radius, obs);
        if (res.collided) {
          veh.x = res.x;
          veh.z = res.z;
          veh.speed *= 0.45;
        }
      }
      const bounded = clampToWorldBounds(veh.x, veh.z, veh.radius);
      veh.x = bounded.x;
      veh.z = bounded.z;
      veh.group.position.set(veh.x, 0, veh.z);
      veh.group.rotation.y = veh.yaw;

      this.playerX = veh.x;
      this.playerZ = veh.z;
      this.playerYaw = veh.yaw;
      this.camYaw = THREE.MathUtils.damp(this.camYaw, veh.yaw + Math.PI, 3.0, dt);
      this.audio.updateEngineSound(true, veh.speed / veh.maxSpeed);
    } else {
      this.audio.updateEngineSound(false, 0);

      // On-foot movement relative to camera yaw
      const isRunning = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchRun;
      const isAiming = this.mouseAim || this.touchAim;
      const maxSpeed = isAiming ? 3.8 : isRunning ? 8.6 : 4.8;

      const forwardX = -Math.sin(this.camYaw);
      const forwardZ = -Math.cos(this.camYaw);
      const rightX = Math.cos(this.camYaw);
      const rightZ = -Math.sin(this.camYaw);

      const moveDirX = rightX * inX + forwardX * -inY;
      const moveDirZ = rightZ * inX + forwardZ * -inY;
      const moveMag = Math.hypot(moveDirX, moveDirZ);

      const prevYaw = this.playerYaw;
      if (moveMag > 0.08) {
        const targetSpd = maxSpeed * Math.min(1, moveMag);
        this.playerSpeed = THREE.MathUtils.damp(this.playerSpeed, targetSpd, 11, dt);
        const nx = moveDirX / moveMag;
        const nz = moveDirZ / moveMag;
        this.playerX += nx * this.playerSpeed * dt;
        this.playerZ += nz * this.playerSpeed * dt;

        const targetYaw = isAiming ? this.camYaw + Math.PI : Math.atan2(nx, nz);
        let diff = targetYaw - this.playerYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.playerYaw += diff * Math.min(1, dt * 14);
      } else {
        this.playerSpeed = THREE.MathUtils.damp(this.playerSpeed, 0, 12, dt);
        if (isAiming) {
          const targetYaw = this.camYaw + Math.PI;
          let diff = targetYaw - this.playerYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.playerYaw += diff * Math.min(1, dt * 12);
        }
      }

      // Jump with coyote time & buffer
      if (this.playerGrounded) this.coyoteTimer = 0.11;
      else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

      if (this.jumpBufferTimer > 0) this.jumpBufferTimer -= dt;

      if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
        this.playerVelY = 7.4;
        this.playerGrounded = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this.audio.playJump(false);
      }

      let justLanded = false;
      if (!this.playerGrounded) {
        this.playerVelY -= 20 * dt;
        this.playerY += this.playerVelY * dt;
        if (this.playerY <= 0) {
          this.playerY = 0;
          this.playerVelY = 0;
          this.playerGrounded = true;
          justLanded = true;
          this.audio.playJump(true);
        }
      }

      // Building & obstacle collisions (smooth wall sliding)
      for (const obs of this.city.obstacles) {
        const res = resolveCircleRectCollision(this.playerX, this.playerZ, 0.48, obs);
        if (res.collided) {
          this.playerX = res.x;
          this.playerZ = res.z;
        }
      }
      const bounded = clampToWorldBounds(this.playerX, this.playerZ, 0.5);
      this.playerX = bounded.x;
      this.playerZ = bounded.z;

      this.playerGroup.position.set(this.playerX, this.playerY, this.playerZ);
      this.playerGroup.rotation.y = this.playerYaw;

      // Footstep audio sync
      if (this.playerGrounded && this.playerSpeed > 0.8) {
        this.footstepTimer -= dt;
        if (this.footstepTimer <= 0) {
          this.footstepTimer = this.playerSpeed > 5.8 ? 0.28 : 0.42;
          this.audio.playFootstep(this.playerSpeed > 5.8);
        }
      }

      // Weapon cooldowns, reloading & firing
      if (this.fireTimer > 0) this.fireTimer -= dt;
      if (this.shootFlashTimer > 0) this.shootFlashTimer -= dt;
      if (this.reloading) {
        this.reloadTimer -= dt;
        if (this.reloadTimer <= 0) {
          this.reloading = false;
          this.inventory = this.inventory.map((s) =>
            s.id === this.equippedWeapon ? finishReloadWeapon(s) : s,
          );
        }
      }
      if (this.mouseFire || this.touchFire) {
        this.attemptPlayerFire();
      }

      const spec = WEAPON_SPECS[this.equippedWeapon];
      const reloadProg = this.reloading && spec.reloadDuration > 0 ? 1 - this.reloadTimer / spec.reloadDuration : 0;
      this.animState = this.playerController.updateAnimation(dt, {
        speed: this.playerSpeed,
        maxRunSpeed: 8.6,
        turnDelta: this.playerYaw - prevYaw,
        grounded: this.playerGrounded,
        verticalVel: this.playerVelY,
        justLanded,
        weapon: this.equippedWeapon,
        aiming: isAiming,
        shootFlashTimer: this.shootFlashTimer,
        reloading: this.reloading,
        reloadProgress: reloadProg,
      });

      // Check enterable zones for Free Roam / Mission Battle
      this.advanceMissionTrigger('enter', this.playerX, this.playerZ);
      this.advanceMissionTrigger('extract', this.playerX, this.playerZ);
    }

    // Update vehicles & NPCs
    this.vehicles.update(dt, this.city.obstacles, { x: this.playerX, z: this.playerZ }, this.wanted.stars);
    if (this.wanted.stars > 0) {
      this.npcs.ensurePoliceCount(this.wanted.stars, this.playerX, this.playerZ);
    }

    const npcStatus = this.npcs.update(
      dt,
      this.playerX,
      this.playerZ,
      this.health <= 0,
      this.wanted.stars,
      this.city.obstacles,
      (shot) => {
        this.particles.burst(shot.fromX, 1.3, shot.fromZ, 3, 0xfbbf24, 3);
        if (shot.hitsPlayer) {
          // Slight evasion factor when sprinting or driving
          const hitChance = this.currentVehicle ? 0.35 : this.playerSpeed > 6 ? 0.55 : 0.78;
          if (Math.random() <= hitChance) {
            this.health = Math.max(0, this.health - shot.damage);
            this.cameraTrauma = Math.min(0.85, this.cameraTrauma + 0.35);
            this.audio.playHit(true);
            this.particles.burst(this.playerX, 1.2, this.playerZ, 8, 0xef4444, 4);
            if (this.health <= 0) {
              this.victory = false;
              this.outcomeReason = 'Defeated in combat';
              this.setGameState('gameover');
            }
          }
        } else if (shot.hitNpc) {
          const killed = this.npcs.damageNpc(shot.hitNpc, shot.damage);
          if (killed && shot.hitNpc.role === 'hostile') {
            this.mission.allyScore++;
            if (this.mode === 'team_battle' && this.mission.allyScore >= this.mission.targetScore) {
              this.victory = true;
              this.addMoney(this.mission.rewardCash);
              this.outcomeReason = `+$${this.mission.rewardCash}`;
              this.setGameState('gameover');
            }
          }
        }
      },
    );

    if (this.mode === 'team_battle' && !this.mission.completed) {
      const activeHostiles = this.npcs.npcs.filter((n) => n.role === 'hostile' && !n.dead).length;
      if (activeHostiles < 4) {
        this.npcs.spawnHostileWave(3, this.playerX, this.playerZ);
      }
      if (this.mission.allyScore >= this.mission.targetScore) {
        this.victory = true;
        this.addMoney(this.mission.rewardCash);
        this.outcomeReason = `+$${this.mission.rewardCash}`;
        this.setGameState('gameover');
      }
    }

    this.wanted = updateWantedTracker(this.wanted, dt, npcStatus.policeSeeingPlayer);
    this.particles.update(dt);

    // Smooth camera follow + wall pull-in raycast + trauma shake
    this.updateCamera(dt);

    // Throttle HUD emissions to <= 10Hz
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.1) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private updateCamera(dt: number) {
    const isAiming = (this.mouseAim || this.touchAim) && !this.currentVehicle;
    const dist = this.currentVehicle ? 8.2 : isAiming ? 3.2 : 5.6;
    const targetHeight = this.currentVehicle ? 1.85 : 1.55;
    const shoulderOffset = isAiming ? 0.65 : 0.35;

    _vec3A.set(this.playerX, this.playerY + targetHeight, this.playerZ);
    const camOffX = Math.sin(this.camYaw) * Math.cos(this.camPitch) * dist + Math.cos(this.camYaw) * shoulderOffset;
    const camOffY = Math.sin(this.camPitch) * dist + 0.85;
    const camOffZ = Math.cos(this.camYaw) * Math.cos(this.camPitch) * dist - Math.sin(this.camYaw) * shoulderOffset;

    _vec3B.set(this.playerX + camOffX, Math.max(0.8, this.playerY + targetHeight + camOffY), this.playerZ + camOffZ);

    // Wall pull-in raycast so camera never clips behind city buildings
    _vec3C.subVectors(_vec3B, _vec3A);
    const desiredLen = _vec3C.length();
    if (desiredLen > 0.1) {
      _vec3C.normalize();
      _raycaster.set(_vec3A, _vec3C);
      _raycaster.far = desiredLen;
      const hits = _raycaster.intersectObjects(this.city.environmentMeshes, false);
      if (hits.length > 0 && hits[0].distance > 1.0) {
        _vec3B.copy(_vec3A).addScaledVector(_vec3C, hits[0].distance - 0.45);
      }
    }

    const dampK = 1 - Math.exp(-12 * dt);
    this.camPos.lerp(_vec3B, dampK);
    this.camLook.lerp(_vec3A, dampK);

    // Trauma shake
    const shake = this.cameraTrauma * this.cameraTrauma * 0.25;
    this.camera.position.set(
      this.camPos.x + (Math.random() - 0.5) * shake,
      this.camPos.y + (Math.random() - 0.5) * shake,
      this.camPos.z + (Math.random() - 0.5) * shake,
    );
    this.camera.lookAt(this.camLook);

    const targetFov = this.currentVehicle
      ? 60 + Math.min(10, Math.abs(this.currentVehicle.speed) * 0.35)
      : isAiming
        ? 46
        : 60;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 10, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  private getPickupDisplayName(kind: WeaponPickupData['weaponId']): string {
    if (kind === 'cash') return '$120';
    if (kind === 'medkit') return 'HP +45';
    return WEAPON_SPECS[kind].name;
  }

  private emitHud() {
    const pickup = this.findNearestPickup();
    const veh = this.findNearestVehicle();
    const interactable = this.findNearestInteractable();
    const activeStep = this.mission.steps[this.mission.activeStepIndex];

    const blips: MinimapBlip[] = [];
    for (const n of this.npcs.npcs) {
      if (n.dead) continue;
      if (n.role === 'hostile') blips.push({ x: n.x, z: n.z, kind: 'enemy' });
      else if (n.role === 'police') blips.push({ x: n.x, z: n.z, kind: 'police' });
      else if (n.role === 'friendly') blips.push({ x: n.x, z: n.z, kind: 'ally' });
    }
    for (const p of this.pickups) {
      if (!p.data.collected) {
        blips.push({ x: p.data.x, z: p.data.z, kind: p.data.weaponId === 'cash' ? 'cash' : 'pickup' });
      }
    }
    for (const v of this.vehicles.vehicles) {
      if (!v.occupiedByPlayer) blips.push({ x: v.x, z: v.z, kind: 'vehicle' });
    }

    const spec = WEAPON_SPECS[this.equippedWeapon];
    this.callbacks.onHudUpdate({
      health: Math.round(this.health),
      maxHealth: this.maxHealth,
      money: this.money,
      score: Math.round(this.score),
      eliminations: this.eliminations,
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      mode: this.mode,
      missionId: this.missionId,
      equippedWeapon: this.equippedWeapon,
      inventory: this.inventory,
      reloading: this.reloading,
      reloadProgress:
        this.reloading && spec.reloadDuration > 0 ? 1 - this.reloadTimer / spec.reloadDuration : 0,
      wantedStars: this.wanted.stars,
      wantedCooldownRatio: this.wanted.stars > 0 ? Math.min(1, this.wanted.evadeTimer / 5) : 0,
      inVehicle: Boolean(this.currentVehicle),
      vehicleName: this.currentVehicle?.displayName || '',
      vehicleSpeedKmh: this.currentVehicle ? Math.round(Math.abs(this.currentVehicle.speed) * 4.2) : 0,
      nearbyPickup: pickup
        ? {
            id: pickup.data.id,
            weaponId: pickup.data.weaponId,
            name: this.getPickupDisplayName(pickup.data.weaponId),
          }
        : null,
      nearbyVehicle: veh ? { id: veh.id, name: veh.displayName } : null,
      nearbyInteractable: interactable,
      objectiveTitle: this.mission.objectiveTitle,
      objectiveDetail: activeStep
        ? `${activeStep.targetLabel} ${activeStep.currentCount}/${activeStep.requiredCount}`
        : this.mission.objectiveDetail,
      objectiveMarker: activeStep ? { x: activeStep.targetX, z: activeStep.targetZ } : null,
      wave: this.mission.wave,
      allyScore: this.mission.allyScore,
      enemyScore: this.mission.enemyScore,
      playerX: this.playerX,
      playerZ: this.playerZ,
      playerYaw: this.playerYaw,
      blips,
      toastMessage: this.toastMessage,
      animState: this.animState,
      outcomeReason: this.outcomeReason,
      victory: this.victory,
    });
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      if (this.gameState === 'playing') e.preventDefault();
    }
    this.keys.add(e.code);

    if (this.gameState !== 'playing') return;
    this.audio.unlock();

    if (e.code === 'Space') this.triggerJump();
    if (e.code === 'KeyR') this.triggerReload();
    if (e.code === 'KeyE' || e.code === 'KeyF') this.triggerContextAction();
    if (e.code === 'KeyQ') this.cycleWeapon();
    if (e.code === 'Digit1') this.equipWeapon('fists');
    if (e.code === 'Digit2') this.equipWeapon('pistol');
    if (e.code === 'Digit3') this.equipWeapon('rifle');
    if (e.code === 'Digit4') this.equipWeapon('shotgun');
    if (e.code === 'KeyP' || e.code === 'Escape') this.togglePause();
    if (e.code === 'KeyM') this.toggleMute();
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onBlur = () => {
    this.keys.clear();
    this.mouseFire = false;
    this.mouseAim = false;
    this.touchFire = false;
    this.touchAim = false;
    this.pointerDragging = false;
  };

  private onPointerDown = (e: PointerEvent) => {
    if (this.gameState !== 'playing') return;
    if (e.target !== this.renderer.domElement) return;
    this.audio.unlock();
    if (e.button === 0) {
      this.pointerDragging = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    } else if (e.button === 2) {
      this.mouseAim = true;
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.pointerDragging || this.gameState !== 'playing') return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.addCameraLookDelta(dx, dy);
  };

  private onPointerUp = (e: PointerEvent) => {
    if (e.button === 0) this.pointerDragging = false;
    if (e.button === 2) this.mouseAim = false;
  };

  private onResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.render(this.scene, this.camera);
  };

  private attachEvents() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('resize', this.onResize);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('resize', this.onResize);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);

    this.playerController.dispose();
    this.npcs.clear();
    this.vehicles.clear();
    this.particles.dispose();
    this.city.dispose();
    this.textures.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
