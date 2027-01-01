'use client';

import { useCallback } from 'react';
import { useLocalStorage } from '@/lib/useLocalStorage';
import {
  HISTORY_ENTRY_MAX_LENGTH,
  HISTORY_MAX_ITEMS,
  STORAGE_KEYS,
} from '@/lib/safe-storage';

export interface HistoryItem {
  id: string;
  input: string;
  output: string;
  mode: 'text-to-morse' | 'morse-to-text';
  timestamp: number;
}

const STORAGE_KEY = STORAGE_KEYS.conversionHistory;
export const MAX_HISTORY_ITEMS = HISTORY_MAX_ITEMS;

/** Keep only valid history entries from stored data. */
export function sanitizeHistory(value: unknown): HistoryItem[] {
  if (!Array.isArray(value)) return [];

  const history: HistoryItem[] = [];
  for (const entry of value) {
    if (history.length >= HISTORY_MAX_ITEMS) break;
    if (typeof entry !== 'object' || entry === null) continue;

    const { id, input, output, mode, timestamp } = entry as Record<
      string,
      unknown
    >;
    if (typeof id !== 'string' || !id.trim()) continue;
    if (typeof input !== 'string' || !input.trim()) continue;
    if (typeof output !== 'string') continue;
    if (mode !== 'text-to-morse' && mode !== 'morse-to-text') continue;
    if (typeof timestamp !== 'number' || !Number.isFinite(timestamp)) continue;

    history.push({
      id: id.slice(0, 100),
      input: input.slice(0, HISTORY_ENTRY_MAX_LENGTH),
      output: output.slice(0, HISTORY_ENTRY_MAX_LENGTH),
      mode,
      timestamp,
    });
  }

  return history;
}

export function useConversionHistory() {
  const [history, setHistory] = useLocalStorage<HistoryItem[]>(
    STORAGE_KEY,
    [],
    sanitizeHistory,
  );

  // Add a new conversion to history
  const addToHistory = useCallback(
    (
      input: string,
      output: string,
      mode: 'text-to-morse' | 'morse-to-text',
    ) => {
      if (!input.trim()) return;

      const newItem: HistoryItem = {
        id: `history-${Date.now()}`,
        input: input.trim(),
        output: output.trim(),
        mode,
        timestamp: Date.now(),
      };

      setHistory(prev => {
        // Check if this input already exists in history
        const existingIndex = prev.findIndex(
          item => item.input.toLowerCase() === newItem.input.toLowerCase(),
        );

        let newHistory: HistoryItem[];
        if (existingIndex !== -1) {
          // Move existing item to top and update timestamp
          const existingItem = prev[existingIndex];
          newHistory = [
            { ...existingItem, timestamp: newItem.timestamp },
            ...prev.slice(0, existingIndex),
            ...prev.slice(existingIndex + 1),
          ];
        } else {
          // Add new item at the beginning
          newHistory = [newItem, ...prev];
        }

        // Limit history size
        if (newHistory.length > MAX_HISTORY_ITEMS) {
          newHistory = newHistory.slice(0, MAX_HISTORY_ITEMS);
        }

        return newHistory;
      });
    },
    [setHistory],
  );

  // Remove an item from history
  const removeFromHistory = useCallback(
    (id: string) => {
      setHistory(prev => prev.filter(item => item.id !== id));
    },
    [setHistory],
  );

  // Clear all history
  const clearHistory = useCallback(() => {
    setHistory([]);
  }, [setHistory]);

  return {
    history,
    addToHistory,
    removeFromHistory,
    clearHistory,
  };
}
