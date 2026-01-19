'use client';

import { usePatternStore } from '@/lib/store';
import { audioEngine } from '@/lib/audioEngine';
import { useCallback, useState, useRef, useEffect, DragEvent, MouseEvent, useMemo } from 'react';
import { getLevelColors, LevelColors } from '@/lib/levelColors';
import { flattenPattern, FlatAtom } from '@/lib/patternUtils';
import { Pattern } from '@/lib/types';

const PIXELS_PER_BEAT = 40;
const RULER_HEIGHT = 24;
const TRACK_HEIGHT = 48;
const HEADER_HEIGHT = 32;
const DRAG_HANDLE_HEIGHT = 8;
const TRACK_CONTROL_WIDTH = 140;

interface ArrangementTimelineProps {
  height: number;
  onDragHandleMouseDown: (e: React.MouseEvent) => void;
  isDragging: boolean;
}

interface ArrangementPatternBlockProps {
  pattern: Pattern;
  patterns: Record<string, Pattern>;
  duration: number;
  width: number;
  height: number;
  colors: LevelColors;
}

function ArrangementPatternBlock({ pattern, patterns, duration, width, height, colors }: ArrangementPatternBlockProps) {
  const atoms = useMemo(() => flattenPattern(pattern, patterns), [pattern, patterns]);

  const patternLength = pattern.visualLength;
  const isLooped = duration > patternLength;
  const loopCount = Math.ceil(duration / patternLength);

  // Calculate total beats in pattern
  const totalBeats = atoms.reduce((sum, atom) => sum + atom.length, 0);

  // If beats would be too small, render a simplified gradient
  const beatsPerPixel = totalBeats / width;
  const simplify = beatsPerPixel > 0.5; // If each beat is less than 2px

  // Render single loop content
  const renderLoopContent = (loopIndex: number, loopWidth: number) => {
    if (simplify) {
      // Simplified gradient for very small beats
      const enabledCount = atoms.filter(a => a.enabled).length;
      const density = enabledCount / atoms.length;
      return (
        <div
          key={loopIndex}
          style={{
            flex: pattern.visualLength,
            height: '100%',
            background: `linear-gradient(90deg, ${colors.beatBase} ${density * 100}%, ${colors.restBase} 100%)`,
            borderRadius: 2,
            opacity: 0.8,
          }}
        />
      );
    }

    return (
      <div
        key={loopIndex}
        style={{
          display: 'flex',
          gap: 1,
          flex: pattern.visualLength,
          height: '100%',
        }}
      >
        {atoms.map((atom, i) => (
          <div
            key={i}
            style={{
              flex: atom.length,
              minWidth: 2,
              backgroundColor: atom.enabled ? colors.beatBase : colors.restBase,
              borderRadius: 2,
              opacity: atom.enabled ? 1 : 0.4,
            }}
          />
        ))}
      </div>
    );
  };

  // Limit rendered loops for performance
  const maxLoops = Math.min(loopCount, 10);

  return (
    <div style={{ display: 'flex', gap: 1, height: '100%', padding: '2px 4px', position: 'relative' }}>
      {Array.from({ length: maxLoops }, (_, i) => {
        const loopWidth = (pattern.visualLength / duration) * width;
        return (
          <div key={i} style={{ display: 'flex', flex: pattern.visualLength, position: 'relative' }}>
            {renderLoopContent(i, loopWidth)}
            {/* Loop boundary line */}
            {isLooped && i > 0 && (
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  height: '100%',
                  width: 1,
                  background: colors.border,
                  opacity: 0.5,
                }}
              />
            )}
            {/* Loop bracket indicator */}
            {isLooped && i > 0 && (
              <div
                style={{
                  position: 'absolute',
                  left: 2,
                  top: -1,
                  width: 6,
                  height: 6,
                  borderLeft: `1px solid ${colors.text}`,
                  borderTop: `1px solid ${colors.text}`,
                  opacity: 0.5,
                }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

export function ArrangementTimeline({ height, onDragHandleMouseDown, isDragging }: ArrangementTimelineProps) {
  const arrangement = usePatternStore((state) => state.arrangement);
  const patterns = usePatternStore((state) => state.patterns);
  const transport = usePatternStore((state) => state.transport);
  const selection = usePatternStore((state) => state.selection);
  const tracks = usePatternStore((state) => state.tracks);
  const addToArrangement = usePatternStore((state) => state.addToArrangement);
  const updateArrangementItem = usePatternStore((state) => state.updateArrangementItem);
  const removeFromArrangement = usePatternStore((state) => state.removeFromArrangement);
  const setFocusedArea = usePatternStore((state) => state.setFocusedArea);
  const compileArrangement = usePatternStore((state) => state.compileArrangement);
  const setPlaying = usePatternStore((state) => state.setPlaying);
  const setCurrentBeat = usePatternStore((state) => state.setCurrentBeat);
  const setTrackMuted = usePatternStore((state) => state.setTrackMuted);
  const setTrackSolo = usePatternStore((state) => state.setTrackSolo);
  const setTrackVolume = usePatternStore((state) => state.setTrackVolume);
  const setTrackSelected = usePatternStore((state) => state.setTrackSelected);
  const ensureTrackCount = usePatternStore((state) => state.ensureTrackCount);
  const getEffectiveTrackStates = usePatternStore((state) => state.getEffectiveTrackStates);

  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [isDraggingItem, setIsDraggingItem] = useState(false);
  const [dragType, setDragType] = useState<'move' | 'resize' | null>(null);
  const [dragStartX, setDragStartX] = useState(0);
  const [dragStartY, setDragStartY] = useState(0);
  const [dragStartBeat, setDragStartBeat] = useState(0);
  const [dragStartTrack, setDragStartTrack] = useState(0);
  const [audioInitialized, setAudioInitialized] = useState(false);
  const [trackCount, setTrackCount] = useState(8);  // Start with 8 tracks to match default tracks
  const [scrollTop, setScrollTop] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const trackControlRef = useRef<HTMLDivElement>(null);

  // Calculate the number of tracks from existing arrangement items and sync with store
  useEffect(() => {
    const maxTrack = Math.max(0, ...arrangement.map((item) => item.track ?? 0));
    if (maxTrack >= trackCount) {
      setTrackCount(maxTrack + 1);
    }
    // Ensure store has enough tracks
    ensureTrackCount(Math.max(trackCount, tracks.length));
  }, [arrangement, trackCount, ensureTrackCount, tracks.length]);

  // Sync track states to audio engine when they change
  useEffect(() => {
    const effectiveStates = getEffectiveTrackStates();
    audioEngine.setTrackStates(effectiveStates);
  }, [tracks, getEffectiveTrackStates]);

  // Calculate total timeline length - always add extra space for extending
  const contentMaxBeat = Math.max(
    0,
    ...arrangement.map((item) => item.startBeat + item.duration)
  );
  // Always provide at least 32 beats, plus 16 extra beats beyond content for extending
  const maxBeat = Math.max(32, contentMaxBeat + 16);
  const totalWidth = maxBeat * PIXELS_PER_BEAT;

  // Generate ruler marks
  const rulerMarks = [];
  for (let beat = 0; beat <= maxBeat; beat += 4) {
    rulerMarks.push(beat);
  }

  // Calculate available height for tracks
  const availableTrackHeight = height - HEADER_HEIGHT - RULER_HEIGHT - DRAG_HANDLE_HEIGHT;
  const tracksContainerHeight = Math.max(trackCount * TRACK_HEIGHT, availableTrackHeight);

  // Handle receiving drops from outside
  const handleDrop = useCallback(
    (e: DragEvent) => {
      e.preventDefault();
      const patternId = e.dataTransfer.getData('patternId');

      if (patternId && patterns[patternId] && containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const x = e.clientX - rect.left + containerRef.current.scrollLeft;
        const y = e.clientY - rect.top + containerRef.current.scrollTop - RULER_HEIGHT;

        const beat = Math.max(0, Math.round((x / PIXELS_PER_BEAT) * 4) / 4);
        const track = Math.max(0, Math.min(trackCount - 1, Math.floor(y / TRACK_HEIGHT)));

        addToArrangement(patternId, beat, undefined, track);
      }
    },
    [patterns, addToArrangement, trackCount]
  );

  const handleDragOver = useCallback((e: DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  }, []);

  // Handle dragging arrangement items
  const handleItemMouseDown = useCallback(
    (e: MouseEvent, itemId: string, type: 'move' | 'resize') => {
      e.stopPropagation();
      setSelectedItemId(itemId);
      setIsDraggingItem(true);
      setDragType(type);
      setDragStartX(e.clientX);
      setDragStartY(e.clientY);

      const item = arrangement.find((i) => i.id === itemId);
      if (item) {
        setDragStartBeat(type === 'move' ? item.startBeat : item.duration);
        setDragStartTrack(item.track ?? 0);
      }
    },
    [arrangement]
  );

  const handleMouseMove = useCallback(
    (e: globalThis.MouseEvent) => {
      if (!isDraggingItem || !selectedItemId || !dragType) return;

      const deltaX = e.clientX - dragStartX;
      const deltaY = e.clientY - dragStartY;
      const deltaBeat = deltaX / PIXELS_PER_BEAT;
      const deltaTrack = Math.round(deltaY / TRACK_HEIGHT);

      const item = arrangement.find((i) => i.id === selectedItemId);
      if (!item) return;

      if (dragType === 'move') {
        const newStartBeat = Math.max(0, Math.round((dragStartBeat + deltaBeat) * 4) / 4);
        const newTrack = Math.max(0, Math.min(trackCount - 1, dragStartTrack + deltaTrack));
        updateArrangementItem(selectedItemId, { startBeat: newStartBeat, track: newTrack });
      } else if (dragType === 'resize') {
        const minDuration = 0.25;
        const newDuration = Math.max(minDuration, Math.round((dragStartBeat + deltaBeat) * 4) / 4);
        updateArrangementItem(selectedItemId, { duration: newDuration });
      }
    },
    [isDraggingItem, selectedItemId, dragType, dragStartX, dragStartY, dragStartBeat, dragStartTrack, trackCount, arrangement, updateArrangementItem]
  );

  const handleMouseUp = useCallback(() => {
    setIsDraggingItem(false);
    setDragType(null);
  }, []);

  useEffect(() => {
    if (isDraggingItem) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      return () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isDraggingItem, handleMouseMove, handleMouseUp]);

  // Handle delete
  const handleDelete = useCallback(() => {
    if (selectedItemId) {
      removeFromArrangement(selectedItemId);
      setSelectedItemId(null);
    }
  }, [selectedItemId, removeFromArrangement]);

  // Add track
  const handleAddTrack = useCallback(() => {
    const newCount = trackCount + 1;
    setTrackCount(newCount);
    ensureTrackCount(newCount);
  }, [trackCount, ensureTrackCount]);

  // Handle scroll synchronization
  const handleTimelineScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    const target = e.currentTarget;
    setScrollTop(target.scrollTop);
  }, []);

  // Remove track (only if empty and not the last one)
  const handleRemoveTrack = useCallback((trackIndex: number) => {
    const itemsOnTrack = arrangement.filter((item) => (item.track ?? 0) === trackIndex);
    if (itemsOnTrack.length > 0) {
      alert('Cannot remove track with items on it');
      return;
    }
    if (trackCount <= 1) {
      return;
    }

    // Shift items on higher tracks down
    arrangement.forEach((item) => {
      if ((item.track ?? 0) > trackIndex) {
        updateArrangementItem(item.id, { track: (item.track ?? 0) - 1 });
      }
    });

    setTrackCount((prev) => prev - 1);
  }, [arrangement, trackCount, updateArrangementItem]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;

      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedItemId) {
        e.preventDefault();
        handleDelete();
      }

      // Duplicate with D
      if (e.key === 'd' && selectedItemId) {
        const item = arrangement.find((i) => i.id === selectedItemId);
        if (item) {
          addToArrangement(item.patternId, item.startBeat + item.duration, item.duration, item.track ?? 0);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedItemId, handleDelete, arrangement, addToArrangement]);

  // Export functionality
  const handleExport = useCallback(async () => {
    if (arrangement.length === 0) {
      alert('Nothing to export');
      return;
    }

    if (!audioInitialized) {
      await audioEngine.initialize();
      setAudioInitialized(true);
    }

    const events = compileArrangement();
    const maxEnd = Math.max(...arrangement.map((a) => a.startBeat + a.duration));
    const effectiveStates = getEffectiveTrackStates();

    try {
      const blob = await audioEngine.exportToAudio(events, maxEnd, transport.bpm, effectiveStates);

      // Download the file
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pattern-music-${Date.now()}.wav`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Export failed:', err);
      alert('Export failed. Please try again.');
    }
  }, [arrangement, audioInitialized, compileArrangement, transport.bpm, getEffectiveTrackStates]);

  // Playhead position
  const playheadX = transport.currentBeat * PIXELS_PER_BEAT;

  return (
    <div
      className="flex flex-col h-full"
      onClick={() => setFocusedArea('arrangement')}
      style={{
        background: 'linear-gradient(to bottom, #121925, #0f1520)',
        borderTop: '1px solid rgba(100, 140, 200, 0.15)',
      }}
    >
      {/* Drag Handle */}
      <div
        className="flex items-center justify-center cursor-ns-resize select-none"
        style={{
          height: DRAG_HANDLE_HEIGHT,
          background: isDragging
            ? 'linear-gradient(to bottom, rgba(100, 140, 200, 0.3), rgba(100, 140, 200, 0.1))'
            : 'linear-gradient(to bottom, rgba(100, 140, 200, 0.15), transparent)',
        }}
        onMouseDown={onDragHandleMouseDown}
      >
        <div
          className="rounded-full"
          style={{
            width: 40,
            height: 4,
            background: isDragging ? 'rgba(150, 180, 220, 0.6)' : 'rgba(100, 140, 200, 0.3)',
          }}
        />
      </div>

      {/* Header */}
      <div
        className="flex items-center justify-between px-4"
        style={{
          height: HEADER_HEIGHT,
          background: 'linear-gradient(to right, #141b29, #161e2d)',
          borderBottom: '1px solid rgba(100, 140, 200, 0.1)',
        }}
      >
        <div className="flex items-center gap-3">
          <h3 className="text-sm font-medium" style={{ color: 'rgba(200, 215, 240, 0.9)' }}>Arrangement</h3>
          <button
            onClick={handleAddTrack}
            className="px-2 py-0.5 text-xs rounded transition-all duration-200"
            style={{
              background: 'rgba(100, 140, 200, 0.15)',
              color: 'rgba(140, 180, 220, 0.8)',
              border: '1px solid rgba(100, 140, 200, 0.2)',
            }}
          >
            + Track
          </button>
        </div>

        <div className="flex items-center gap-2">
          {selectedItemId && (
            <button
              onClick={handleDelete}
              className="px-2 py-1 text-xs rounded transition-all duration-200"
              style={{
                background: 'rgba(200, 60, 60, 0.2)',
                color: 'hsl(0, 70%, 65%)',
              }}
            >
              Delete
            </button>
          )}
          <button
            onClick={handleExport}
            disabled={arrangement.length === 0}
            className="px-2 py-1 text-xs rounded transition-all duration-200 text-white disabled:opacity-30"
            style={{
              background: arrangement.length > 0
                ? 'linear-gradient(135deg, hsl(220, 80%, 50%), hsl(250, 70%, 55%))'
                : 'rgba(60, 80, 120, 0.2)',
            }}
          >
            Export WAV
          </button>
        </div>
      </div>

      {/* Main content area with track controls and timeline */}
      <div className="flex-1 flex overflow-hidden">
        {/* Track Control Column */}
        <div
          ref={trackControlRef}
          className="flex-shrink-0 overflow-hidden"
          style={{
            width: TRACK_CONTROL_WIDTH,
            background: 'linear-gradient(to right, #141b29, #161e2d)',
            borderRight: '1px solid rgba(100, 140, 200, 0.15)',
          }}
        >
          {/* Spacer for ruler alignment */}
          <div
            style={{
              height: RULER_HEIGHT,
              background: 'linear-gradient(to bottom, #161e2d, #141b29)',
              borderBottom: '1px solid rgba(100, 140, 200, 0.1)',
            }}
          />

          {/* Track controls with scroll sync */}
          <div
            style={{
              transform: `translateY(-${scrollTop}px)`,
            }}
          >
            {Array.from({ length: trackCount }).map((_, trackIndex) => {
              const track = tracks[trackIndex];
              const isSelected = track?.selected ?? false;
              const isMuted = track?.muted ?? false;
              const isSoloed = track?.solo ?? false;
              const volume = track?.volume ?? 1;
              const trackName = track?.name ?? `Track ${trackIndex + 1}`;

              return (
                <div
                  key={trackIndex}
                  className="relative group cursor-pointer"
                  style={{
                    height: TRACK_HEIGHT,
                    background: isSelected
                      ? 'rgba(100, 140, 200, 0.15)'
                      : trackIndex % 2 === 0
                        ? 'rgba(10, 15, 25, 0.3)'
                        : 'rgba(15, 20, 35, 0.3)',
                    borderBottom: '1px solid rgba(100, 140, 200, 0.05)',
                    borderLeft: isSelected ? '3px solid hsl(220, 80%, 60%)' : '3px solid transparent',
                  }}
                  onClick={() => setTrackSelected(trackIndex)}
                >
                  <div className="flex flex-col h-full px-2 py-1">
                    {/* Track name */}
                    <div className="flex items-center justify-between">
                      <span
                        className="text-xs font-medium truncate"
                        style={{ color: isSelected ? 'rgba(200, 215, 240, 0.95)' : 'rgba(180, 200, 230, 0.7)' }}
                      >
                        {trackName}
                      </span>
                      {trackCount > 1 && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveTrack(trackIndex);
                          }}
                          className="opacity-0 group-hover:opacity-100 transition-opacity text-xs px-1"
                          style={{ color: 'rgba(200, 100, 100, 0.6)' }}
                          title="Remove track"
                        >
                          ×
                        </button>
                      )}
                    </div>

                    {/* Controls row: Mute, Solo, Volume */}
                    <div className="flex items-center gap-1 mt-1">
                      {/* Mute button */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setTrackMuted(trackIndex, !isMuted);
                        }}
                        className="flex items-center justify-center text-xs font-bold rounded transition-all"
                        style={{
                          width: 20,
                          height: 20,
                          background: isMuted ? 'hsl(0, 70%, 45%)' : 'rgba(100, 120, 160, 0.3)',
                          color: isMuted ? 'white' : 'rgba(180, 200, 230, 0.6)',
                          border: isMuted ? '1px solid hsl(0, 70%, 55%)' : '1px solid rgba(100, 140, 200, 0.2)',
                        }}
                        title="Mute"
                      >
                        M
                      </button>

                      {/* Solo button */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setTrackSolo(trackIndex, !isSoloed);
                        }}
                        className="flex items-center justify-center text-xs font-bold rounded transition-all"
                        style={{
                          width: 20,
                          height: 20,
                          background: isSoloed ? 'hsl(45, 80%, 45%)' : 'rgba(100, 120, 160, 0.3)',
                          color: isSoloed ? 'white' : 'rgba(180, 200, 230, 0.6)',
                          border: isSoloed ? '1px solid hsl(45, 80%, 55%)' : '1px solid rgba(100, 140, 200, 0.2)',
                        }}
                        title="Solo"
                      >
                        S
                      </button>

                      {/* Volume slider */}
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.01"
                        value={volume}
                        onChange={(e) => {
                          e.stopPropagation();
                          setTrackVolume(trackIndex, parseFloat(e.target.value));
                        }}
                        onClick={(e) => e.stopPropagation()}
                        className="flex-1 h-1 appearance-none rounded cursor-pointer"
                        style={{
                          background: `linear-gradient(to right, hsl(220, 70%, 55%) ${volume * 100}%, rgba(100, 120, 160, 0.3) ${volume * 100}%)`,
                          maxWidth: 60,
                        }}
                        title={`Volume: ${Math.round(volume * 100)}%`}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Timeline */}
        <div
          ref={containerRef}
          className="flex-1 overflow-auto relative"
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onScroll={handleTimelineScroll}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setSelectedItemId(null);
            }
          }}
        >
          <div className="relative" style={{ width: totalWidth, minHeight: '100%' }}>
            {/* Ruler - sticky at top */}
            <div
              className="sticky top-0 z-10"
              style={{
                height: RULER_HEIGHT,
                background: 'linear-gradient(to bottom, #161e2d, #141b29)',
                borderBottom: '1px solid rgba(100, 140, 200, 0.1)',
              }}
            >
              {rulerMarks.map((beat) => (
                <div
                  key={beat}
                  className="absolute top-0 h-full"
                  style={{
                    left: beat * PIXELS_PER_BEAT,
                    borderLeft: '1px solid rgba(100, 140, 200, 0.15)',
                  }}
                >
                  <span className="text-xs ml-1" style={{ color: 'rgba(140, 160, 200, 0.5)' }}>{beat + 1}</span>
                </div>
              ))}
            </div>

            {/* Tracks area */}
            <div
              className="relative"
              style={{
                minHeight: tracksContainerHeight,
              }}
            >
              {/* Track backgrounds */}
              {Array.from({ length: trackCount }).map((_, trackIndex) => {
                const track = tracks[trackIndex];
                const isSelected = track?.selected ?? false;

                return (
                  <div
                    key={trackIndex}
                    className="absolute left-0 right-0"
                    style={{
                      top: trackIndex * TRACK_HEIGHT,
                      height: TRACK_HEIGHT,
                      background: isSelected
                        ? 'rgba(100, 140, 200, 0.08)'
                        : trackIndex % 2 === 0
                          ? 'rgba(10, 15, 25, 0.3)'
                          : 'rgba(15, 20, 35, 0.3)',
                      borderBottom: '1px solid rgba(100, 140, 200, 0.05)',
                    }}
                  />
                );
              })}

              {/* Grid lines */}
              {rulerMarks.map((beat) => (
                <div
                  key={beat}
                  className="absolute top-0"
                  style={{
                    left: beat * PIXELS_PER_BEAT,
                    height: tracksContainerHeight,
                    borderLeft: '1px solid rgba(100, 140, 200, 0.05)',
                  }}
                />
              ))}

              {/* Arrangement items */}
              {arrangement.map((item) => {
                const pattern = patterns[item.patternId];
                if (!pattern) return null;

                const isSelected = selectedItemId === item.id;
                const width = item.duration * PIXELS_PER_BEAT;
                const left = item.startBeat * PIXELS_PER_BEAT;
                const trackIndex = item.track ?? 0;
                const top = trackIndex * TRACK_HEIGHT + 4;

                // Get level-based colors
                const colors = getLevelColors(pattern.level);

                // Calculate loop info
                const patternLength = pattern.visualLength;
                const isLooped = item.duration > patternLength;
                const loopCount = Math.ceil(item.duration / patternLength);
                const loopIndicator = isLooped ? ` (${loopCount}x)` : '';

                // Height for beat visualization (block height minus header)
                const headerHeight = 18;
                const beatHeight = TRACK_HEIGHT - 8 - headerHeight - 4; // 4px for padding

                return (
                  <div
                    key={item.id}
                    className={`absolute cursor-move rounded overflow-hidden ${isDraggingItem && selectedItemId === item.id ? '' : 'transition-shadow duration-150'}`}
                    style={{
                      left,
                      top,
                      width,
                      height: TRACK_HEIGHT - 8,
                      background: colors.bgTint,
                      border: `1px solid ${isSelected ? colors.borderSelected : colors.border}`,
                      boxShadow: isSelected ? `0 0 15px -3px ${colors.primary}` : 'none',
                    }}
                    onMouseDown={(e) => handleItemMouseDown(e, item.id, 'move')}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedItemId(item.id);
                    }}
                  >
                    {/* Pattern name header with loop count */}
                    <div
                      className="px-2 text-xs truncate"
                      style={{ color: colors.text, height: headerHeight, lineHeight: `${headerHeight}px` }}
                    >
                      {pattern.name}{loopIndicator}
                    </div>

                    {/* Beat visualization */}
                    <div style={{ height: beatHeight }}>
                      <ArrangementPatternBlock
                        pattern={pattern}
                        patterns={patterns}
                        duration={item.duration}
                        width={width}
                        height={beatHeight}
                        colors={colors}
                      />
                    </div>

                    {/* Resize handle */}
                    <div
                      className="absolute right-0 top-0 w-2 h-full cursor-ew-resize transition-colors"
                      style={{ background: 'rgba(255, 255, 255, 0.1)' }}
                      onMouseDown={(e) => handleItemMouseDown(e, item.id, 'resize')}
                    />
                  </div>
                );
              })}

              {/* Playhead */}
              {transport.isPlaying && (
                <div
                  className="absolute top-0 w-0.5 z-20 pointer-events-none"
                  style={{
                    left: playheadX,
                    height: tracksContainerHeight,
                    background: 'linear-gradient(to bottom, hsl(220, 90%, 70%), hsl(260, 80%, 60%))',
                    boxShadow: '0 0 8px 2px hsla(220, 90%, 70%, 0.5)',
                  }}
                />
              )}
            </div>
          </div>

          {/* Empty state */}
          {arrangement.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center text-sm pointer-events-none">
              <div className="text-center" style={{ color: 'rgba(140, 160, 200, 0.4)' }}>
                <p>Drag patterns here to arrange them</p>
                <p className="text-xs mt-1">or click "Add to Arrangement" in the detail panel</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
