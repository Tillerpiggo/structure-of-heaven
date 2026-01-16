'use client';

import { usePatternStore } from '@/lib/store';
import { audioEngine } from '@/lib/audioEngine';
import { useCallback, useState, useRef, useEffect, DragEvent, MouseEvent } from 'react';

const PIXELS_PER_BEAT = 40;
const TIMELINE_HEIGHT = 120;
const RULER_HEIGHT = 24;
const TRACK_HEIGHT = TIMELINE_HEIGHT - RULER_HEIGHT;

export function ArrangementTimeline() {
  const arrangement = usePatternStore((state) => state.arrangement);
  const patterns = usePatternStore((state) => state.patterns);
  const transport = usePatternStore((state) => state.transport);
  const selection = usePatternStore((state) => state.selection);
  const addToArrangement = usePatternStore((state) => state.addToArrangement);
  const updateArrangementItem = usePatternStore((state) => state.updateArrangementItem);
  const removeFromArrangement = usePatternStore((state) => state.removeFromArrangement);
  const setFocusedArea = usePatternStore((state) => state.setFocusedArea);
  const compileArrangement = usePatternStore((state) => state.compileArrangement);
  const setPlaying = usePatternStore((state) => state.setPlaying);
  const setCurrentBeat = usePatternStore((state) => state.setCurrentBeat);

  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragType, setDragType] = useState<'move' | 'resize' | null>(null);
  const [dragStartX, setDragStartX] = useState(0);
  const [dragStartBeat, setDragStartBeat] = useState(0);
  const [audioInitialized, setAudioInitialized] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);

  // Calculate total timeline length
  const maxBeat = Math.max(
    32,
    ...arrangement.map((item) => item.startBeat + item.duration)
  );
  const totalWidth = maxBeat * PIXELS_PER_BEAT;

  // Generate ruler marks
  const rulerMarks = [];
  for (let beat = 0; beat <= maxBeat; beat += 4) {
    rulerMarks.push(beat);
  }

  // Handle receiving drops from outside
  const handleDrop = useCallback(
    (e: DragEvent) => {
      e.preventDefault();
      const patternId = e.dataTransfer.getData('patternId');

      if (patternId && patterns[patternId] && containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const x = e.clientX - rect.left + containerRef.current.scrollLeft;
        const beat = Math.max(0, Math.round((x / PIXELS_PER_BEAT) * 4) / 4); // Snap to quarter beats

        addToArrangement(patternId, beat);
      }
    },
    [patterns, addToArrangement]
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
      setIsDragging(true);
      setDragType(type);
      setDragStartX(e.clientX);

      const item = arrangement.find((i) => i.id === itemId);
      if (item) {
        setDragStartBeat(type === 'move' ? item.startBeat : item.duration);
      }
    },
    [arrangement]
  );

  const handleMouseMove = useCallback(
    (e: globalThis.MouseEvent) => {
      if (!isDragging || !selectedItemId || !dragType) return;

      const deltaX = e.clientX - dragStartX;
      const deltaBeat = deltaX / PIXELS_PER_BEAT;

      const item = arrangement.find((i) => i.id === selectedItemId);
      if (!item) return;

      if (dragType === 'move') {
        const newStartBeat = Math.max(0, Math.round((dragStartBeat + deltaBeat) * 4) / 4);
        updateArrangementItem(selectedItemId, { startBeat: newStartBeat });
      } else if (dragType === 'resize') {
        const minDuration = 0.25;
        const newDuration = Math.max(minDuration, Math.round((dragStartBeat + deltaBeat) * 4) / 4);
        updateArrangementItem(selectedItemId, { duration: newDuration });
      }
    },
    [isDragging, selectedItemId, dragType, dragStartX, dragStartBeat, arrangement, updateArrangementItem]
  );

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
    setDragType(null);
  }, []);

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      return () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isDragging, handleMouseMove, handleMouseUp]);

  // Handle delete
  const handleDelete = useCallback(() => {
    if (selectedItemId) {
      removeFromArrangement(selectedItemId);
      setSelectedItemId(null);
    }
  }, [selectedItemId, removeFromArrangement]);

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
          addToArrangement(item.patternId, item.startBeat + item.duration, item.duration);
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

    try {
      const blob = await audioEngine.exportToAudio(events, maxEnd, transport.bpm);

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
  }, [arrangement, audioInitialized, compileArrangement, transport.bpm]);

  // Playhead position
  const playheadX = transport.currentBeat * PIXELS_PER_BEAT;

  return (
    <div
      className="h-32 bg-zinc-950 border-t border-zinc-700 flex flex-col"
      onClick={() => setFocusedArea('arrangement')}
    >
      {/* Header */}
      <div className="h-8 bg-zinc-900 border-b border-zinc-700 flex items-center justify-between px-4">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-medium text-zinc-300">Arrangement</h3>
          <span className="text-xs text-zinc-500">
            {arrangement.length} item{arrangement.length !== 1 ? 's' : ''}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {selectedItemId && (
            <button
              onClick={handleDelete}
              className="px-2 py-1 text-xs bg-red-900/50 hover:bg-red-800 text-red-300 rounded transition-colors"
            >
              Delete
            </button>
          )}
          <button
            onClick={handleExport}
            disabled={arrangement.length === 0}
            className="px-2 py-1 text-xs bg-emerald-600 hover:bg-emerald-500 disabled:bg-zinc-700 disabled:text-zinc-500 text-white rounded transition-colors"
          >
            Export WAV
          </button>
        </div>
      </div>

      {/* Timeline */}
      <div
        ref={containerRef}
        className="flex-1 overflow-x-auto overflow-y-hidden relative"
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            setSelectedItemId(null);
          }
        }}
      >
        <div className="relative" style={{ width: totalWidth, height: TIMELINE_HEIGHT - 32 }}>
          {/* Ruler */}
          <div
            className="sticky top-0 bg-zinc-900 border-b border-zinc-700 z-10"
            style={{ height: RULER_HEIGHT }}
          >
            {rulerMarks.map((beat) => (
              <div
                key={beat}
                className="absolute top-0 h-full border-l border-zinc-700"
                style={{ left: beat * PIXELS_PER_BEAT }}
              >
                <span className="text-xs text-zinc-500 ml-1">{beat + 1}</span>
              </div>
            ))}
          </div>

          {/* Track area */}
          <div
            className="relative bg-zinc-950/50"
            style={{ height: TRACK_HEIGHT - 32, top: RULER_HEIGHT }}
          >
            {/* Grid lines */}
            {rulerMarks.map((beat) => (
              <div
                key={beat}
                className="absolute top-0 h-full border-l border-zinc-800"
                style={{ left: beat * PIXELS_PER_BEAT }}
              />
            ))}

            {/* Arrangement items */}
            {arrangement.map((item) => {
              const pattern = patterns[item.patternId];
              if (!pattern) return null;

              const isSelected = selectedItemId === item.id;
              const width = item.duration * PIXELS_PER_BEAT;
              const left = item.startBeat * PIXELS_PER_BEAT;

              // Color based on pattern type
              const bgColor = pattern.type === 'atom' ? 'bg-orange-500/30' : 'bg-emerald-500/30';
              const borderColor = pattern.type === 'atom' ? 'border-orange-500' : 'border-emerald-500';

              return (
                <div
                  key={item.id}
                  className={`absolute top-1 cursor-move rounded border ${bgColor} ${borderColor} ${
                    isSelected ? 'ring-2 ring-white' : ''
                  }`}
                  style={{
                    left,
                    width,
                    height: TRACK_HEIGHT - 40,
                  }}
                  onMouseDown={(e) => handleItemMouseDown(e, item.id, 'move')}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedItemId(item.id);
                  }}
                >
                  <div className="px-2 py-1 text-xs text-white truncate">{pattern.name}</div>

                  {/* Resize handle */}
                  <div
                    className="absolute right-0 top-0 w-2 h-full cursor-ew-resize bg-white/20 hover:bg-white/40"
                    onMouseDown={(e) => handleItemMouseDown(e, item.id, 'resize')}
                  />
                </div>
              );
            })}

            {/* Playhead */}
            {transport.isPlaying && (
              <div
                className="absolute top-0 w-0.5 bg-red-500 z-20"
                style={{ left: playheadX, height: TRACK_HEIGHT - 32 }}
              />
            )}
          </div>
        </div>

        {/* Empty state */}
        {arrangement.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center text-zinc-500 text-sm pointer-events-none">
            <div className="text-center">
              <p>Drag patterns here to arrange them</p>
              <p className="text-xs mt-1">or click "Add to Arrangement" in the detail panel</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
