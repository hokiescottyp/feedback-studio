'use client';
import { Button } from '@/components/ui/Button';

interface Props {
  mode: 'browse' | 'comment';
  onToggle: () => void;
}

export function ModeToggle({ mode, onToggle }: Props) {
  return (
    <button
      onClick={onToggle}
      className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium shadow-lg transition-all ${
        mode === 'comment'
          ? 'bg-blue-600 text-white hover:bg-blue-700'
          : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700'
      }`}
    >
      {mode === 'comment' ? (
        <>
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
            <path d="M2 2 L12 12 M12 2 L2 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
          </svg>
          Stop Commenting
        </>
      ) : (
        <>
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
            <path d="M7 2 L7 12 M2 7 L12 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
          </svg>
          Add Comment
        </>
      )}
    </button>
  );
}
