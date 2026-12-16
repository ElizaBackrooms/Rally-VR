import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { LockerTab, SkinLocker } from './components/SkinLocker';
import { GameOverModal, PauseModal } from './components/StatusModals';
import { TitleScreen } from './components/TitleScreen';
import {
  CustomStudioState,
  loadCustomStudioState,
  saveCustomStudioState,
} from './game/customStudio';
import { createMatchState, DifficultyLevel, GameMode } from './game/rules';
import { loadSkinSelection, saveSkinSelection, SkinSelection } from './game/skins';
import { HudSnapshot, LockerFocus, PingPongEngine } from './three/PingPongEngine';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  match: createMatchState('match', 5, 2),
  rallyPhase: 'serve_wait',
  lastShotSpeedKmh: 0,
  lastShotSpinRpm: 0,
  spinLabel: 'FLAT',
  vrSupported: false,
  vrActive: false,
  leftHanded: false,
  vrComfortFov: false,
  calloutText: 'YOUR SERVE',
  calloutSeq: 0,
};

function focusForTab(tab: LockerTab): LockerFocus {
  if (tab === 'table' || tab === 'ball' || tab === 'paddle' || tab === 'arena') {
    return tab;
  }
  return 'table';
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<PingPongEngine | null>(null);

  const [skins, setSkins] = useState<SkinSelection>(() => loadSkinSelection());
  const [customStudio, setCustomStudio] = useState<CustomStudioState>(() =>
    loadCustomStudioState(),
  );
  const [difficulty, setDifficulty] = useState<DifficultyLevel>(5);
  const [mode, setMode] = useState<GameMode>('match');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);

  const [lockerOpen, setLockerOpen] = useState(false);
  const [lockerTab, setLockerTab] = useState<LockerTab>('table');
  const lockerReturnPhaseRef = useRef<'title' | 'playing' | 'paused' | 'gameover'>('title');

  // Keep latest values in refs so keyboard handlers & WebGL effect never tear down the canvas
  const difficultyRef = useRef(difficulty);
  difficultyRef.current = difficulty;
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const phaseRef = useRef(hud.phase);
  phaseRef.current = hud.phase;
  const lockerOpenRef = useRef(lockerOpen);
  lockerOpenRef.current = lockerOpen;
  const lockerTabRef = useRef(lockerTab);
  lockerTabRef.current = lockerTab;

  // Mount Three.js engine once (useEffect(..., []))
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const initialSkins = loadSkinSelection();
    const initialStudio = loadCustomStudioState();
    const engine = new PingPongEngine(mount, initialSkins, initialStudio, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;

    // Support ?autostart=1 query param for instant match launch
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startMatch('match', difficultyRef.current);
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStartGame = useCallback((selectedMode: GameMode) => {
    setMode(selectedMode);
    setLockerOpen(false);
    engineRef.current?.setLockerFocus('none');
    engineRef.current?.startMatch(selectedMode, difficultyRef.current);
  }, []);

  const handleOpenLocker = useCallback((initialTab?: LockerTab) => {
    const currentPhase = phaseRef.current;
    lockerReturnPhaseRef.current = currentPhase;
    if (currentPhase === 'playing') {
      engineRef.current?.setPhase('paused');
    }
    const tabToOpen = initialTab ?? lockerTabRef.current;
    setLockerTab(tabToOpen);
    setLockerOpen(true);
    engineRef.current?.setLockerFocus(focusForTab(tabToOpen));
  }, []);

  const handleCloseLocker = useCallback(() => {
    setLockerOpen(false);
    engineRef.current?.setLockerFocus('none');
    if (lockerReturnPhaseRef.current === 'playing') {
      engineRef.current?.setPhase('playing');
    }
  }, []);

  const handleUpdateSkins = useCallback((next: SkinSelection) => {
    setSkins(next);
    saveSkinSelection(next);
    engineRef.current?.applySkins(next);
    engineRef.current?.playUiClick();
  }, []);

  const handleUpdateCustomStudio = useCallback((next: CustomStudioState) => {
    setCustomStudio(next);
    saveCustomStudioState(next);
    engineRef.current?.applyCustomStudio(next);
    engineRef.current?.playUiClick();
  }, []);

  const handleSelectDifficulty = useCallback((next: DifficultyLevel) => {
    setDifficulty(next);
    engineRef.current?.playUiClick();
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      engineRef.current?.setMuted(next);
      return next;
    });
  }, []);

  // Global keyboard shortcuts (ignores typing inside studio form inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;

      const targetTag = (e.target as HTMLElement | null)?.tagName;
      if (targetTag === 'INPUT' || targetTag === 'TEXTAREA' || targetTag === 'SELECT') {
        if (e.code === 'Escape' && lockerOpenRef.current) {
          handleCloseLocker();
        }
        return;
      }

      if (phaseRef.current === 'title' && !lockerOpenRef.current) {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          handleStartGame('match');
          return;
        }
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (lockerOpenRef.current) {
          handleCloseLocker();
          return;
        }
        if (phaseRef.current === 'playing') {
          engineRef.current?.setPhase('paused');
        } else if (phaseRef.current === 'paused') {
          engineRef.current?.setPhase('playing');
        }
        return;
      }

      if (e.code === 'KeyM') {
        handleToggleMute();
      } else if (e.code === 'KeyC') {
        if (lockerOpenRef.current) {
          handleCloseLocker();
        } else {
          handleOpenLocker();
        }
      } else if (e.code === 'KeyH') {
        engineRef.current?.toggleLeftHanded();
      } else if (e.code === 'KeyV') {
        engineRef.current?.toggleVrComfortFov();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleCloseLocker, handleOpenLocker, handleStartGame, handleToggleMute]);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-zinc-950">
      {/* Isolated WebGL mount node outside all re-rendering HUD siblings */}
      <div ref={canvasMountRef} className="fixed inset-0 w-full h-full" />

      {/* Title Screen */}
      {hud.phase === 'title' && !lockerOpen && (
        <TitleScreen
          difficulty={difficulty}
          onSelectDifficulty={handleSelectDifficulty}
          onStartGame={handleStartGame}
          onOpenLocker={(tab) => handleOpenLocker(tab)}
          skins={skins}
          vrSupported={hud.vrSupported}
          onEnterVR={() => {
            handleStartGame('match');
            engineRef.current?.enterVR();
          }}
        />
      )}

      {/* Playing HUD */}
      {hud.phase === 'playing' && !lockerOpen && (
        <GameHud
          hud={hud}
          muted={muted}
          onToggleMute={handleToggleMute}
          onPause={() => engineRef.current?.setPhase('paused')}
          onOpenLocker={() => handleOpenLocker()}
          onToggleHand={() => engineRef.current?.toggleLeftHanded()}
          onToggleVrFov={() => engineRef.current?.toggleVrComfortFov()}
          onEnterVR={() => engineRef.current?.enterVR()}
          onQuickAction={(intent) => engineRef.current?.triggerPlayerAction(intent)}
        />
      )}

      {/* Pause Modal */}
      {hud.phase === 'paused' && !lockerOpen && (
        <PauseModal
          onResume={() => engineRef.current?.setPhase('playing')}
          onRestart={() => handleStartGame(modeRef.current)}
          onOpenLocker={() => handleOpenLocker()}
          onReturnTitle={() => {
            setLockerOpen(false);
            engineRef.current?.setLockerFocus('none');
            engineRef.current?.setPhase('title');
          }}
        />
      )}

      {/* Match Victory / Defeat Modal */}
      {hud.phase === 'gameover' && !lockerOpen && (
        <GameOverModal
          match={hud.match}
          onPlayAgain={() => handleStartGame(modeRef.current)}
          onOpenLocker={() => handleOpenLocker()}
          onReturnTitle={() => {
            setLockerOpen(false);
            engineRef.current?.setLockerFocus('none');
            engineRef.current?.setPhase('title');
          }}
        />
      )}

      {/* Collapsible Bottom Studio Skin Locker, 50 Open Brands & Custom Upload/Floor Studio */}
      <SkinLocker
        open={lockerOpen}
        activeTab={lockerTab}
        onChangeTab={setLockerTab}
        skins={skins}
        onUpdateSkins={handleUpdateSkins}
        customStudio={customStudio}
        onUpdateCustomStudio={handleUpdateCustomStudio}
        onClose={handleCloseLocker}
        onFocusChange={(focus) => engineRef.current?.setLockerFocus(focus)}
      />
    </main>
  );
}
