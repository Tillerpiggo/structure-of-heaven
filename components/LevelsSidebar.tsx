'use client';

import { usePatternStore } from '@/lib/store';

export function LevelsSidebar() {
  const levels = usePatternStore((state) => state.levels);
  const selection = usePatternStore((state) => state.selection);
  const patterns = usePatternStore((state) => state.patterns);
  const addLevel = usePatternStore((state) => state.addLevel);
  const selectLevel = usePatternStore((state) => state.selectLevel);

  // Count patterns per level
  const patternCounts = levels.reduce((acc, level) => {
    acc[level.id] = Object.values(patterns).filter((p) => p.level === level.number).length;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="w-48 bg-zinc-900 border-r border-zinc-700 flex flex-col">
      {/* Header */}
      <div className="p-3 border-b border-zinc-700 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-zinc-300">Levels</h2>
        <button
          onClick={addLevel}
          className="px-2 py-1 text-xs bg-emerald-600 hover:bg-emerald-500 text-white rounded transition-colors"
          title="Add Level"
        >
          + Add
        </button>
      </div>

      {/* Level List */}
      <div className="flex-1 overflow-y-auto p-2">
        {levels.map((level) => {
          const isSelected = selection.selectedLevelId === level.id;
          const count = patternCounts[level.id] || 0;

          return (
            <button
              key={level.id}
              onClick={() => selectLevel(level.id)}
              className={`w-full text-left px-3 py-2 rounded mb-1 transition-colors flex items-center justify-between ${
                isSelected
                  ? 'bg-emerald-600 text-white'
                  : level.isEditable
                  ? 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                  : 'bg-zinc-800/50 text-zinc-500 hover:bg-zinc-700/50'
              }`}
            >
              <div className="flex items-center gap-2">
                {/* Level indicator */}
                <span
                  className={`w-2 h-2 rounded-full ${
                    isSelected ? 'bg-white' : level.isEditable ? 'bg-emerald-500' : 'bg-zinc-600'
                  }`}
                />
                <span className="text-sm">
                  {level.isEditable ? level.name : `${level.name} (Presets)`}
                </span>
              </div>

              {/* Pattern count badge */}
              <span
                className={`text-xs px-1.5 py-0.5 rounded ${
                  isSelected ? 'bg-emerald-700 text-emerald-100' : 'bg-zinc-700 text-zinc-400'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Info */}
      <div className="p-3 border-t border-zinc-700 text-xs text-zinc-500">
        <p>Level 0: Built-in operators</p>
        <p className="mt-1">Higher levels can use patterns from lower levels</p>
      </div>
    </div>
  );
}
