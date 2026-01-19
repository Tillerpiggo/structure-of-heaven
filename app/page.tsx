'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { usePatternStore } from '@/lib/store';
import { TopBar } from '@/components/TopBar';
import { LevelsSidebar } from '@/components/LevelsSidebar';
import { MainCanvas } from '@/components/MainCanvas';
import { DetailPanel } from '@/components/DetailPanel';
import { ArrangementTimeline } from '@/components/ArrangementTimeline';

const MIN_ARRANGEMENT_HEIGHT = 128;
const MAX_ARRANGEMENT_HEIGHT = 600;
const DEFAULT_ARRANGEMENT_HEIGHT = 128;

export default function Home() {
  const addLevel = usePatternStore((state) => state.addLevel);
  const levels = usePatternStore((state) => state.levels);
  const selectLevel = usePatternStore((state) => state.selectLevel);

  const [arrangementHeight, setArrangementHeight] = useState(DEFAULT_ARRANGEMENT_HEIGHT);
  const [isDraggingHandle, setIsDraggingHandle] = useState(false);
  const dragStartY = useRef(0);
  const dragStartHeight = useRef(0);

  // Initialize with Level 1 on first load
  useEffect(() => {
    if (levels.length === 1) {
      // Only have Level 0 (operators), add Level 1
      addLevel();
    } else if (levels.length > 1 && !levels.some((l) => l.id === levels[1]?.id)) {
      // Select Level 1 if it exists
      selectLevel(levels[1].id);
    }
  }, [levels, addLevel, selectLevel]);

  const handleDragStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsDraggingHandle(true);
    dragStartY.current = e.clientY;
    dragStartHeight.current = arrangementHeight;
  }, [arrangementHeight]);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!isDraggingHandle) return;

    // Dragging up (negative deltaY) should increase height
    const deltaY = dragStartY.current - e.clientY;
    const newHeight = Math.min(
      MAX_ARRANGEMENT_HEIGHT,
      Math.max(MIN_ARRANGEMENT_HEIGHT, dragStartHeight.current + deltaY)
    );
    setArrangementHeight(newHeight);
  }, [isDraggingHandle]);

  const handleMouseUp = useCallback(() => {
    setIsDraggingHandle(false);
  }, []);

  useEffect(() => {
    if (isDraggingHandle) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      return () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isDraggingHandle, handleMouseMove, handleMouseUp]);

  return (
    <div className="flex flex-col h-screen bg-zinc-950 overflow-hidden relative">
      {/* Top Bar */}
      <TopBar />

      {/* Main Content - takes full space minus arrangement height */}
      <div
        className="flex flex-1 overflow-hidden"
        style={{ paddingBottom: arrangementHeight }}
      >
        {/* Levels Sidebar */}
        <LevelsSidebar />

        {/* Main Canvas */}
        <MainCanvas />

        {/* Detail Panel */}
        <DetailPanel />
      </div>

      {/* Arrangement Timeline - positioned absolutely at bottom, slides over main content */}
      <div
        className="absolute bottom-0 left-0 right-0 z-30"
        style={{ height: arrangementHeight }}
      >
        <ArrangementTimeline
          height={arrangementHeight}
          onDragHandleMouseDown={handleDragStart}
          isDragging={isDraggingHandle}
        />
      </div>
    </div>
  );
}
