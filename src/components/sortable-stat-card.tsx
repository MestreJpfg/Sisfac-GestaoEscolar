
'use client';

import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import StatCard from './stat-card';
import { cn } from '@/lib/utils';
import { DashboardLayoutMode } from '@/app/dashboard/page';

interface SortableStatCardProps {
  id: string;
  title: string;
  value: number | string | React.ReactNode;
  icon: React.ElementType;
  description?: string;
  href: string;
  layoutMode?: DashboardLayoutMode;
  color?: string;
}

export function SortableStatCard({ id, layoutMode, ...props }: SortableStatCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : 0,
    opacity: isDragging ? 0.6 : 1,
  };

  // Posicionamento dinâmico para evitar conflito com badges no modo Arcade
  const gripPosition = cn(
    "absolute p-1.5 cursor-grab active:cursor-grabbing text-muted-foreground/30 group-hover:text-muted-foreground/80 hover:bg-muted rounded-md transition-all z-20",
    layoutMode === 'compact' ? "top-1 right-1 scale-75" : 
    layoutMode === 'detailed' ? "top-3 left-3" : "top-3 right-3"
  );

  return (
    <div ref={setNodeRef} style={style} className="relative group">
      <div
        {...attributes}
        {...listeners}
        className={gripPosition}
        title="Arraste para organizar o seu Dashboard"
      >
        <GripVertical className="h-4 w-4" />
      </div>
      <StatCard {...props} layoutMode={layoutMode} />
    </div>
  );
}
