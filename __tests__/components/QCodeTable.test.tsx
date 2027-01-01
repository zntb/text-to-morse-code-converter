import '@testing-library/jest-dom';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import QCodeTable from '@/components/QCodeTable';

// Mock audio so clicks do not need a real AudioContext
const mockPlayTone = jest.fn().mockResolvedValue(0.05);
jest.mock('@/lib/playTone', () => ({
  playTone: (...args: unknown[]) => mockPlayTone(...args),
}));
jest.mock('@/lib/useAudioContext', () => ({
  useAudioContext: () => ({
    initAudioContext: () => ({
      state: 'running',
      resume: jest.fn().mockResolvedValue(undefined),
    }),
    analyserRef: { current: null },
  }),
}));

describe('QCodeTable', () => {
  it('is collapsed by default', () => {
    render(<QCodeTable />);
    expect(screen.getByText('Q-Codes & CW Abbreviations')).toBeInTheDocument();
    expect(screen.queryByText('QTH')).not.toBeInTheDocument();
  });

  it('shows reference entries when expanded', () => {
    render(<QCodeTable startExpanded={true} />);
    expect(screen.getByText('QTH')).toBeInTheDocument();
    expect(screen.getByText('73')).toBeInTheDocument();
    expect(screen.getByText('<SK>')).toBeInTheDocument();
  });

  it('filters entries by search text', () => {
    render(<QCodeTable startExpanded={true} />);
    fireEvent.change(
      screen.getByPlaceholderText(
        'Search Q-codes, abbreviations, or Morse...',
      ),
      { target: { value: 'location' } },
    );
    expect(screen.getByText('QTH')).toBeInTheDocument();
    expect(screen.queryByText('QRL')).not.toBeInTheDocument();
  });

  it('uses a header button with expanded state', () => {
    render(<QCodeTable />);
    const header = screen.getByRole('button', {
      name: 'Q-Codes & CW Abbreviations',
    });
    expect(header).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(header);
    expect(header).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('QTH')).toBeInTheDocument();
  });

  it('labels the search input for screen readers', () => {
    render(<QCodeTable startExpanded={true} />);
    expect(
      screen.getByRole('textbox', {
        name: 'Search Q-codes, abbreviations, or Morse code',
      }),
    ).toBeInTheDocument();
  });

  it('filters entries by group toggle', () => {
    render(<QCodeTable startExpanded={true} />);
    const group = screen.getByRole('button', { name: 'Q-codes' });
    expect(group).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(group);
    expect(group).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByText('QTH')).not.toBeInTheDocument();
    expect(screen.getByText('73')).toBeInTheDocument();
  });

  it('plays a tone when an entry is clicked', () => {
    render(<QCodeTable startExpanded={true} />);
    fireEvent.click(screen.getByRole('button', { name: 'Play QTH' }));
    expect(mockPlayTone).toHaveBeenCalled();
  });
});
