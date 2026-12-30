import '@testing-library/jest-dom';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import QsoSimulator from '@/components/QsoSimulator';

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
  },
  connect: jest.fn(),
  disconnect: jest.fn(),
});

const mockAudioContext = {
  createOscillator: mockCreateOscillator,
  createGain: mockCreateGain,
  createAnalyser: jest.fn().mockReturnValue({
    fftSize: 512,
    frequencyBinCount: 256,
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

describe('QsoSimulator', () => {
  it('shows the title, steps, and Start QSO button', () => {
    render(<QsoSimulator />);
    expect(screen.getByText('On-Air QSO Simulator')).toBeInTheDocument();
    expect(screen.getByText(/Practice a short CW contact/)).toBeInTheDocument();
    expect(screen.getByText('Start QSO')).toBeInTheDocument();
  });

  it('shows operator fallbacks and profile details', () => {
    const { rerender } = render(<QsoSimulator />);
    expect(screen.getByText(/N0CALL/)).toBeInTheDocument();
    expect(screen.getByText(/NAME · QTH · RIG/)).toBeInTheDocument();

    rerender(
      <QsoSimulator
        profile={{
          callsign: 'w1aw',
          name: 'Alex',
          qth: 'Austin TX',
          rig: 'KX3',
          antenna: '',
          power: '',
        }}
      />,
    );
    expect(screen.getByText('W1AW')).toBeInTheDocument();
    expect(screen.getByText(/Alex · Austin TX · KX3/)).toBeInTheDocument();
  });

  it('starts a QSO with a CQ call and shows stage one', () => {
    mockRandomSequence([0, 0, 0, 0, 0]);
    render(<QsoSimulator />);
    fireEvent.click(screen.getByText('Start QSO'));

    expect(
      screen.getByRole('heading', { name: '1. Answer the CQ call' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Station sends')).toBeInTheDocument();
    expect(
      screen.getAllByText('CQ CQ DE K1ABC K1ABC K').length,
    ).toBeGreaterThan(0);
    expect(screen.getByText('Your reply')).toBeInTheDocument();
    expect(
      screen.getByText(/Call the station, give your callsign/),
    ).toBeInTheDocument();
  });

  it('shows hints when the reply is missing parts', () => {
    mockRandomSequence([0, 0, 0, 0, 0]);
    render(<QsoSimulator />);
    fireEvent.click(screen.getByText('Start QSO'));

    fireEvent.change(screen.getByLabelText('Your reply'), {
      target: { value: 'TEST' },
    });
    fireEvent.click(screen.getByText('Send Reply'));

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Include the station callsign (K1ABC).');
    expect(alert).toHaveTextContent('Include your callsign (N0CALL).');
    expect(alert).toHaveTextContent('End with K');
    expect(
      screen.getByRole('heading', { name: '1. Answer the CQ call' }),
    ).toBeInTheDocument();
  });

  it('walks through the full QSO when answers are correct', () => {
    mockRandomSequence([0, 0, 0, 0, 0]);
    render(<QsoSimulator />);
    fireEvent.click(screen.getByText('Start QSO'));

    // Step 1: answer the CQ call.
    const replyBox = screen.getByLabelText('Your reply');
    fireEvent.change(replyBox, { target: { value: 'K1ABC DE N0CALL K' } });
    fireEvent.click(screen.getByText('Send Reply'));

    expect(
      screen.getByRole('heading', {
        name: '2. Exchange report, name, QTH, and rig',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'N0CALL DE K1ABC R UR RST 599 599 NAME Sam QTH Boston MA RIG IC-7300 K',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(/Good! That reply has the parts/)).toBeInTheDocument();
    expect((replyBox as HTMLTextAreaElement).value).toBe('');

    // Step 2: exchange report, name, QTH, and rig.
    fireEvent.change(replyBox, {
      target: {
        value:
          'K1ABC DE N0CALL UR RST 599 599 NAME NAME QTH QTH RIG RIG K',
      },
    });
    fireEvent.click(screen.getByText('Send Reply'));

    expect(
      screen.getByRole('heading', { name: '3. Sign off with 73 and SK' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('N0CALL DE K1ABC TU 73 QSL DE K1ABC <SK>'),
    ).toBeInTheDocument();

    // Step 3: sign off.
    fireEvent.change(replyBox, {
      target: { value: '73 DE N0CALL <SK>' },
    });
    fireEvent.click(screen.getByText('Send Reply'));

    expect(screen.getByText('QSO complete!')).toBeInTheDocument();
    expect(screen.getByText('Start a new QSO')).toBeInTheDocument();
  });

  it('uses profile details in hints and the example reply', () => {
    mockRandomSequence([0, 0, 0, 0, 0]);
    render(
      <QsoSimulator
        profile={{
          callsign: 'W1AW',
          name: 'Alex',
          qth: 'Austin TX',
          rig: 'KX3',
          antenna: '',
          power: '',
        }}
      />,
    );
    fireEvent.click(screen.getByText('Start QSO'));

    fireEvent.click(screen.getByText('Show Hint'));
    expect(
      screen.getAllByText('K1ABC DE W1AW K').length,
    ).toBeGreaterThan(0);
    expect(screen.getByText('Hide Hint')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Your reply'), {
      target: { value: 'K1ABC DE W1AW K' },
    });
    fireEvent.click(screen.getByText('Send Reply'));

    // Missing exchange details should show the profile details in the hints.
    fireEvent.click(screen.getByText('Show Hint'));
    fireEvent.change(screen.getByLabelText('Your reply'), {
      target: { value: 'K1ABC UR RST 599 K' },
    });
    fireEvent.click(screen.getByText('Send Reply'));
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Add your name (Alex).');
    expect(alert).toHaveTextContent('Add your QTH (Austin TX).');
    expect(alert).toHaveTextContent('Add your rig (KX3).');
  });

  it('clears the reply box with its clear button', () => {
    mockRandomSequence([0, 0, 0, 0, 0]);
    render(<QsoSimulator />);
    fireEvent.click(screen.getByText('Start QSO'));

    const replyBox = screen.getByLabelText('Your reply') as HTMLTextAreaElement;
    fireEvent.change(replyBox, { target: { value: 'K1ABC' } });
    expect(replyBox.value).toBe('K1ABC');
    fireEvent.click(screen.getByLabelText('Clear reply'));
    expect(replyBox.value).toBe('');
  });

  it('starts a new QSO from the done screen', () => {
    mockRandomSequence([0, 0, 0, 0, 0]);
    render(<QsoSimulator />);
    fireEvent.click(screen.getByText('Start QSO'));
    const replyBox = screen.getByLabelText('Your reply');
    fireEvent.change(replyBox, { target: { value: 'K1ABC DE N0CALL K' } });
    fireEvent.click(screen.getByText('Send Reply'));
    fireEvent.change(replyBox, {
      target: {
        value:
          'K1ABC DE N0CALL UR RST 599 599 NAME NAME QTH QTH RIG RIG K',
      },
    });
    fireEvent.click(screen.getByText('Send Reply'));
    fireEvent.change(replyBox, { target: { value: '73 DE N0CALL <SK>' } });
    fireEvent.click(screen.getByText('Send Reply'));
    expect(screen.getByText('QSO complete!')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Start a new QSO'));
    expect(
      screen.getByRole('heading', { name: '1. Answer the CQ call' }),
    ).toBeInTheDocument();
  });
});
