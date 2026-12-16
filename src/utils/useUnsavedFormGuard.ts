import { useRef, useState } from 'react';

type UseUnsavedFormGuardParams = {
  isDirty: boolean;
  isSubmitting: boolean;
  onLeave: () => void;
};

// Shared hook managing unsaved-changes leave confirmation and focus restoration on stay (spec 22)
export function useUnsavedFormGuard({
  isDirty,
  isSubmitting,
  onLeave,
}: UseUnsavedFormGuardParams) {
  const [showUnsavedDialog, setShowUnsavedDialog] = useState(false);
  const leaveTriggerRef = useRef<HTMLButtonElement | null>(null);

  // Navigate away immediately when clean, or open the confirmation dialog when unsaved edits exist
  function requestLeave(triggerButton: HTMLButtonElement) {
    if (isSubmitting) {
      return;
    }
    if (isDirty) {
      leaveTriggerRef.current = triggerButton;
      setShowUnsavedDialog(true);
      return;
    }
    onLeave();
  }

  // Close the dialog and restore focus to the button that triggered leaving
  function stayOnForm() {
    setShowUnsavedDialog(false);
    leaveTriggerRef.current?.focus();
  }

  // Close the dialog and discard unsaved edits by navigating away
  function discardChanges() {
    setShowUnsavedDialog(false);
    onLeave();
  }

  return {
    showUnsavedDialog,
    requestLeave,
    stayOnForm,
    discardChanges,
  };
}
