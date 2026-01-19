'use client';

import { usePatternStore } from '@/lib/store';
import { getLevelColors } from '@/lib/levelColors';

export function LevelsSidebar() {
  const levels = usePatternStore((state) => state.levels);
  const selection = usePatternStore((state) => state.selection);
  const addLevel = usePatternStore((state) => state.addLevel);
  const selectLevel = usePatternStore((state) => state.selectLevel);

  return (
    <div className="w-48 flex flex-col" style={{ background: 'linear-gradient(to bottom, #131a28, #101722)' }}>
      {/* Header */}
      <div className="p-3 flex items-center justify-between" style={{ borderBottom: '1px solid rgba(100, 140, 200, 0.15)' }}>
        <h2 className="text-sm font-semibold" style={{ color: 'rgba(200, 215, 240, 0.9)' }}>Levels</h2>
        <button
          onClick={addLevel}
          className="px-2 py-1 text-xs rounded transition-all duration-200 btn-glow"
          style={{
            background: 'linear-gradient(135deg, hsl(220, 80%, 50%), hsl(240, 70%, 55%))',
            color: 'white',
          }}
          title="Add Level"
        >
          + Add
        </button>
      </div>

      {/* Level List */}
      <div className="flex-1 overflow-y-auto p-2">
        {levels.map((level) => {
          const isSelected = selection.selectedLevelId === level.id;
          const colors = getLevelColors(level.number);

          return (
            <button
              key={level.id}
              onClick={() => selectLevel(level.id)}
              className="w-full text-left px-3 py-2 rounded-lg mb-1 transition-all duration-200 flex items-center gap-2"
              style={{
                background: colors.bgTint,
                borderWidth: 1,
                borderStyle: 'solid',
                borderColor: isSelected ? colors.primary : 'transparent',
                boxShadow: isSelected ? `0 0 15px -3px ${colors.primary}` : 'none',
              }}
            >
              {/* Level indicator dot */}
              <span
                className="w-2 h-2 rounded-full transition-all duration-200"
                style={{
                  backgroundColor: colors.primary,
                  boxShadow: isSelected ? `0 0 8px 2px ${colors.primary}` : 'none',
                }}
              />
              <span
                className="text-sm transition-colors duration-200"
                style={{
                  color: isSelected ? 'white' : colors.text,
                }}
              >
                {level.name}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
