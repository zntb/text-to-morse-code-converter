/**
 * Shared TypeScript types used across multiple components.
 */

export interface PresetMessage {
  id: string;
  name: string;
  text: string;
}

export interface StatusNoticeData {
  type: 'error' | 'success' | 'info';
  message: string;
  /** Optional action button label, for example "Undo". */
  actionLabel?: string;
  /** Action to run when the button is clicked. */
  onAction?: () => void;
}

export interface StatusNotice extends StatusNoticeData {
  id: number;
}
