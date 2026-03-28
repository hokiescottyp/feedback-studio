'use client';
import { Button } from '@/components/ui/Button';

interface Props {
  mode: 'browse' | 'comment';
  onToggle: () => void;
}

export function ModeToggle({ mode, onToggle }: Props) {
  return (
    <Button
      variant={mode === 'comment' ? 'primary' : 'secondary'}
      size="sm"
      onClick={onToggle}
    >
      {mode === 'comment' ? '✕ Stop Commenting' : '+ Add Comment'}
    </Button>
  );
}
