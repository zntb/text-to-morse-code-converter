import '@testing-library/jest-dom';
import React from 'react';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import PracticeQuiz from '@/components/PracticeQuiz';
import { SAVED_DATA_CLEARED_EVENT } from '@/lib/safe-storage';

// Mock AudioContext for quiz playback
const mockOscillatorFrequency = { setValueAtTime: jest.fn() };
const mockCreateOscillator = jest.fn().mockReturnValue({
  type: '',
  frequency: mockOscillatorFrequency,
  connect: jest.fn(),
  start: jest.fn(),
  stop: jest.fn(),
  disconnect: jest.fn(),
});

const mockGainParam = {
  value: 0,
  setValueAtTime: jest.fn(),
  linearRampToValueAtTime: jest.fn(),
  setValueCurveAtTime: jest.fn(),
};
const mockCreateGain = jest.fn().mockReturnValue({
  gain: mockGainParam,
  connect: jest.fn(),
  disconnect: jest.fn(),
});

const mockCreateBuffer = jest.fn(
  (_channels: number, length: number) => ({
    getChannelData: jest.fn(() => new Float32Array(length)),
  }),
);
const mockCreateBufferSource = jest.fn().mockReturnValue({
  buffer: null,
  loop: false,
  connect: jest.fn(),
  start: jest.fn(),
  stop: jest.fn(),
  disconnect: jest.fn(),
});

const mockAudioContext = {
  createOscillator: mockCreateOscillator,
  createGain: mockCreateGain,
  createBuffer: mockCreateBuffer,
  createBufferSource: mockCreateBufferSource,
  createAnalyser: jest.fn().mockReturnValue({
    fftSize: 512,
    frequencyBinCount: 256,
    connect: jest.fn(),
    disconnect: jest.fn(),
  }),
  destination: 'mock-destination',
  sampleRate: 8000,
  state: 'running',
  resume: jest.fn().mockResolvedValue(undefined),
  currentTime: 0,
  close: jest.fn().mockResolvedValue(undefined),
};

beforeEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
  localStorage.clear();
  const windowWithAudio = window as unknown as {
    AudioContext: unknown;
    webkitAudioContext?: unknown;
  };
  windowWithAudio.AudioContext = jest
    .fn()
    .mockImplementation(() => mockAudioContext);
  windowWithAudio.webkitAudioContext = undefined;
});

describe('PracticeQuiz', () => {
  it('renders the Practice / Learn Mode title', () => {
    render(<PracticeQuiz />);
    expect(screen.getByText('Practice / Learn Mode')).toBeInTheDocument();
  });

  it('shows difficulty level buttons', () => {
    render(<PracticeQuiz />);
    expect(screen.getByText('Beginner')).toBeInTheDocument();
    expect(screen.getByText('Intermediate')).toBeInTheDocument();
    expect(screen.getByText('Advanced')).toBeInTheDocument();
    expect(screen.getByText('Expert')).toBeInTheDocument();
  });

  it('shows beginner description by default', () => {
    render(<PracticeQuiz />);
    expect(
      screen.getByText('10 most common letters (E, T, A, N, O, I, S, H, R, D)'),
    ).toBeInTheDocument();
  });

  it('shows Start Quiz button when no active question', () => {
    render(<PracticeQuiz />);
    expect(screen.getByText('Start Quiz')).toBeInTheDocument();
  });

  it('shows initial stats with all zeros', () => {
    render(<PracticeQuiz />);
    const totals = screen.getAllByText('0');
    expect(totals.length).toBeGreaterThanOrEqual(3);
    expect(screen.getByText('Total')).toBeInTheDocument();
    expect(screen.getByText('Correct')).toBeInTheDocument();
    expect(screen.getByText('Incorrect')).toBeInTheDocument();
    expect(screen.getByText('Accuracy')).toBeInTheDocument();
  });

  it('shows 0% accuracy initially', () => {
    render(<PracticeQuiz />);
    expect(screen.getAllByText('0%').length).toBeGreaterThan(0);
  });

  it('shows streak indicators', () => {
    render(<PracticeQuiz />);
    expect(screen.getByText('Current Streak:')).toBeInTheDocument();
    expect(screen.getByText('Best Streak:')).toBeInTheDocument();
  });

  it('shows audio settings sliders', () => {
    render(<PracticeQuiz />);
    expect(screen.getByText('Speed (WPM)')).toBeInTheDocument();
    expect(screen.getByText('Volume')).toBeInTheDocument();
    expect(screen.getByText('Frequency (Hz)')).toBeInTheDocument();
  });

  it('shows initial speed of 15 WPM', () => {
    render(<PracticeQuiz />);
    expect(screen.getByText('15 WPM')).toBeInTheDocument();
  });

  it('shows initial volume of 20%', () => {
    render(<PracticeQuiz />);
    expect(screen.getByText('20%')).toBeInTheDocument();
  });

  it('shows initial frequency of 700 Hz', () => {
    render(<PracticeQuiz />);
    expect(screen.getByText('700 Hz')).toBeInTheDocument();
  });

  it('changes difficulty description when difficulty is clicked', () => {
    render(<PracticeQuiz />);
    fireEvent.click(screen.getByText('Advanced'));
    expect(
      screen.getByText('Letters + Numbers (36 characters)'),
    ).toBeInTheDocument();
  });

  it('changes to expert description', () => {
    render(<PracticeQuiz />);
    fireEvent.click(screen.getByText('Expert'));
    expect(
      screen.getByText('All available characters'),
    ).toBeInTheDocument();
  });

  it('starts a quiz and shows question when Start Quiz is clicked', () => {
    render(<PracticeQuiz />);
    fireEvent.click(screen.getByText('Start Quiz'));
    // After starting, the Morse code display should appear
    // and the play again button should be visible
    expect(screen.getByText('Play Again')).toBeInTheDocument();
  });

  it('shows answer options after quiz starts', () => {
    render(<PracticeQuiz />);
    fireEvent.click(screen.getByText('Start Quiz'));
    // Answer buttons should appear as letter options
    const optionButtons = screen.getAllByRole('button').filter(
      btn => btn.textContent && btn.textContent.length === 1 && btn.textContent === btn.textContent.toUpperCase(),
    );
    expect(optionButtons.length).toBeGreaterThanOrEqual(4);
  });

  it('shows practice mode and practice item controls', () => {
    render(<PracticeQuiz />);
    expect(screen.getByText('Practice Mode')).toBeInTheDocument();
    expect(screen.getByText('Read Morse')).toBeInTheDocument();
    expect(screen.getByText('Listen (head copy)')).toBeInTheDocument();
    expect(screen.getByText('Practice Items')).toBeInTheDocument();
    expect(screen.getByText('Characters')).toBeInTheDocument();
    expect(screen.getByText('Words')).toBeInTheDocument();
  });

  it('hides the Morse pattern in listening mode until the answer is given', () => {
    const values = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
    let index = 0;
    jest.spyOn(Math, 'random').mockImplementation(
      () => values[index++ % values.length],
    );
    render(<PracticeQuiz />);
    fireEvent.click(screen.getByText('Listen (head copy)'));
    expect(
      screen.getByText(/The Morse pattern is shown only after you answer/),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByText('Start Quiz'));
    expect(
      screen.getByText(/Listen, then choose the character you hear/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/The Morse pattern is hidden until you answer/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/^Morse pattern:/)).not.toBeInTheDocument();
    expect(screen.queryByText('.')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'E' }));
    expect(screen.getByText(/Morse pattern:/)).toBeInTheDocument();
    expect(screen.getByText('✓ Correct!')).toBeInTheDocument();
  });

  it('shows Play Again and Slow Repeat buttons in listening mode', () => {
    render(<PracticeQuiz />);
    fireEvent.click(screen.getByText('Listen (head copy)'));
    fireEvent.click(screen.getByText('Start Quiz'));
    expect(screen.getByText('Play Again')).toBeInTheDocument();
    expect(screen.getByText('Slow Repeat (9 WPM)')).toBeInTheDocument();
  });

  it('does not show Slow Repeat in read mode', () => {
    render(<PracticeQuiz />);
    fireEvent.click(screen.getByText('Start Quiz'));
    expect(screen.queryByText(/Slow Repeat/)).not.toBeInTheDocument();
  });

  it('shows optional band conditions only in listening mode', () => {
    render(<PracticeQuiz />);
    expect(screen.queryByText('Band Conditions')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('Listen (head copy)'));
    expect(screen.getByText('Band Conditions')).toBeInTheDocument();

    const noiseSwitch = screen.getByRole('switch', {
      name: 'White noise (QRN)',
    });
    const fadingSwitch = screen.getByRole('switch', {
      name: 'Fading (QSB)',
    });
    const pileupSwitch = screen.getByRole('switch', {
      name: 'Second station / pileup (QRM)',
    });
    expect(noiseSwitch).toHaveAttribute('aria-checked', 'false');
    expect(fadingSwitch).toHaveAttribute('aria-checked', 'false');
    expect(pileupSwitch).toHaveAttribute('aria-checked', 'false');
    expect(screen.queryByLabelText('Signal-to-noise (dB)')).not.toBeInTheDocument();

    fireEvent.click(noiseSwitch);
    expect(noiseSwitch).toHaveAttribute('aria-checked', 'true');
    const snrSlider = screen.getByLabelText('Signal-to-noise (dB)');
    expect(snrSlider).toHaveValue('10');
    expect(screen.getByText('10 dB')).toBeInTheDocument();

    fireEvent.change(snrSlider, { target: { value: '25' } });
    expect(screen.getByText('25 dB')).toBeInTheDocument();

    fireEvent.click(fadingSwitch);
    expect(fadingSwitch).toHaveAttribute('aria-checked', 'true');
  });

  it('shows the second station pitch and updates it with the wanted pitch', () => {
    render(<PracticeQuiz />);
    fireEvent.click(screen.getByText('Listen (head copy)'));
    fireEvent.click(
      screen.getByRole('switch', { name: 'Second station / pileup (QRM)' }),
    );

    expect(
      screen.getByText(/Second station pitch: 920 Hz\./),
    ).toBeInTheDocument();
    expect(screen.getByText(/Wanted pitch: 700 Hz\./)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Frequency (Hz)'), {
      target: { value: '1000' },
    });
    expect(
      screen.getByText(/Second station pitch: 780 Hz\./),
    ).toBeInTheDocument();
    expect(screen.getByText(/Wanted pitch: 1000 Hz\./)).toBeInTheDocument();
  });

  it('plays a wanted tone with noise, fading, and a second station', async () => {
    const values = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
    let index = 0;
    jest.spyOn(Math, 'random').mockImplementation(
      () => values[index++ % values.length],
    );

    render(<PracticeQuiz />);
    fireEvent.click(screen.getByText('Listen (head copy)'));
    const noiseSwitch = screen.getByRole('switch', {
      name: 'White noise (QRN)',
    });
    const fadingSwitch = screen.getByRole('switch', {
      name: 'Fading (QSB)',
    });
    const pileupSwitch = screen.getByRole('switch', {
      name: 'Second station / pileup (QRM)',
    });
    fireEvent.click(noiseSwitch);
    fireEvent.click(fadingSwitch);
    fireEvent.click(pileupSwitch);
    expect(noiseSwitch).toHaveAttribute('aria-checked', 'true');
    expect(fadingSwitch).toHaveAttribute('aria-checked', 'true');
    expect(pileupSwitch).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByText('Start Quiz'));

    await waitFor(
      () => {
        expect(mockCreateBufferSource).toHaveBeenCalled();
        expect(mockCreateBuffer).toHaveBeenCalledWith(1, 16000, 8000);
        expect(mockGainParam.setValueCurveAtTime).toHaveBeenCalled();
        expect(mockOscillatorFrequency.setValueAtTime).toHaveBeenCalledWith(
          920,
          expect.any(Number),
        );
        expect(mockOscillatorFrequency.setValueAtTime).toHaveBeenCalledWith(
          700,
          expect.any(Number),
        );
      },
      { timeout: 2000 },
    );
  });

  it('tracks per-character accuracy and shows the weakest character first', () => {
    const values = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
    let index = 0;
    jest.spyOn(Math, 'random').mockImplementation(
      () => values[index++ % values.length],
    );
    render(<PracticeQuiz />);
    fireEvent.click(screen.getByText('Start Quiz'));

    // First question is E (first beginner character). Answer it correctly.
    expect(screen.getByRole('button', { name: 'E' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'E' }));
    expect(screen.getByText('Weakest characters (lowest accuracy first)')).toBeInTheDocument();
    expect(screen.getByText('E · 100% (1/1)')).toBeInTheDocument();

    // Next question is also E. Answer it wrong with another letter.
    index = 0;
    fireEvent.click(screen.getByText('Next Question'));
    const otherOption = screen
      .getAllByRole('button')
      .find(
        btn =>
          btn.textContent &&
          btn.textContent.length === 1 &&
          btn.textContent !== 'E' &&
          btn.textContent === btn.textContent.toUpperCase(),
      );
    expect(otherOption).toBeTruthy();
    if (otherOption) fireEvent.click(otherOption);
    expect(screen.getByText('E · 50% (1/2)')).toBeInTheDocument();
  });

  it('supports word practice with its own weakest list', () => {
    const values = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
    let index = 0;
    jest.spyOn(Math, 'random').mockImplementation(
      () => values[index++ % values.length],
    );
    render(<PracticeQuiz />);
    fireEvent.click(screen.getByText('Words'));
    expect(
      screen.getByText(/Common CW words \(CQ, DE, 73, SOS/),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByText('Start Quiz'));
    // First word is CQ.
    fireEvent.click(screen.getByRole('button', { name: 'CQ' }));
    expect(screen.getByText('Weakest words (lowest accuracy first)')).toBeInTheDocument();
    expect(screen.getByText('CQ · 100% (1/1)')).toBeInTheDocument();
  });

  it('switches back to characters and resets the question', () => {
    render(<PracticeQuiz />);
    fireEvent.click(screen.getByText('Words'));
    fireEvent.click(screen.getByText('Start Quiz'));
    fireEvent.click(screen.getByText('Characters'));
    expect(screen.getByText('Start Quiz')).toBeInTheDocument();
  });

  it('shows the Koch drill set starting with K and M', () => {
    render(<PracticeQuiz />);
    expect(screen.getByText('Koch')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Koch'));
    expect(screen.getByText(/Koch order: K M \(2 characters unlocked\)/)).toBeInTheDocument();
    expect(screen.getByText('Koch drill set')).toBeInTheDocument();
    expect(screen.getByText('2 characters unlocked')).toBeInTheDocument();
    expect(screen.getByText('K M')).toBeInTheDocument();
    expect(
      screen.getByText(/Score at least 80% on 10 answers/),
    ).toBeInTheDocument();

    const addButton = screen.getByRole('button', {
      name: 'Add next character: R',
    });
    expect(addButton).toBeDisabled();
    expect(screen.getByText(/This set: 0\/0 correct/)).toBeInTheDocument();
  });

  it('unlocks the next Koch character only after a good score', () => {
    const values = [0, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9];
    let index = 0;
    jest.spyOn(Math, 'random').mockImplementation(
      () => values[index++ % values.length],
    );
    render(<PracticeQuiz />);
    fireEvent.click(screen.getByText('Koch'));
    fireEvent.click(screen.getByText('Start Quiz'));

    for (let i = 0; i < 10; i++) {
      if (i > 0) {
        index = 0;
        fireEvent.click(screen.getByText('Next Question'));
      }
      fireEvent.click(screen.getByRole('button', { name: 'K' }));
    }

    const addButton = screen.getByRole('button', {
      name: 'Add next character: R',
    });
    expect(addButton).toBeEnabled();
    expect(
      screen.getByText('Good score! Ready to add the next character.'),
    ).toBeInTheDocument();

    fireEvent.click(addButton);
    expect(screen.getByText('3 characters unlocked')).toBeInTheDocument();
    expect(screen.getByText('K M R')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Add next character: S' }),
    ).toBeDisabled();

    fireEvent.click(screen.getByText('Reset Koch progress'));
    expect(screen.getByText('2 characters unlocked')).toBeInTheDocument();
    expect(screen.getByText('K M')).toBeInTheDocument();
  });

  it('keeps the add button locked below 80 percent accuracy', () => {
    const values = [0, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9];
    let index = 0;
    jest.spyOn(Math, 'random').mockImplementation(
      () => values[index++ % values.length],
    );
    render(<PracticeQuiz />);
    fireEvent.click(screen.getByText('Koch'));
    fireEvent.click(screen.getByText('Start Quiz'));

    // Answer 10 questions, get 2 wrong (8/10 = 80% is the pass line).
    // Use 3 wrong here: 7/10 is below the pass line.
    for (let i = 0; i < 10; i++) {
      if (i > 0) {
        index = 0;
        fireEvent.click(screen.getByText('Next Question'));
      }
      if (i < 3) {
        fireEvent.click(screen.getByRole('button', { name: 'M' }));
      } else {
        fireEvent.click(screen.getByRole('button', { name: 'K' }));
      }
    }

    expect(
      screen.getByRole('button', { name: 'Add next character: R' }),
    ).toBeDisabled();
    expect(screen.queryByText(/Good score!/)).not.toBeInTheDocument();
    expect(screen.getByText(/This set: 7\/10 correct \(70%\)/)).toBeInTheDocument();
  });

  it('resets Koch progress when saved data is cleared', () => {
    localStorage.setItem('morse-koch-unlocked', '5');
    render(<PracticeQuiz />);
    fireEvent.click(screen.getByText('Koch'));
    expect(screen.getByText('5 characters unlocked')).toBeInTheDocument();

    act(() => {
      window.dispatchEvent(new Event(SAVED_DATA_CLEARED_EVENT));
    });

    expect(screen.getByText('2 characters unlocked')).toBeInTheDocument();
  });
});
