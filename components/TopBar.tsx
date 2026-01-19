'use client';

import { usePatternStore } from '@/lib/store';
import { useCallback, useEffect, useState, useMemo, useRef } from 'react';
import { audioEngine } from '@/lib/audioEngine';
import { Play, Pause, Square, RefreshCw, ChevronLeft } from 'lucide-react';
import { getLevelColors } from '@/lib/levelColors';
import { getPatternTemporalLength } from '@/lib/types';

export function TopBar() {
  const transport = usePatternStore((state) => state.transport);
  const selection = usePatternStore((state) => state.selection);
  const patterns = usePatternStore((state) => state.patterns);
  const levels = usePatternStore((state) => state.levels);
  const setPlaying = usePatternStore((state) => state.setPlaying);
  const setBpm = usePatternStore((state) => state.setBpm);
  const setCurrentBeat = usePatternStore((state) => state.setCurrentBeat);
  const toggleLoop = usePatternStore((state) => state.toggleLoop);
  const compilePattern = usePatternStore((state) => state.compilePattern);
  const compileArrangement = usePatternStore((state) => state.compileArrangement);
  const arrangement = usePatternStore((state) => state.arrangement);
  const projects = usePatternStore((state) => state.projects);
  const currentProjectId = usePatternStore((state) => state.currentProjectId);
  const closeProject = usePatternStore((state) => state.closeProject);
  const renameProject = usePatternStore((state) => state.renameProject);

  const currentProject = currentProjectId ? projects[currentProjectId] : null;

  const [audioInitialized, setAudioInitialized] = useState(false);
  const [playingMode, setPlayingMode] = useState<'pattern' | 'arrangement' | null>(null);
  const playingPatternId = useRef<string | null>(null);
  const [isEditingName, setIsEditingName] = useState(false);
  const [editName, setEditName] = useState('');
  const nameInputRef = useRef<HTMLInputElement>(null);

  // Local state for BPM input to allow free typing
  const [bpmInput, setBpmInput] = useState(transport.bpm.toString());
  const [isBpmFocused, setIsBpmFocused] = useState(false);

  // Sync bpmInput with transport.bpm when not focused
  useEffect(() => {
    if (!isBpmFocused) {
      setBpmInput(transport.bpm.toString());
    }
  }, [transport.bpm, isBpmFocused]);

  // Handle project name editing
  const handleStartEditName = useCallback(() => {
    if (currentProject) {
      setEditName(currentProject.name);
      setIsEditingName(true);
      setTimeout(() => {
        nameInputRef.current?.focus();
        nameInputRef.current?.select();
      }, 0);
    }
  }, [currentProject]);

  const handleSaveName = useCallback(() => {
    if (currentProjectId && editName.trim()) {
      renameProject(currentProjectId, editName.trim());
    }
    setIsEditingName(false);
  }, [currentProjectId, editName, renameProject]);

  const handleNameKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSaveName();
    } else if (e.key === 'Escape') {
      setIsEditingName(false);
    }
  }, [handleSaveName]);

  const handleCloseProject = useCallback(() => {
    // Stop playback before closing
    if (transport.isPlaying) {
      audioEngine.stop();
      setPlaying(false);
    }
    closeProject();
  }, [transport.isPlaying, setPlaying, closeProject]);

  // Get current level's colors for theming
  const selectedLevel = levels.find((l) => l.id === selection.selectedLevelId);
  const colors = useMemo(
    () => getLevelColors(selectedLevel?.number ?? 1),
    [selectedLevel?.number]
  );

  // Initialize audio engine on first interaction
  const initAudio = useCallback(async () => {
    if (!audioInitialized) {
      await audioEngine.initialize();
      audioEngine.setBpm(transport.bpm);
      audioEngine.setCurrentBeatCallback(setCurrentBeat);
      setAudioInitialized(true);
    }
  }, [audioInitialized, transport.bpm, setCurrentBeat]);

  // Update BPM when it changes
  useEffect(() => {
    if (audioInitialized) {
      audioEngine.setBpm(transport.bpm);
    }
  }, [transport.bpm, audioInitialized]);

  // Re-schedule events when patterns or arrangement change during playback
  useEffect(() => {
    if (!transport.isPlaying || !audioInitialized || playingMode === null) return;

    let events;
    let loopLength = 4;

    if (playingMode === 'arrangement' && arrangement.length > 0) {
      events = compileArrangement();
      const maxEnd = Math.max(...arrangement.map(a => a.startBeat + a.duration));
      loopLength = maxEnd;
    } else if (playingMode === 'pattern' && playingPatternId.current) {
      events = compilePattern(playingPatternId.current);
      const pattern = patterns[playingPatternId.current];
      loopLength = pattern?.length || 4;
    } else {
      return;
    }

    // Re-schedule without stopping playback
    audioEngine.scheduleEvents(events, loopLength, transport.loopEnabled);
  }, [patterns, arrangement, transport.isPlaying, transport.loopEnabled, audioInitialized, playingMode, compilePattern, compileArrangement]);

  const handlePlay = useCallback(async () => {
    await initAudio();

    if (transport.isPlaying) {
      audioEngine.pause();
      setPlaying(false);
      return;
    }

    // Determine what to play
    let events;
    let loopLength = 4;

    // If arrangement is focused or no pattern is selected, prefer playing arrangement
    if (selection.focusedArea === 'arrangement' && arrangement.length > 0) {
      // Play arrangement when arrangement is focused
      events = compileArrangement();
      const maxEnd = Math.max(...arrangement.map(a => a.startBeat + a.duration));
      loopLength = maxEnd;
      setPlayingMode('arrangement');
      playingPatternId.current = null;
    } else if (selection.selectedPatternId) {
      // Play selected pattern
      events = compilePattern(selection.selectedPatternId);
      const pattern = patterns[selection.selectedPatternId];
      loopLength = pattern?.length || 4;
      setPlayingMode('pattern');
      playingPatternId.current = selection.selectedPatternId;
    } else if (arrangement.length > 0) {
      // No pattern selected - play arrangement
      events = compileArrangement();
      const maxEnd = Math.max(...arrangement.map(a => a.startBeat + a.duration));
      loopLength = maxEnd;
      setPlayingMode('arrangement');
      playingPatternId.current = null;
    } else {
      // Nothing to play
      return;
    }

    audioEngine.scheduleEvents(events, loopLength, transport.loopEnabled);
    audioEngine.play();
    setPlaying(true);
  }, [
    transport.isPlaying,
    transport.loopEnabled,
    selection,
    arrangement,
    patterns,
    compilePattern,
    compileArrangement,
    setPlaying,
    initAudio,
  ]);

  const handleStop = useCallback(() => {
    audioEngine.stop();
    setPlaying(false);
    setPlayingMode(null);
    playingPatternId.current = null;
  }, [setPlaying]);

  const handleBpmChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setBpmInput(e.target.value);
    },
    []
  );

  const commitBpm = useCallback(() => {
    const value = parseInt(bpmInput, 10);
    if (!isNaN(value) && value >= 20 && value <= 300) {
      setBpm(value);
    } else {
      // Reset to current BPM if invalid
      setBpmInput(transport.bpm.toString());
    }
    setIsBpmFocused(false);
  }, [bpmInput, setBpm, transport.bpm]);

  const handleBpmKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        commitBpm();
        (e.target as HTMLInputElement).blur();
      } else if (e.key === 'Escape') {
        setBpmInput(transport.bpm.toString());
        setIsBpmFocused(false);
        (e.target as HTMLInputElement).blur();
      }
    },
    [commitBpm, transport.bpm]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;

      if (e.code === 'Space') {
        e.preventDefault();
        handlePlay();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handlePlay]);

  return (
    <div
      className="h-14 flex items-center justify-between px-4 level-transition"
      style={{
        background: 'linear-gradient(to right, #121925, #141b29, #121925)',
        borderBottom: '1px solid rgba(100, 140, 200, 0.15)',
      }}
    >
      {/* Logo and Project Name */}
      <div className="flex items-center gap-3">
        {/* Back to Projects button */}
        <button
          onClick={handleCloseProject}
          className="flex items-center gap-1 px-2 py-1 rounded-lg transition-all duration-200 hover:bg-white/5"
          style={{ color: 'rgba(140, 160, 200, 0.7)' }}
          title="Back to Projects"
        >
          <ChevronLeft className="w-4 h-4" />
          <span className="text-sm">Projects</span>
        </button>

        <div
          className="w-px h-6"
          style={{ background: 'rgba(100, 140, 200, 0.2)' }}
        />

        {/* Project Name */}
        {isEditingName ? (
          <input
            ref={nameInputRef}
            type="text"
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            onBlur={handleSaveName}
            onKeyDown={handleNameKeyDown}
            className="bg-transparent border-b text-white font-medium outline-none px-1 py-0.5"
            style={{ borderColor: 'rgba(100, 140, 200, 0.5)' }}
          />
        ) : (
          <button
            onClick={handleStartEditName}
            className="text-lg font-bold hover:opacity-80 transition-opacity cursor-text"
            style={{
              background: 'linear-gradient(135deg, hsl(220, 80%, 70%), hsl(260, 70%, 75%))',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text',
            }}
            title="Click to rename project"
          >
            {currentProject?.name || 'Pattern Music'}
          </button>
        )}
      </div>

      {/* Transport Controls */}
      <div className="flex items-center gap-4">
        {/* Stop */}
        <button
          onClick={handleStop}
          className="w-10 h-10 flex items-center justify-center rounded transition-all duration-200"
          style={{
            background: 'rgba(60, 80, 120, 0.3)',
            color: 'rgba(180, 195, 220, 0.8)',
          }}
          title="Stop"
        >
          <Square className="w-5 h-5" fill="currentColor" />
        </button>

        {/* Play/Pause */}
        <button
          onClick={handlePlay}
          className="w-12 h-12 flex items-center justify-center rounded-full transition-all duration-200 btn-glow"
          style={{
            background: transport.isPlaying
              ? `linear-gradient(135deg, ${colors.primary}, ${colors.primaryHover})`
              : 'linear-gradient(135deg, hsl(220, 80%, 50%), hsl(250, 70%, 55%))',
            color: 'white',
            boxShadow: transport.isPlaying
              ? `0 0 25px -2px ${colors.primary}`
              : '0 0 20px -4px hsl(220, 80%, 50%)',
          }}
          title={transport.isPlaying ? 'Pause' : 'Play'}
        >
          {transport.isPlaying ? (
            <Pause className="w-6 h-6" fill="currentColor" />
          ) : (
            <Play className="w-6 h-6" fill="currentColor" />
          )}
        </button>

        {/* Loop Toggle */}
        <button
          onClick={toggleLoop}
          className="w-10 h-10 flex items-center justify-center rounded transition-all duration-200"
          style={{
            background: transport.loopEnabled
              ? colors.bgTint
              : 'rgba(60, 80, 120, 0.2)',
            color: transport.loopEnabled
              ? colors.primary
              : 'rgba(140, 160, 200, 0.5)',
            borderWidth: 1,
            borderStyle: 'solid',
            borderColor: transport.loopEnabled ? colors.border : 'transparent',
          }}
          title={transport.loopEnabled ? 'Loop On' : 'Loop Off'}
        >
          <RefreshCw className="w-5 h-5" />
        </button>
      </div>

      {/* BPM Control */}
      <div className="flex items-center gap-3">
        <label style={{ color: 'rgba(140, 160, 200, 0.7)' }} className="text-sm">BPM</label>
        <input
          type="text"
          inputMode="numeric"
          value={bpmInput}
          onChange={handleBpmChange}
          onFocus={() => setIsBpmFocused(true)}
          onBlur={commitBpm}
          onKeyDown={handleBpmKeyDown}
          className="w-16 px-2 py-1 rounded text-white text-center text-sm focus:outline-none transition-all duration-200"
          style={{
            background: 'rgba(60, 80, 120, 0.25)',
            borderWidth: 1,
            borderStyle: 'solid',
            borderColor: 'rgba(100, 140, 200, 0.2)',
          }}
        />

        {/* Current Beat Display */}
        <div
          className="ml-4 px-3 py-1 rounded text-sm font-mono min-w-[60px] text-center"
          style={{
            background: 'rgba(60, 80, 120, 0.2)',
            color: transport.isPlaying ? colors.primary : 'rgba(140, 160, 200, 0.6)',
          }}
        >
          {transport.currentBeat.toFixed(1)}
        </div>
      </div>
    </div>
  );
}
