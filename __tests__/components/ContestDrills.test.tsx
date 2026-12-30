import '@testing-library/jest-dom';
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import ContestDrills from '@/components/ContestDrills';

const mockCreateOscillator = jest.fn().mockReturnValue({
  type: '',
  frequency: { setValueAtTime: jest.fn() },
  connect: jest.fn(),
  start: jest.fn(),
  stop: jest.fn(),
  disconnect: jest.fn(),
});

const mockCreateGain = jest.fn().mockReturnValue({
  gain: {
    value: 0,
    setValueAtTime: jest.fn(),
    linearRampToValueAtTime: jest.fn(),
    cancelScheduledValues: jest.fn(),
  },
  connect: jest.fn(),
  disconnect: jest.fn(),
});

const mockAudioContext = {
  createOscillator: mockCreateOscillator,
  createGain: mockCreateGain,
  createAnalyser: jest.fn().mockReturnValue({
    fftSize: 1024,
    frequencyBinCount: 512,
    connect: jest.fn(),
    disconnect: jest.fn(),
  }),
  destination: 'mock-destination',
  state: 'running',
  resume: jest.fn().mockResolvedValue(undefined),
  currentTime: 0,
  close: jest.fn().mockResolvedValue(undefined),
};

function mockRandomSequence(values: number[]) {
  let index = 0;
  return jest
    .spyOn(Math, 'random')
    .mockImplementation(() => values[index++ % values.length]);
}

beforeEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
  const windowWithAudio = window as unknown as {
    AudioContext: unknown;
    webkitAudioContext?: unknown;
  };
  windowWithAudio.AudioContext = jest
    .fn()
    .mockImplementation(() => mockAudioContext);
  windowWithAudio.webkitAudioContext = undefined;
});

describe('ContestDrills', () => {
  it('shows the title, all drill sets, and the Start Drills button', () => {
    render(<ContestDrills />);
    expect(
      screen.getByText('Callsign and Contest Drills'),
    ).toBeInTheDocument();
    expect(screen.getByText('Common callsigns')).toBeInTheDocument();
    expect(screen.getByText('DX callsigns')).toBeInTheDocument();
    expect(screen.getByText('Similar calls')).toBeInTheDocument();
    expect(screen.getByText('RST reports')).toBeInTheDocument();
    expect(screen.getByText('Contest exchanges')).toBeInTheDocument();
    expect(screen.getByText('Start Drills')).toBeInTheDocument();
    expect(screen.getByText('Speed (WPM)')).toBeInTheDocument();
    expect(screen.getByText('Volume')).toBeInTheDocument();
    expect(screen.getByText('Frequency (Hz)')).toBeInTheDocument();
  });

  it('shows the description for the selected drill set', () => {
    render(<ContestDrills />);
    expect(
      screen.getByText(/US-style calls with common prefixes/),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByText('Similar calls'));
    expect(
      screen.getByText(/Callsigns that differ by one dot or dash/),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByText('Contest exchanges'));
    expect(
      screen.getByText(/Callsign, report, and zone or section/),
    ).toBeInTheDocument();
  });

  it('starts a callsign drill and accepts a correct copy', () => {
    mockRandomSequence([0]);
    render(<ContestDrills />);
    fireEvent.click(screen.getByText('Start Drills'));

    expect(screen.getByLabelText('Your copy')).toBeInTheDocument();
    expect(
      screen.getByText(/the answer is hidden until you check it/),
    ).toBeInTheDocument();

    const input = screen.getByLabelText('Your copy');
    fireEvent.change(input, { target: { value: 'k0aa' } });
    fireEvent.click(screen.getByText('Check Answer'));

    expect(screen.getByText('✓ Correct!')).toBeInTheDocument();
    expect(screen.getByText('Next Question')).toBeInTheDocument();
    expect(screen.getByText('Attempts')).toBeInTheDocument();
    expect(screen.getAllByText('100%').length).toBeGreaterThan(0);
    expect(screen.getByText('Morse pattern: -.- ----- .- .-')).toBeInTheDocument();
  });

  it('shows the correct copy, a hint, and weakest item after a wrong answer', () => {
    mockRandomSequence([0]);
    render(<ContestDrills />);
    fireEvent.click(screen.getByText('Start Drills'));

    fireEvent.change(screen.getByLabelText('Your copy'), {
      target: { value: 'K0AB' },
    });
    fireEvent.click(screen.getByText('Check Answer'));

    expect(
      screen.getByText('✗ Not quite — the correct copy was "K0AA"'),
    ).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Listen again and check each character of the callsign.',
    );
    expect(screen.getByText('K0AA · 0% (0/1)')).toBeInTheDocument();
  });

  it('checks contest exchanges part by part', () => {
    mockRandomSequence([0]);
    render(<ContestDrills />);
    fireEvent.click(screen.getByText('Contest exchanges'));
    fireEvent.click(screen.getByText('Start Drills'));

    const input = screen.getByLabelText('Your copy');
    fireEvent.change(input, { target: { value: 'K0AA 599' } });
    fireEvent.click(screen.getByText('Check Answer'));

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Check the zone or section.');
    expect(
      screen.getByText('✗ Not quite — the correct copy was "K0AA 599 01"'),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByText('Next Question'));
    fireEvent.change(screen.getByLabelText('Your copy'), {
      target: { value: 'k0aa 599 01' },
    });
    fireEvent.click(screen.getByText('Check Answer'));
    expect(screen.getByText('✓ Correct!')).toBeInTheDocument();
  });

  it('resets stats and the current item when the drill set changes', () => {
    mockRandomSequence([0]);
    render(<ContestDrills />);
    fireEvent.click(screen.getByText('Start Drills'));
    fireEvent.change(screen.getByLabelText('Your copy'), {
      target: { value: 'K0AA' },
    });
    fireEvent.click(screen.getByText('Check Answer'));
    expect(screen.getByText('✓ Correct!')).toBeInTheDocument();

    fireEvent.click(screen.getByText('RST reports'));
    expect(screen.getByText('Start Drills')).toBeInTheDocument();
    expect(screen.queryByText('✓ Correct!')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Your copy')).not.toBeInTheDocument();
  });

  it('clears the copy with the clear button', () => {
    mockRandomSequence([0]);
    render(<ContestDrills />);
    fireEvent.click(screen.getByText('Start Drills'));

    const input = screen.getByLabelText('Your copy') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'K0A' } });
    expect(input.value).toBe('K0A');
    fireEvent.click(screen.getByLabelText('Clear copy'));
    expect(input.value).toBe('');
  });

  it('uses Enter to check the answer and to go to the next question', () => {
    mockRandomSequence([0]);
    render(<ContestDrills />);
    fireEvent.click(screen.getByText('Start Drills'));

    const input = screen.getByLabelText('Your copy');
    fireEvent.change(input, { target: { value: 'K0AA' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.getByText('✓ Correct!')).toBeInTheDocument();

    // Next item has the same deterministic answer.
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.queryByText('✓ Correct!')).not.toBeInTheDocument();
    expect(screen.getByText('Check Answer')).toBeInTheDocument();
  });

  it('restarts with Start Over after attempts', () => {
    mockRandomSequence([0]);
    render(<ContestDrills />);
    fireEvent.click(screen.getByText('Start Drills'));
    fireEvent.change(screen.getByLabelText('Your copy'), {
      target: { value: 'K0AA' },
    });
    fireEvent.click(screen.getByText('Check Answer'));
    expect(screen.getByText('Start Over')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Start Over'));
    expect(screen.getByText('Check Answer')).toBeInTheDocument();
    expect(screen.queryByText('Attempts')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Your copy')).toHaveValue('');
  });
});
