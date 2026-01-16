'use client';

import { useEffect } from 'react';
import { usePatternStore } from '@/lib/store';
import { TopBar } from '@/components/TopBar';
import { LevelsSidebar } from '@/components/LevelsSidebar';
import { MainCanvas } from '@/components/MainCanvas';
import { DetailPanel } from '@/components/DetailPanel';
import { ArrangementTimeline } from '@/components/ArrangementTimeline';
import { DndProvider } from '@/components/dnd';

export default function Home() {
  const addLevel = usePatternStore((state) => state.addLevel);
  const levels = usePatternStore((state) => state.levels);
  const selectLevel = usePatternStore((state) => state.selectLevel);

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

  return (
    <DndProvider>
      <div className="flex flex-col h-screen bg-zinc-950 overflow-hidden">
        {/* Top Bar */}
        <TopBar />

        {/* Main Content */}
        <div className="flex flex-1 overflow-hidden">
          {/* Levels Sidebar */}
          <LevelsSidebar />

          {/* Main Canvas */}
          <MainCanvas />

          {/* Detail Panel */}
          <DetailPanel />
        </div>

        {/* Arrangement Timeline */}
        <ArrangementTimeline />
      </div>
    </DndProvider>
  );
}
