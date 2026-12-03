import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CharacterModal } from './components/CharacterModal';
import { CreditsModal } from './components/CreditsModal';
import { GameHud } from './components/GameHud';
import { MainMenu } from './components/MainMenu';
import { MissionsModal } from './components/MissionsModal';
import { PauseAndOutcomeModal } from './components/PauseAndOutcomeModal';
import { SettingsModal } from './components/SettingsModal';
import { ShopModal } from './components/ShopModal';
import { IndianBhaiEngine } from './game/engine';
import { BUILTIN_CHARACTERS, createInitialInventory } from './game/rules';
import {
  loadActiveCharacterId,
  loadCustomCharacters,
  loadMoney,
  loadOwnedWeapons,
  loadSettings,
  saveActiveCharacterId,
  saveCustomCharacters,
  saveSettings,
} from './game/storage';
import {
  CharacterPreset,
  GameMode,
  GameSettings,
  GameState,
  HudSnapshot,
  MissionId,
  WeaponId,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  health: 100,
  maxHealth: 100,
  money: 300,
  score: 0,
  eliminations: 0,
  elapsedSeconds: 0,
  mode: 'free_roam',
  missionId: 'marine_gold',
  equippedWeapon: 'fists',
  inventory: createInitialInventory('free_roam'),
  reloading: false,
  reloadProgress: 0,
  wantedStars: 0,
  wantedCooldownRatio: 0,
  inVehicle: false,
  vehicleName: '',
  vehicleSpeedKmh: 0,
  nearbyPickup: null,
  nearbyVehicle: null,
  nearbyInteractable: null,
  objectiveTitle: 'Free Roam',
  objectiveDetail: 'Chai Bazaar',
  objectiveMarker: null,
  wave: 1,
  allyScore: 0,
  enemyScore: 0,
  playerX: 0,
  playerZ: 14,
  playerYaw: Math.PI,
  blips: [],
  toastMessage: null,
  animState: 'idle',
  outcomeReason: '',
  victory: false,
};

function requestLandscapeFullscreen() {
  try {
    const docEl = document.documentElement;
    if (!document.fullscreenElement && docEl.requestFullscreen) {
      docEl.requestFullscreen().catch(() => {});
    }
    const orientation = (screen as unknown as { orientation?: { lock?: (o: string) => Promise<void> } }).orientation;
    orientation?.lock?.('landscape').catch(() => {});
  } catch {
    // Graceful no-op when fullscreen/orientation lock is blocked
  }
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<IndianBhaiEngine | null>(null);

  const [gameState, setGameState] = useState<GameState>('loading');
  const [selectedMode, setSelectedMode] = useState<GameMode>('free_roam');
  const [selectedMissionId, setSelectedMissionId] = useState<MissionId>('marine_gold');
  const [hud, setHud] = useState<HudSnapshot>(() => ({
    ...INITIAL_HUD,
    money: loadMoney(),
  }));
  const [money, setMoney] = useState<number>(() => loadMoney());
  const [ownedWeapons, setOwnedWeapons] = useState<WeaponId[]>(() => loadOwnedWeapons());
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [customChars, setCustomChars] = useState<CharacterPreset[]>(() => loadCustomCharacters());
  const [activeCharId, setActiveCharId] = useState<string>(() => loadActiveCharacterId());
  const [muted, setMuted] = useState(false);

  const [showMissions, setShowMissions] = useState(false);
  const [showShop, setShowShop] = useState(false);
  const [showCharacters, setShowCharacters] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showCredits, setShowCredits] = useState(false);

  const allCharacters = useMemo(() => [...BUILTIN_CHARACTERS, ...customChars], [customChars]);
  const activeCharacter = useMemo(
    () => allCharacters.find((c) => c.id === activeCharId) || BUILTIN_CHARACTERS[0],
    [allCharacters, activeCharId],
  );

  // Mount Three.js engine once inside isolated ref container
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const initialSettings = loadSettings();
    const engine = new IndianBhaiEngine(mount, initialSettings, {
      onHudUpdate: (snap) => setHud(snap),
      onStateChange: (next) => setGameState(next),
      onEconomyChange: (nextMoney, nextOwned) => {
        setMoney(nextMoney);
        setOwnedWeapons(nextOwned);
      },
      onReady: () => {},
    });
    engineRef.current = engine;

    const econ = engine.getEconomy();
    setMoney(econ.money);
    setOwnedWeapons(econ.ownedWeapons);

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const modeParam = params.get('mode') as GameMode | null;
      const missionParam = params.get('mission') as MissionId | null;
      const startMode = modeParam || 'free_roam';
      setSelectedMode(startMode);
      if (missionParam) setSelectedMissionId(missionParam);
      engine.startNewGame(startMode, missionParam || undefined);
    }

    const savedId = loadActiveCharacterId();
    const savedList = [...BUILTIN_CHARACTERS, ...loadCustomCharacters()];
    const found = savedList.find((c) => c.id === savedId);
    if (found && found.id !== BUILTIN_CHARACTERS[0].id) {
      engine.setActiveCharacter(found);
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStart = useCallback((mode: GameMode, missionId?: MissionId) => {
    requestLandscapeFullscreen();
    setSelectedMode(mode);
    if (missionId) setSelectedMissionId(missionId);
    setShowMissions(false);
    setShowShop(false);
    setShowCharacters(false);
    setShowSettings(false);
    setShowCredits(false);
    engineRef.current?.startNewGame(mode, missionId);
  }, []);

  const handleSettingsChange = useCallback((next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
    engineRef.current?.applySettings(next);
  }, []);

  const handleSelectCharacter = useCallback((preset: CharacterPreset) => {
    setActiveCharId(preset.id);
    saveActiveCharacterId(preset.id);
    engineRef.current?.setActiveCharacter(preset);
  }, []);

  const handleAddCustomCharacter = useCallback((preset: CharacterPreset) => {
    setCustomChars((prev) => {
      const next = [...prev, preset];
      saveCustomCharacters(next);
      return next;
    });
  }, []);

  const handleDeleteCustomCharacter = useCallback(
    (id: string) => {
      setCustomChars((prev) => {
        const next = prev.filter((c) => c.id !== id);
        saveCustomCharacters(next);
        return next;
      });
      if (activeCharId === id) {
        const fallback = BUILTIN_CHARACTERS[0];
        setActiveCharId(fallback.id);
        saveActiveCharacterId(fallback.id);
        engineRef.current?.setActiveCharacter(fallback);
      }
    },
    [activeCharId],
  );

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0d0f17]" data-testid="indianbhai-shell">
      {/* Isolated 3D WebGL Canvas Mount */}
      <div
        ref={canvasMountRef}
        data-testid="game-canvas-mount"
        className="absolute inset-0 h-full w-full"
      />

      {/* Loading Screen */}
      {gameState === 'loading' && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0d0f17] text-center">
          <div className="font-display text-5xl font-bold tracking-widest text-amber-400">
            INDIANBHAI
          </div>
          <div className="mt-2 text-sm font-medium text-slate-300">Ansh</div>
          <div className="mt-6 h-1.5 w-48 overflow-hidden rounded-full bg-slate-800">
            <div className="h-full w-2/3 animate-pulse bg-amber-500" />
          </div>
        </div>
      )}

      {/* Main Menu Lobby */}
      {gameState === 'title' && (
        <MainMenu
          selectedMode={selectedMode}
          money={money}
          activeCharacter={activeCharacter}
          onStart={handleStart}
          onOpenMissions={() => setShowMissions(true)}
          onOpenShop={() => setShowShop(true)}
          onOpenCharacters={() => setShowCharacters(true)}
          onOpenSettings={() => setShowSettings(true)}
          onOpenCredits={() => setShowCredits(true)}
          onRequestLandscape={requestLandscapeFullscreen}
        />
      )}

      {/* Active Gameplay HUD */}
      {gameState === 'playing' && (
        <GameHud
          hud={hud}
          settings={settings}
          muted={muted}
          onJoystick={(dx, dy) => engineRef.current?.setJoystick(dx, dy)}
          onCameraDelta={(dx, dy) => engineRef.current?.addCameraLookDelta(dx, dy)}
          onTouchControl={(name, active) => engineRef.current?.setTouchControl(name, active)}
          onJump={() => engineRef.current?.triggerJump()}
          onReload={() => engineRef.current?.triggerReload()}
          onCycleWeapon={() => engineRef.current?.cycleWeapon()}
          onContextAction={() => engineRef.current?.triggerContextAction()}
          onOpenShop={() => {
            engineRef.current?.togglePause();
            setShowShop(true);
          }}
          onRequestLandscape={requestLandscapeFullscreen}
          onPause={() => engineRef.current?.togglePause()}
          onToggleMute={() => {
            if (engineRef.current) setMuted(engineRef.current.toggleMute());
          }}
        />
      )}

      {/* Pause & Game Over Modals */}
      <PauseAndOutcomeModal
        gameState={gameState}
        hud={hud}
        onResume={() => engineRef.current?.togglePause()}
        onRestart={() => handleStart(selectedMode, selectedMissionId)}
        onOpenShop={() => setShowShop(true)}
        onOpenSettings={() => setShowSettings(true)}
        onMainMenu={() => engineRef.current?.setGameState('title')}
      />

      {/* Missions Board */}
      {showMissions && (
        <MissionsModal
          onLaunchMission={handleStart}
          onClose={() => setShowMissions(false)}
        />
      )}

      {/* Weapon & Medkit Shop */}
      {showShop && (
        <ShopModal
          money={money}
          ownedWeapons={ownedWeapons}
          health={hud.health}
          maxHealth={hud.maxHealth}
          inGame={gameState === 'playing' || gameState === 'paused'}
          onBuyWeapon={(weaponId) => engineRef.current?.buyWeapon(weaponId)}
          onBuyMedkit={() => engineRef.current?.buyMedkit()}
          onClose={() => setShowShop(false)}
        />
      )}

      {/* Characters & FBX Import */}
      {showCharacters && (
        <CharacterModal
          characters={allCharacters}
          activeCharacterId={activeCharId}
          onSelectCharacter={handleSelectCharacter}
          onAddCustomCharacter={handleAddCustomCharacter}
          onDeleteCustomCharacter={handleDeleteCustomCharacter}
          onClose={() => setShowCharacters(false)}
        />
      )}

      {showSettings && (
        <SettingsModal
          settings={settings}
          onChange={handleSettingsChange}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showCredits && <CreditsModal onClose={() => setShowCredits(false)} />}
    </div>
  );
}
