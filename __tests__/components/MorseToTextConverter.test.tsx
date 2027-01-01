import '@testing-library/jest-dom';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import MorseToTextConverter from '@/components/MorseToTextConverter';
import { AudioInputMode } from '@/components/conversion-mode-toggle';

// Type for partial props
type PartialProps = Partial<{
  audioInputMode: AudioInputMode;
  setAudioInputMode: (mode: AudioInputMode) => void;
  isListening: boolean;
  morseInput: string;
  setMorseInput: (morse: string) => void;
  decodedText: string;
  audioDevices: MediaDeviceInfo[];
  selectedDeviceId: string;
  setSelectedDeviceId: (id: string) => void;
  startAudioRecognition: () => Promise<void>;
  stopAudioRecognition: () => void;
  enumerateAudioDevices: () => Promise<void>;
  isTestingMic: boolean;
  startTestMicrophone: () => Promise<void>;
  stopTestMicrophone: () => void;
  audioLevel: number;
  testMicError: string | null;
  micError?: string | null;
  receiveWpm?: number;
  onReceiveWpmChange?: (wpm: number) => void;
  signalConfidence?: number;
  decodeFrequency?: number;
  onDecodeFrequencyChange?: (hz: number) => void;
  invalidMorseTokens?: {
    code: string;
    reversedCode: string | null;
    reversedCharacter: string | null;
  }[];
}>;

const defaultProps = {
  audioInputMode: 'microphone' as AudioInputMode,
  setAudioInputMode: jest.fn(),
  isListening: false,
  morseInput: '',
  setMorseInput: jest.fn(),
  decodedText: '',
  audioDevices: [],
  selectedDeviceId: '',
  setSelectedDeviceId: jest.fn(),
  startAudioRecognition: jest.fn().mockResolvedValue(undefined),
  stopAudioRecognition: jest.fn(),
  enumerateAudioDevices: jest.fn().mockResolvedValue(undefined),
  isTestingMic: false,
  startTestMicrophone: jest.fn().mockResolvedValue(undefined),
  stopTestMicrophone: jest.fn(),
  audioLevel: 0,
  testMicError: null,
};

function renderComponent(props: PartialProps = {}) {
  const mergedProps = { ...defaultProps, ...props };
  return render(<MorseToTextConverter {...mergedProps} />);
}

describe('MorseToTextConverter', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Default rendering', () => {
    it('renders the Audio Input card', () => {
      renderComponent();
      expect(screen.getByText('Audio Input')).toBeInTheDocument();
    });

    it('renders the Morse Input card', () => {
      renderComponent();
      expect(screen.getByText('Morse Input')).toBeInTheDocument();
    });

    it('renders the Decoded Text card', () => {
      renderComponent();
      expect(screen.getByText('Decoded Text')).toBeInTheDocument();
    });

    it('shows microphone and file mode toggles', () => {
      renderComponent();
      expect(screen.getByText('Microphone')).toBeInTheDocument();
      expect(screen.getByText('Audio File')).toBeInTheDocument();
    });
  });

  describe('Microphone mode', () => {
    it('shows Start Listening button when not listening', () => {
      renderComponent({ isListening: false });
      expect(screen.getByText('Start Listening')).toBeInTheDocument();
    });

    it('shows Stop Listening button when listening', () => {
      renderComponent({ isListening: true });
      expect(screen.getByText('Stop Listening')).toBeInTheDocument();
    });

    it('shows device selection dropdown', () => {
      renderComponent();
      expect(screen.getByText('Select Microphone')).toBeInTheDocument();
    });

    it('shows a message when no devices are listed yet', () => {
      renderComponent({ audioDevices: [] });
      expect(
        screen.getByText('No microphone listed - click Refresh'),
      ).toBeInTheDocument();
    });

    it('labels the microphone select and the Morse input for screen readers', () => {
      renderComponent();
      expect(
        screen.getByRole('combobox', { name: 'Select Microphone' }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('textbox', { name: 'Morse code input' }),
      ).toBeInTheDocument();
    });

    it('marks the active audio input mode as pressed', () => {
      renderComponent({ audioInputMode: 'file' });
      expect(
        screen.getByRole('button', { name: 'Load audio file for decoding' }),
      ).toHaveAttribute('aria-pressed', 'true');
      expect(
        screen.getByRole('button', { name: 'Real-time microphone input' }),
      ).toHaveAttribute('aria-pressed', 'false');
    });

    it('gives the receive speed slider a spoken value', () => {
      renderComponent({ receiveWpm: 20, onReceiveWpmChange: jest.fn() });
      expect(screen.getByLabelText('Receive speed')).toHaveAttribute(
        'aria-valuetext',
        '20 WPM',
      );
    });

    it('asks for permission only when Refresh is clicked', () => {
      const enumerateAudioDevices = jest.fn().mockResolvedValue(undefined);
      renderComponent({ enumerateAudioDevices });
      expect(enumerateAudioDevices).not.toHaveBeenCalled();
      fireEvent.click(screen.getByTitle('Refresh microphone list'));
      expect(enumerateAudioDevices).toHaveBeenCalledWith(true);
    });

    it('shows a recognition error when micError is set', () => {
      renderComponent({ micError: 'Microphone access denied.' });
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Microphone access denied.',
      );
    });

    it('renders device options when devices available', () => {
      const mockDevices = [
        { deviceId: 'device-1', label: 'Built-in Microphone', kind: 'audioinput', groupId: 'group-1' } as MediaDeviceInfo,
        { deviceId: 'device-2', label: 'External Mic', kind: 'audioinput', groupId: 'group-2' } as MediaDeviceInfo,
      ];
      renderComponent({ audioDevices: mockDevices });
      expect(screen.getByText('Built-in Microphone')).toBeInTheDocument();
      expect(screen.getByText('External Mic')).toBeInTheDocument();
    });

    it('calls startAudioRecognition when Start Listening is clicked', () => {
      const startAudioRecognition = jest.fn().mockResolvedValue(undefined);
      renderComponent({
        startAudioRecognition,
        audioDevices: [{ deviceId: 'mic-1', label: 'Mic', kind: 'audioinput', groupId: 'g1' }] as MediaDeviceInfo[],
        selectedDeviceId: 'mic-1',
        isListening: false,
      });
      fireEvent.click(screen.getByText('Start Listening'));
      expect(startAudioRecognition).toHaveBeenCalledTimes(1);
    });

    it('calls stopAudioRecognition when Stop Listening is clicked', () => {
      const stopAudioRecognition = jest.fn();
      renderComponent({ stopAudioRecognition, isListening: true });
      fireEvent.click(screen.getByText('Stop Listening'));
      expect(stopAudioRecognition).toHaveBeenCalledTimes(1);
    });

    it('disables Start/Stop button when no device selected and devices exist', () => {
      renderComponent({
        selectedDeviceId: '',
        audioDevices: [{ deviceId: 'mic-1', label: 'Mic', kind: 'audioinput', groupId: 'g1' }] as MediaDeviceInfo[],
      });
      expect(screen.getByRole('button', { name: /Start Listening/i })).toBeDisabled();
    });

    it('shows listening status text when listening', () => {
      renderComponent({ isListening: true });
      expect(
        screen.getByText('Listening for Morse code... Speak or play Morse audio'),
      ).toBeInTheDocument();
    });

    it('shows instruction text when not listening', () => {
      renderComponent({ isListening: false });
      expect(
        screen.getByText('Select a microphone and click start to begin'),
      ).toBeInTheDocument();
    });

    it('shows the receive speed and tone filter controls', () => {
      const onReceiveWpmChange = jest.fn();
      renderComponent({
        receiveWpm: 25,
        onReceiveWpmChange,
        decodeFrequency: 700,
      });
      expect(screen.getByText('Receive speed')).toBeInTheDocument();
      expect(screen.getByText('25 WPM')).toBeInTheDocument();
      expect(
        screen.getByText(/Listening for a 700 Hz tone/),
      ).toBeInTheDocument();

      const slider = screen.getByLabelText('Receive speed');
      fireEvent.change(slider, { target: { value: '30' } });
      expect(onReceiveWpmChange).toHaveBeenCalledWith(30);
    });

    it('does not show the receive speed slider without a change handler', () => {
      renderComponent();
      expect(screen.queryByLabelText('Receive speed')).not.toBeInTheDocument();
      expect(screen.getByText('20 WPM')).toBeInTheDocument();
    });

    it('shows signal quality only while listening', () => {
      const { rerender } = render(
        <MorseToTextConverter
          {...defaultProps}
          isListening={false}
          signalConfidence={80}
        />,
      );
      expect(screen.queryByText('Signal quality')).not.toBeInTheDocument();

      rerender(
        <MorseToTextConverter
          {...defaultProps}
          isListening={true}
          signalConfidence={80}
        />,
      );
      expect(screen.getByText('Signal quality')).toBeInTheDocument();
      expect(screen.getByText('Good')).toBeInTheDocument();
    });

    it('shows the matching quality label for other confidence values', () => {
      const { rerender } = render(
        <MorseToTextConverter
          {...defaultProps}
          isListening={true}
          signalConfidence={50}
        />,
      );
      expect(screen.getByText('Fair')).toBeInTheDocument();

      rerender(
        <MorseToTextConverter
          {...defaultProps}
          isListening={true}
          signalConfidence={10}
        />,
      );
      expect(screen.getByText('Weak')).toBeInTheDocument();

      rerender(
        <MorseToTextConverter
          {...defaultProps}
          isListening={true}
          signalConfidence={0}
        />,
      );
      expect(screen.getByText('No signal')).toBeInTheDocument();
    });
  });

  describe('Microphone selection', () => {
    it('calls setSelectedDeviceId on device change', () => {
      const setSelectedDeviceId = jest.fn();
      const mockDevices = [
        { deviceId: 'mic-1', label: 'Mic 1', kind: 'audioinput', groupId: 'g1' } as MediaDeviceInfo,
        { deviceId: 'mic-2', label: 'Mic 2', kind: 'audioinput', groupId: 'g2' } as MediaDeviceInfo,
      ];
      renderComponent({
        audioDevices: mockDevices,
        selectedDeviceId: 'mic-1',
        setSelectedDeviceId,
      });
      
      const select = screen.getByRole('combobox');
      fireEvent.change(select, { target: { value: 'mic-2' } });
      expect(setSelectedDeviceId).toHaveBeenCalledWith('mic-2');
    });

    it('shows device placeholder label when device has no label', () => {
      const mockDevices = [
        { deviceId: 'abc12345', label: '', kind: 'audioinput', groupId: 'g1' } as MediaDeviceInfo,
      ];
      renderComponent({ audioDevices: mockDevices });
      expect(screen.getByText(/Microphone abc12345/)).toBeInTheDocument();
    });

    it('calls enumerateAudioDevices on Refresh click', () => {
      const enumerateAudioDevices = jest.fn().mockResolvedValue(undefined);
      renderComponent({
        enumerateAudioDevices,
        audioDevices: [{ deviceId: 'mic-1', label: 'Mic', kind: 'audioinput', groupId: 'g1' }] as MediaDeviceInfo[],
      });
      fireEvent.click(screen.getByTitle('Refresh microphone list'));
      expect(enumerateAudioDevices).toHaveBeenCalledTimes(1);
    });
  });

  describe('Test Microphone section', () => {
    it('shows Test Microphone button', () => {
      renderComponent();
      expect(screen.getByText('Test Microphone')).toBeInTheDocument();
    });

    it('shows Stop Test button when testing mic', () => {
      renderComponent({ isTestingMic: true });
      expect(screen.getByText('Stop Test')).toBeInTheDocument();
    });

    it('calls startTestMicrophone when Test Microphone clicked', () => {
      const startTestMicrophone = jest.fn().mockResolvedValue(undefined);
      renderComponent({
        startTestMicrophone,
        audioDevices: [{ deviceId: 'mic-1', label: 'Mic', kind: 'audioinput', groupId: 'g1' }] as MediaDeviceInfo[],
        selectedDeviceId: 'mic-1',
      });
      fireEvent.click(screen.getByText('Test Microphone'));
      expect(startTestMicrophone).toHaveBeenCalledTimes(1);
    });

    it('calls stopTestMicrophone when Stop Test clicked', () => {
      const stopTestMicrophone = jest.fn();
      renderComponent({ stopTestMicrophone, isTestingMic: true });
      fireEvent.click(screen.getByText('Stop Test'));
      expect(stopTestMicrophone).toHaveBeenCalledTimes(1);
    });

    it('shows audio level bar when testing mic', () => {
      renderComponent({ isTestingMic: true, audioLevel: 50 });
      expect(screen.getByText('Volume Level')).toBeInTheDocument();
      expect(screen.getByText('Microphone Active')).toBeInTheDocument();
    });

    it('shows No Input Detected when audio level is low', () => {
      renderComponent({ isTestingMic: true, audioLevel: 0 });
      expect(screen.getByText('No Input Detected')).toBeInTheDocument();
    });

    it('shows test mic error when provided', () => {
      renderComponent({ testMicError: 'Microphone access denied.' });
      expect(screen.getByText('Microphone access denied.')).toBeInTheDocument();
    });
  });

  describe('File input mode', () => {
    const makeSosAudio = (sampleRate = 8000, toneHz = 600, wpm = 20) => {
      const dotMs = 1200 / wpm;
      const samplesPerMs = sampleRate / 1000;
      const chunks: Float32Array[] = [];
      const addTone = (ms: number) => {
        const length = Math.round(ms * samplesPerMs);
        const chunk = new Float32Array(length);
        for (let i = 0; i < length; i++) {
          chunk[i] = 0.8 * Math.sin((2 * Math.PI * toneHz * i) / sampleRate);
        }
        chunks.push(chunk);
      };
      const addSilence = (ms: number) => {
        chunks.push(new Float32Array(Math.round(ms * samplesPerMs)));
      };
      addSilence(dotMs * 5);
      const words = ['...', '---', '...'];
      words.forEach((code, index) => {
        if (index > 0) addSilence(dotMs * 3);
        code.split('').forEach((symbol, symbolIndex) => {
          if (symbolIndex > 0) addSilence(dotMs);
          addTone(symbol === '.' ? dotMs : dotMs * 3);
        });
      });
      addSilence(dotMs * 10);
      const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
      const result = new Float32Array(total);
      let offset = 0;
      for (const chunk of chunks) {
        result.set(chunk, offset);
        offset += chunk.length;
      }
      return result;
    };

    it('shows Load Audio File button when in file mode', () => {
      renderComponent({ audioInputMode: 'file' });
      expect(screen.getByText('Load Audio File')).toBeInTheDocument();
    });

    it('shows file decode settings and format hint', () => {
      const onDecodeFrequencyChange = jest.fn();
      renderComponent({
        audioInputMode: 'file',
        decodeFrequency: 700,
        receiveWpm: 20,
        onDecodeFrequencyChange,
        onReceiveWpmChange: jest.fn(),
      });
      expect(screen.getByText('Tone frequency')).toBeInTheDocument();
      expect(screen.getByText('700 Hz')).toBeInTheDocument();
      expect(screen.getByText('Receive speed')).toBeInTheDocument();
      expect(screen.getByText(/Supported formats:/)).toBeInTheDocument();
      expect(screen.queryByText('Decode again')).not.toBeInTheDocument();

      fireEvent.change(screen.getByLabelText('Tone frequency'), {
        target: { value: '800' },
      });
      expect(onDecodeFrequencyChange).toHaveBeenCalledWith(800);
    });

    it('does not show microphone controls in file mode', () => {
      renderComponent({ audioInputMode: 'file' });
      expect(screen.queryByText('Start Listening')).not.toBeInTheDocument();
      expect(screen.queryByText('Select Microphone')).not.toBeInTheDocument();
    });

    it('does not show file controls in microphone mode', () => {
      renderComponent({ audioInputMode: 'microphone' });
      expect(screen.queryByText('Load Audio File')).not.toBeInTheDocument();
    });

    it('shows an error for an unsupported file type', () => {
      const { container } = renderComponent({ audioInputMode: 'file' });
      const input = container.querySelector(
        'input[type="file"]',
      ) as HTMLInputElement;
      const file = new File(['text'], 'notes.txt', { type: 'text/plain' });
      fireEvent.change(input, { target: { files: [file] } });
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Unsupported file type. Use a WAV, MP3, OGG, or M4A file.',
      );
    });

    it('shows an error when the audio file is too large', () => {
      const { container } = renderComponent({ audioInputMode: 'file' });
      const input = container.querySelector(
        'input[type="file"]',
      ) as HTMLInputElement;
      const file = new File(['x'], 'big.wav', { type: 'audio/wav' });
      Object.defineProperty(file, 'size', { value: 11 * 1024 * 1024 });
      fireEvent.change(input, { target: { files: [file] } });
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Audio file is too large. The maximum size is 10 MB.',
      );
    });

    it('decodes an audio file, shows detected speed, and re-decodes on request', async () => {
      const samples = makeSosAudio();
      const close = jest.fn().mockResolvedValue(undefined);
      const decodeAudioData = jest.fn().mockResolvedValue({
        sampleRate: 8000,
        getChannelData: () => samples,
      });
      const windowWithAudio = window as unknown as {
        AudioContext?: unknown;
      };
      const originalAudioContext = windowWithAudio.AudioContext;
      windowWithAudio.AudioContext = jest
        .fn()
        .mockImplementation(() => ({
          decodeAudioData,
          state: 'running',
          close,
        }));

      try {
        const setMorseInput = jest.fn();
        const onReceiveWpmChange = jest.fn();
        const { container, rerender } = render(
          <MorseToTextConverter
            {...defaultProps}
            audioInputMode='file'
            decodeFrequency={600}
            setMorseInput={setMorseInput}
            onReceiveWpmChange={onReceiveWpmChange}
          />,
        );
        const input = container.querySelector(
          'input[type="file"]',
        ) as HTMLInputElement;
        const file = new File(['fake'], 'signal.wav', {
          type: 'audio/wav',
        });
        Object.defineProperty(file, 'arrayBuffer', {
          value: jest.fn().mockResolvedValue(new ArrayBuffer(8)),
        });

        fireEvent.change(input, { target: { files: [file] } });

        await waitFor(() =>
          expect(setMorseInput).toHaveBeenCalledWith('... --- ...'),
        );
        expect(onReceiveWpmChange).toHaveBeenCalledWith(20);
        expect(screen.getByText(/Detected speed: 20 WPM/)).toBeInTheDocument();
        expect(screen.getByText('Loaded: signal.wav')).toBeInTheDocument();
        expect(close).toHaveBeenCalled();

        rerender(
          <MorseToTextConverter
            {...defaultProps}
            audioInputMode='file'
            decodeFrequency={600}
            receiveWpm={15}
            setMorseInput={setMorseInput}
            onReceiveWpmChange={onReceiveWpmChange}
          />,
        );
        fireEvent.click(screen.getByText('Decode again'));
        await waitFor(() =>
          expect(setMorseInput).toHaveBeenCalledTimes(2),
        );
      } finally {
        windowWithAudio.AudioContext = originalAudioContext;
      }
    });

    it('shows an error when audio decoding fails', async () => {
      const windowWithAudio = window as unknown as {
        AudioContext?: unknown;
      };
      const originalAudioContext = windowWithAudio.AudioContext;
      windowWithAudio.AudioContext = jest
        .fn()
        .mockImplementation(() => ({
          decodeAudioData: jest.fn().mockRejectedValue(new Error('bad file')),
          state: 'running',
          close: jest.fn().mockResolvedValue(undefined),
        }));

      const consoleSpy = jest
        .spyOn(console, 'error')
        .mockImplementation(() => {});
      try {
        const { container } = renderComponent({ audioInputMode: 'file' });
        const input = container.querySelector(
          'input[type="file"]',
        ) as HTMLInputElement;
        const file = new File(['bad'], 'broken.mp3', { type: 'audio/mpeg' });
        Object.defineProperty(file, 'arrayBuffer', {
          value: jest.fn().mockResolvedValue(new ArrayBuffer(8)),
        });
        fireEvent.change(input, { target: { files: [file] } });
        await waitFor(() =>
          expect(screen.getByRole('alert')).toHaveTextContent(
            'Could not decode this audio file.',
          ),
        );
      } finally {
        consoleSpy.mockRestore();
        windowWithAudio.AudioContext = originalAudioContext;
      }
    });
  });

  describe('Morse Input section', () => {
    it('shows the morse input textarea', () => {
      renderComponent();
      const textarea = screen.getByPlaceholderText(
        'Enter Morse code here (e.g., ... --- ... or ··· ——— ··· for SOS)',
      );
      expect(textarea).toBeInTheDocument();
    });

    it('displays the morseInput value', () => {
      renderComponent({ morseInput: '... --- ...' });
      const textarea = screen.getByPlaceholderText(
        'Enter Morse code here (e.g., ... --- ... or ··· ——— ··· for SOS)',
      ) as HTMLTextAreaElement;
      expect(textarea.value).toBe('... --- ...');
    });

    it('calls setMorseInput on textarea change', () => {
      const setMorseInput = jest.fn();
      renderComponent({ setMorseInput });
      const textarea = screen.getByPlaceholderText(
        'Enter Morse code here (e.g., ... --- ... or ··· ——— ··· for SOS)',
      );
      fireEvent.change(textarea, { target: { value: '.-' } });
      expect(setMorseInput).toHaveBeenCalledWith('.-');
    });

    it('normalizes Unicode dots, dashes, and multiple spaces as word gaps while typing', () => {
      const setMorseInput = jest.fn();
      renderComponent({ setMorseInput });
      const textarea = screen.getByPlaceholderText(
        'Enter Morse code here (e.g., ... --- ... or ··· ——— ··· for SOS)',
      );
      fireEvent.change(textarea, { target: { value: '···    ———   ···' } });
      expect(setMorseInput).toHaveBeenCalledWith('... / --- / ...');

      fireEvent.change(textarea, { target: { value: '... --- .../-...' } });
      expect(setMorseInput).toHaveBeenLastCalledWith('... --- ... / -...');
    });

    it('keeps one trailing space so the next group can be typed', () => {
      const setMorseInput = jest.fn();
      renderComponent({ setMorseInput });
      const textarea = screen.getByPlaceholderText(
        'Enter Morse code here (e.g., ... --- ... or ··· ——— ··· for SOS)',
      );
      fireEvent.change(textarea, { target: { value: '... ' } });
      expect(setMorseInput).toHaveBeenCalledWith('... ');
    });

    it('cuts Morse input at the limit and shows a clear message', () => {
      const setMorseInput = jest.fn();
      const { rerender } = renderComponent({ setMorseInput });
      const textarea = screen.getByPlaceholderText(
        'Enter Morse code here (e.g., ... --- ... or ··· ——— ··· for SOS)',
      );
      fireEvent.change(textarea, {
        target: { value: '.'.repeat(2100) },
      });
      expect(setMorseInput).toHaveBeenCalledWith('.'.repeat(2000));

      rerender(
        <MorseToTextConverter
          {...defaultProps}
          morseInput={'.'.repeat(2000)}
        />,
      );
      expect(
        screen.getByText(
          'Morse input is limited to 2000 characters. Extra characters are removed.',
        ),
      ).toBeInTheDocument();
    });

    it('shows usage hint text', () => {
      renderComponent();
      expect(
        screen.getByText(
          'Use dots (.) and dashes (-) separated by spaces. Use / for word gaps. You can also paste Unicode dots and dashes (··· ——— ···) or the copied audio symbols with | gaps.',
        ),
      ).toBeInTheDocument();
    });

    it('shows a clear button only when the Morse input has text', () => {
      const setMorseInput = jest.fn();
      const { rerender } = render(
        <MorseToTextConverter {...defaultProps} morseInput='' />,
      );
      expect(screen.queryByLabelText('Clear Morse input')).not.toBeInTheDocument();

      rerender(
        <MorseToTextConverter
          {...defaultProps}
          morseInput='... --- ...'
          setMorseInput={setMorseInput}
        />,
      );
      fireEvent.click(screen.getByLabelText('Clear Morse input'));
      expect(setMorseInput).toHaveBeenCalledWith('');
    });
  });

  describe('Decoded Text section', () => {
    it('shows decoded text when provided', () => {
      renderComponent({ decodedText: 'SOS' });
      expect(screen.getByText('SOS')).toBeInTheDocument();
    });

    it('shows placeholder when no decoded text', () => {
      renderComponent({ decodedText: '' });
      expect(
        screen.getByText('Decoded text will appear here...'),
      ).toBeInTheDocument();
    });

    it('lists invalid Morse tokens so the user can fix them', () => {
      renderComponent({
        decodedText: 'S[?]O',
        invalidMorseTokens: [
          { code: '........', reversedCode: null, reversedCharacter: null },
          {
            code: '---..-',
            reversedCode: '..---',
            reversedCharacter: '2',
          },
        ],
      });
      expect(screen.getByText('S[?]O')).toBeInTheDocument();
      const warning = screen.getByRole('status');
      expect(warning).toHaveTextContent(
        'Invalid Morse codes are shown as [?].',
      );
      expect(warning).toHaveTextContent('........');
      expect(warning).toHaveTextContent('---..- (reversed: ..--- = 2)');
    });
  });

  describe('Mode toggling', () => {
    it('calls setAudioInputMode when Microphone button clicked', () => {
      const setAudioInputMode = jest.fn();
      renderComponent({ setAudioInputMode, audioInputMode: 'file' });
      fireEvent.click(screen.getByText('Microphone'));
      expect(setAudioInputMode).toHaveBeenCalledWith('microphone');
    });

    it('calls setAudioInputMode when Audio File button clicked', () => {
      const setAudioInputMode = jest.fn();
      renderComponent({ setAudioInputMode, audioInputMode: 'microphone' });
      fireEvent.click(screen.getByText('Audio File'));
      expect(setAudioInputMode).toHaveBeenCalledWith('file');
    });
  });
});
