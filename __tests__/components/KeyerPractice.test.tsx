import '@testing-library/jest-dom';
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import KeyerPractice from '@/components/KeyerPractice';

const mockAudioContext = {
  currentTime: 0,
  state: 'running',
  destination: 'mock-destination',
  resume: jest.fn().mockResolvedValue(undefined),
  close: jest.fn().mockResolvedValue(undefined),
  createOscillator: jest.fn(),
  createGain: jest.fn(),
};

mockAudioContext.createOscillator.mockImplementation(() => ({
  type: '',
  frequency: { setValueAtTime: jest.fn() },
  connect: jest.fn(),
  start: jest.fn(),
  stop: jest.fn(),
  disconnect: jest.fn(),
  context: mockAudioContext,
}));

mockAudioContext.createGain.mockImplementation(() => ({
  gain: {
    value: 0,
    setValueAtTime: jest.fn(),
    linearRampToValueAtTime: jest.fn(),
    cancelScheduledValues: jest.fn(),
  },
  connect: jest.fn(),
  disconnect: jest.fn(),
}));

function wait(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function hold(ms: number) {
  await act(async () => {
    await wait(ms);
  });
}

beforeEach(() => {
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

afterEach(() => {
  jest.useRealTimers();
});

describe('KeyerPractice', () => {
  it('renders the title, mode controls, paddle options, and reset button', () => {
    render(<KeyerPractice />);
    expect(
      screen.getByText('Paddle and Straight-Key Practice'),
    ).toBeInTheDocument();
    expect(screen.getByText('Paddles (Z / X)')).toBeInTheDocument();
    expect(screen.getByText('Straight key (Space)')).toBeInTheDocument();
    expect(screen.getByLabelText('Practice speed')).toHaveValue('15');
    expect(screen.getByText('15 WPM')).toBeInTheDocument();
    expect(screen.getByText('Mode A')).toBeInTheDocument();
    expect(screen.getByText('Mode B')).toBeInTheDocument();
    expect(screen.getByLabelText('Dit/dah memory')).toBeChecked();
    expect(screen.getByText('DIT')).toBeInTheDocument();
    expect(screen.getByText('DAH')).toBeInTheDocument();
    expect(
      screen.getByText('Send characters with the keys to see them here.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Reset')).toBeInTheDocument();
  });

  it('changes speed and toggles iambic options', () => {
    render(<KeyerPractice />);
    const slider = screen.getByLabelText('Practice speed');
    fireEvent.change(slider, { target: { value: '25' } });
    expect(screen.getByText('25 WPM')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Mode A'));
    expect(screen.getByText('Mode A')).toBeInTheDocument();

    const memory = screen.getByLabelText('Dit/dah memory');
    fireEvent.click(memory);
    expect(memory).not.toBeChecked();
  });

  it('switches to straight-key mode and shows Space instructions', () => {
    render(<KeyerPractice />);
    fireEvent.click(screen.getByText('Straight key (Space)'));
    expect(screen.getByText('STRAIGHT KEY')).toBeInTheDocument();
    expect(screen.getByText(/Hold Space to send/)).toBeInTheDocument();
    expect(screen.queryByText('Iambic mode')).not.toBeInTheDocument();
  });

  it('decodes a straight-key dit from Space', async () => {
    render(<KeyerPractice />);
    fireEvent.click(screen.getByText('Straight key (Space)'));
    fireEvent.change(screen.getByLabelText('Practice speed'), {
      target: { value: '30' },
    });

    fireEvent.keyDown(window, { key: ' ', code: 'Space' });
    expect(screen.getByText('STRAIGHT KEY · KEY DOWN')).toBeInTheDocument();
    await hold(42);
    fireEvent.keyUp(window, { key: ' ', code: 'Space' });
    expect(screen.getByText('STRAIGHT KEY')).toBeInTheDocument();

    // Wait for the letter gap timer (2 dot units at 30 WPM = 80 ms).
    expect(
      await screen.findByLabelText(/^E( \(timing error\))?$/, {}, { timeout: 2000 }),
    ).toBeInTheDocument();
    expect(screen.getByText('Elements')).toBeInTheDocument();
    expect(screen.getByText('Timing score')).toBeInTheDocument();
  });

  it('highlights a straight-key timing error on a long dah', async () => {
    render(<KeyerPractice />);
    fireEvent.click(screen.getByText('Straight key (Space)'));
    fireEvent.change(screen.getByLabelText('Practice speed'), {
      target: { value: '30' },
    });

    fireEvent.keyDown(window, { key: ' ', code: 'Space' });
    await hold(210);
    fireEvent.keyUp(window, { key: ' ', code: 'Space' });

    expect(
      await screen.findByLabelText('T (timing error)', {}, { timeout: 2000 }),
    ).toBeInTheDocument();
    expect(screen.getByText('Timing errors (1):')).toBeInTheDocument();
    expect(screen.getByText(/Dah: .* ms \(ideal 120 ms/)).toBeInTheDocument();
  });

  it('decodes a dit from the Z paddle', async () => {
    render(<KeyerPractice />);
    fireEvent.change(screen.getByLabelText('Practice speed'), {
      target: { value: '30' },
    });

    fireEvent.keyDown(window, { key: 'z' });
    await hold(50);
    fireEvent.keyUp(window, { key: 'z' });

    expect(
      await screen.findByLabelText(/^E( \(timing error\))?$/, {}, { timeout: 2000 }),
    ).toBeInTheDocument();
  });

  it('clears decoded text and score with Reset', async () => {
    render(<KeyerPractice />);
    fireEvent.click(screen.getByText('Straight key (Space)'));
    fireEvent.change(screen.getByLabelText('Practice speed'), {
      target: { value: '30' },
    });

    fireEvent.keyDown(window, { key: ' ', code: 'Space' });
    await hold(42);
    fireEvent.keyUp(window, { key: ' ', code: 'Space' });
    expect(
      await screen.findByLabelText(/^E( \(timing error\))?$/, {}, { timeout: 2000 }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByText('Reset'));
    expect(
      screen.getByText('Send characters with the keys to see them here.'),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText(/^E/)).not.toBeInTheDocument();
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(1);
  });
});
