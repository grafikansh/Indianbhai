import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CharacterModal } from './components/CharacterModal';
import { CreditsModal } from './components/CreditsModal';
import { GameHud } from './components/GameHud';
import { MainMenu } from './components/MainMenu';
import { PauseAndOutcomeModal } from './components/PauseAndOutcomeModal';
import { SettingsModal } from './components/SettingsModal';
import { IndianBhaiEngine } from './game/engine';
import { BUILTIN_CHARACTERS, createInitialInventory } from './game/rules';
import {
  loadActiveCharacterId,
  loadCustomCharacters,
  loadSettings,
  saveActiveCharacterId,
  saveCustomCharacters,
  saveSettings,
} from './game/storage';
import { CharacterPreset, GameMode, GameSettings, GameState, HudSnapshot } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  health: 100,
  maxHealth: 100,
  score: 0,
  eliminations: 0,
  elapsedSeconds: 0,
  mode: 'free_roam',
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
  objectiveTitle: 'Explore INDIANBHAI City',
  objectiveDetail: 'Explore the city',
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

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<IndianBhaiEngine | null>(null);

  const [gameState, setGameState] = useState<GameState>('loading');
  const [selectedMode, setSelectedMode] = useState<GameMode>('free_roam');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [customChars, setCustomChars] = useState<CharacterPreset[]>(() => loadCustomCharacters());
  const [activeCharId, setActiveCharId] = useState<string>(() => loadActiveCharacterId());
  const [muted, setMuted] = useState(false);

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
      onReady: () => {},
    });
    engineRef.current = engine;

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const modeParam = params.get('mode') as GameMode | null;
      const startMode = modeParam || 'free_roam';
      setSelectedMode(startMode);
      engine.startNewGame(startMode);
    }

    // Apply persisted custom or selected character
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

  const handleStart = useCallback((mode: GameMode) => {
    setSelectedMode(mode);
    setShowCharacters(false);
    setShowSettings(false);
    setShowCredits(false);
    engineRef.current?.startNewGame(mode);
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
          <div className="mt-2 text-sm font-medium text-slate-300">Created by Ansh</div>
          <div className="mt-6 h-1.5 w-48 overflow-hidden rounded-full bg-slate-800">
            <div className="h-full w-2/3 animate-pulse bg-amber-500" />
          </div>
          <div className="mt-2 text-xs text-slate-400">Loading 3D Open World...</div>
        </div>
      )}

      {/* Main Menu */}
      {gameState === 'title' && (
        <MainMenu
          selectedMode={selectedMode}
          onSelectMode={setSelectedMode}
          activeCharacter={activeCharacter}
          onStart={handleStart}
          onOpenCharacters={() => setShowCharacters(true)}
          onOpenSettings={() => setShowSettings(true)}
          onOpenCredits={() => setShowCredits(true)}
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
        onRestart={() => handleStart(selectedMode)}
        onOpenSettings={() => setShowSettings(true)}
        onMainMenu={() => engineRef.current?.setGameState('title')}
      />

      {/* Sub-Modals */}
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
