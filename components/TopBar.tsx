'use client';

import { usePatternStore } from '@/lib/store';
import { useCallback, useEffect, useState } from 'react';
import { audioEngine } from '@/lib/audioEngine';
import { Play, Pause, Square, RefreshCw } from 'lucide-react';

export function TopBar() {
  const transport = usePatternStore((state) => state.transport);
  const selection = usePatternStore((state) => state.selection);
  const patterns = usePatternStore((state) => state.patterns);
  const setPlaying = usePatternStore((state) => state.setPlaying);
  const setBpm = usePatternStore((state) => state.setBpm);
  const setCurrentBeat = usePatternStore((state) => state.setCurrentBeat);
  const toggleLoop = usePatternStore((state) => state.toggleLoop);
  const compilePattern = usePatternStore((state) => state.compilePattern);
  const compileArrangement = usePatternStore((state) => state.compileArrangement);
  const arrangement = usePatternStore((state) => state.arrangement);

  const [audioInitialized, setAudioInitialized] = useState(false);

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

    if (selection.selectedPatternId) {
      // Play selected pattern
      events = compilePattern(selection.selectedPatternId);
      const pattern = patterns[selection.selectedPatternId];
      loopLength = pattern?.length || 4;
    } else if (arrangement.length > 0) {
      // No pattern selected - play arrangement
      events = compileArrangement();
      const maxEnd = Math.max(...arrangement.map(a => a.startBeat + a.duration));
      loopLength = maxEnd;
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
  }, [setPlaying]);

  const handleBpmChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = parseInt(e.target.value, 10);
      if (!isNaN(value)) {
        setBpm(value);
      }
    },
    [setBpm]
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
    <div className="h-14 bg-zinc-900 border-b border-zinc-700 flex items-center justify-between px-4">
      {/* Logo */}
      <div className="flex items-center gap-3">
        <div className="text-lg font-bold text-white">Pattern Music</div>
      </div>

      {/* Transport Controls */}
      <div className="flex items-center gap-4">
        {/* Stop */}
        <button
          onClick={handleStop}
          className="w-10 h-10 flex items-center justify-center bg-zinc-800 hover:bg-zinc-700 rounded text-zinc-300 hover:text-white transition-colors"
          title="Stop"
        >
          <Square className="w-5 h-5" fill="currentColor" />
        </button>

        {/* Play/Pause */}
        <button
          onClick={handlePlay}
          className="w-12 h-12 flex items-center justify-center bg-emerald-600 hover:bg-emerald-500 rounded-full text-white transition-colors"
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
          className={`w-10 h-10 flex items-center justify-center rounded transition-colors ${
            transport.loopEnabled
              ? 'bg-emerald-600 text-white'
              : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700 hover:text-zinc-300'
          }`}
          title={transport.loopEnabled ? 'Loop On' : 'Loop Off'}
        >
          <RefreshCw className="w-5 h-5" />
        </button>
      </div>

      {/* BPM Control */}
      <div className="flex items-center gap-3">
        <label className="text-zinc-400 text-sm">BPM</label>
        <input
          type="number"
          value={transport.bpm}
          onChange={handleBpmChange}
          min={20}
          max={300}
          className="w-16 px-2 py-1 bg-zinc-800 border border-zinc-700 rounded text-white text-center text-sm focus:outline-none focus:border-emerald-500"
        />

        {/* Current Beat Display */}
        <div className="ml-4 px-3 py-1 bg-zinc-800 rounded text-zinc-300 text-sm font-mono min-w-[60px] text-center">
          {transport.currentBeat.toFixed(1)}
        </div>
      </div>
    </div>
  );
}
