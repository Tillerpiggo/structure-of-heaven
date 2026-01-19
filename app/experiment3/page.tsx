'use client';

import { useState } from 'react';
import { HorizontalDragList } from '@/components/dnd';

interface Item {
  id: string;
  label: string;
  width: number;
  color: string;
}

const initialItems: Item[] = [
  { id: '1', label: 'Short', width: 80, color: '#ef4444' },
  { id: '2', label: 'Medium Item', width: 140, color: '#3b82f6' },
  { id: '3', label: 'A Longer Item', width: 180, color: '#22c55e' },
  { id: '4', label: 'Tiny', width: 60, color: '#eab308' },
  { id: '5', label: 'Extra Wide', width: 200, color: '#a855f7' },
  { id: '6', label: 'Mid', width: 100, color: '#ec4899' },
];

export default function Experiment3Page() {
  const [items, setItems] = useState<Item[]>(initialItems);

  return (
    <div className="min-h-screen bg-zinc-950 p-8">
      <h1 className="text-2xl font-bold text-white mb-4">@hello-pangea/dnd Horizontal List</h1>
      <p className="text-zinc-400 mb-8">Native library animations - no custom animation code</p>

      <HorizontalDragList
        items={items}
        onReorder={setItems}
        className="flex items-center p-4 rounded-lg border-2 border-dashed min-h-[100px] transition-colors border-zinc-700 bg-zinc-900/50 data-[is-dragging-over=true]:border-emerald-500 data-[is-dragging-over=true]:bg-emerald-500/10"
        renderItem={(item, _index, isDragging) => (
          <div
            style={{
              width: item.width,
              backgroundColor: item.color,
            }}
            className={`h-16 rounded-lg flex items-center justify-center text-white font-medium text-sm select-none flex-shrink-0 ${
              isDragging ? 'shadow-2xl' : ''
            }`}
          >
            {item.label}
          </div>
        )}
      />

      <div className="mt-8 text-zinc-500 text-sm">
        <p>Order: {items.map(i => i.label).join(' → ')}</p>
      </div>

      <div className="mt-4 text-zinc-600 text-xs">
        <p>All animations handled natively by @hello-pangea/dnd</p>
      </div>
    </div>
  );
}
