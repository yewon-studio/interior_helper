'use client';
import { useEffect } from 'react';

export const DRAG_ALLOWED = 'input, textarea, select, [contenteditable="true"], [data-allow-drag]';

export function NoDrag() {
  useEffect(() => {
    const block = (e: DragEvent) => {
      const target = e.target;
      if (target instanceof Element && target.closest(DRAG_ALLOWED)) return;
      e.preventDefault();
    };
    document.addEventListener('dragstart', block, true);
    return () => document.removeEventListener('dragstart', block, true);
  }, []);
  return null;
}
