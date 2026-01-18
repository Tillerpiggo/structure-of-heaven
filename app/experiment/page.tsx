'use client';

import { useState, useRef, useCallback, useLayoutEffect } from 'react';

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

interface DropAnimation {
  item: Item;
  dropIndex: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
}

export default function ExperimentPage() {
  const [items, setItems] = useState<Item[]>(initialItems);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const [dropAnimation, setDropAnimation] = useState<DropAnimation | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const gapRef = useRef<HTMLDivElement>(null);
  const dropPositionRef = useRef<{ x: number; y: number } | null>(null);

  const draggedItem = draggedId ? items.find(i => i.id === draggedId) : null;

  // Calculate effective index in the "collapsed" layout
  const getEffectiveIndex = (index: number) => {
    const draggedOriginalIndex = draggedId ? items.findIndex(i => i.id === draggedId) : -1;
    if (draggedOriginalIndex === -1) return index;
    if (index < draggedOriginalIndex) return index;
    if (index > draggedOriginalIndex) return index - 1;
    return -1;
  };

  const handleDragStart = useCallback((e: React.DragEvent, item: Item) => {
    setDraggedId(item.id);
    setDropIndex(null);
    e.dataTransfer.effectAllowed = 'move';
    const target = e.target as HTMLElement;
    e.dataTransfer.setDragImage(target, target.offsetWidth / 2, target.offsetHeight / 2);
  }, []);

  const handleDrag = useCallback((e: React.DragEvent) => {
    // Track mouse position during drag for drop animation
    if (e.clientX !== 0 || e.clientY !== 0) {
      dropPositionRef.current = { x: e.clientX, y: e.clientY };
    }
  }, []);

  const handleDragEnd = useCallback(() => {
    if (draggedId !== null && dropIndex !== null && gapRef.current && dropPositionRef.current) {
      const dragged = items.find(i => i.id === draggedId);
      if (!dragged) {
        setDraggedId(null);
        setDropIndex(null);
        return;
      }

      // Get the gap's position for animation target
      const gapRect = gapRef.current.getBoundingClientRect();

      // Start the drop animation
      setDropAnimation({
        item: dragged,
        dropIndex,
        startX: dropPositionRef.current.x - dragged.width / 2,
        startY: dropPositionRef.current.y - 32, // half height
        targetX: gapRect.left,
        targetY: gapRect.top,
      });

      // Clear drag state but keep dropIndex for the gap
      setDraggedId(null);
    } else {
      setDraggedId(null);
      setDropIndex(null);
    }
    dropPositionRef.current = null;
  }, [draggedId, dropIndex, items]);

  // After animation completes, update the items array
  const finalizeDropAnimation = useCallback(() => {
    if (!dropAnimation) return;

    setItems(prev => {
      const withoutDragged = prev.filter(i => i.id !== dropAnimation.item.id);
      const result = [...withoutDragged];
      result.splice(dropAnimation.dropIndex, 0, dropAnimation.item);
      return result;
    });

    setDropAnimation(null);
    setDropIndex(null);
  }, [dropAnimation]);

  const handleDragOver = useCallback((e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';

    const target = e.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();
    const midpoint = rect.left + rect.width / 2;

    const insertIndex = e.clientX < midpoint ? index : index + 1;
    setDropIndex(insertIndex);
  }, []);

  const handleContainerDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    if (e.target === containerRef.current) {
      setDropIndex(items.length - 1);
    }
  }, [items.length]);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    if (containerRef.current && !containerRef.current.contains(e.relatedTarget as Node)) {
      setDropIndex(null);
    }
  }, []);

  // Determine if we're in a state where the gap should be shown
  const showingGap = (draggedId !== null && dropIndex !== null) || dropAnimation !== null;
  const activeDropIndex = dropAnimation?.dropIndex ?? dropIndex;
  const gapWidth = dropAnimation?.item.width ?? draggedItem?.width ?? 0;

  // Item being animated (not in the normal flow)
  const animatingItemId = dropAnimation?.item.id ?? draggedId;

  return (
    <div className="min-h-screen bg-zinc-950 p-8">
      <h1 className="text-2xl font-bold text-white mb-4">Drag & Drop Experiment</h1>
      <p className="text-zinc-400 mb-8">Items collapse when dragged, gap opens at drop target</p>

      <div
        ref={containerRef}
        onDragOver={handleContainerDragOver}
        onDragLeave={handleDragLeave}
        className="flex items-center p-4 rounded-lg border-2 border-dashed border-zinc-700 min-h-[100px] bg-zinc-900/50 relative"
      >
        {items.map((item, index) => {
          const isAnimating = item.id === animatingItemId;
          const effectiveIndex = getEffectiveIndex(index);

          // Show gap before this item
          const showGapBefore = !isAnimating && showingGap && activeDropIndex === effectiveIndex;
          // Show gap after last non-animating item
          const isLastNonAnimating = !isAnimating && effectiveIndex === items.length - 2;
          const showGapAfter = isLastNonAnimating && showingGap && activeDropIndex === items.length - 1;

          return (
            <div key={item.id} className="flex items-center">
              {/* Gap before this item */}
              {showGapBefore && (
                <div
                  ref={gapRef}
                  className="flex-shrink-0 mx-1"
                  style={{ width: gapWidth }}
                >
                  <div
                    className="h-16 rounded-lg border-2 border-dashed border-emerald-500 bg-emerald-500/20"
                    style={{ width: gapWidth }}
                  />
                </div>
              )}

              {/* The item - collapses when being dragged/animated */}
              <div
                className="transition-all duration-200 ease-out overflow-hidden flex-shrink-0"
                style={{
                  width: isAnimating ? 0 : item.width + 8,
                  opacity: isAnimating ? 0 : 1,
                }}
              >
                <div
                  draggable
                  onDragStart={(e) => handleDragStart(e, item)}
                  onDrag={handleDrag}
                  onDragEnd={handleDragEnd}
                  onDragOver={(e) => handleDragOver(e, effectiveIndex)}
                  style={{
                    width: item.width,
                    backgroundColor: item.color,
                  }}
                  className="h-16 rounded-lg flex items-center justify-center text-white font-medium text-sm cursor-grab active:cursor-grabbing select-none mx-1 flex-shrink-0 hover:scale-105 hover:shadow-lg transition-transform"
                >
                  {item.label}
                </div>
              </div>

              {/* Gap after last item */}
              {showGapAfter && (
                <div
                  ref={gapRef}
                  className="flex-shrink-0 mx-1"
                  style={{ width: gapWidth }}
                >
                  <div
                    className="h-16 rounded-lg border-2 border-dashed border-emerald-500 bg-emerald-500/20"
                    style={{ width: gapWidth }}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Animating item overlay */}
      {dropAnimation && (
        <AnimatingItem
          item={dropAnimation.item}
          startX={dropAnimation.startX}
          startY={dropAnimation.startY}
          targetX={dropAnimation.targetX}
          targetY={dropAnimation.targetY}
          onComplete={finalizeDropAnimation}
        />
      )}

      <div className="mt-8 text-zinc-500 text-sm">
        <p>Order: {items.map(i => i.label).join(' → ')}</p>
      </div>

      <div className="mt-4 text-zinc-600 text-xs">
        <p>Drag an item - others collapse immediately. Gap shows where it will land.</p>
      </div>
    </div>
  );
}

function AnimatingItem({
  item,
  startX,
  startY,
  targetX,
  targetY,
  onComplete,
}: {
  item: Item;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  onComplete: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ x: startX, y: startY });

  useLayoutEffect(() => {
    // Start at the drop position, then animate to target
    requestAnimationFrame(() => {
      setPosition({ x: targetX, y: targetY });
    });
  }, [targetX, targetY]);

  return (
    <div
      ref={ref}
      onTransitionEnd={onComplete}
      style={{
        position: 'fixed',
        left: position.x,
        top: position.y,
        width: item.width,
        backgroundColor: item.color,
        transition: 'left 200ms ease-out, top 200ms ease-out',
        zIndex: 1000,
      }}
      className="h-16 rounded-lg flex items-center justify-center text-white font-medium text-sm shadow-xl"
    >
      {item.label}
    </div>
  );
}
