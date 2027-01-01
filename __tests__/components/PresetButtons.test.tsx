import '@testing-library/jest-dom';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import PresetButtons, { BUILT_IN_PRESETS } from '@/components/PresetButtons';
import { PRESET_MAX_COUNT } from '@/lib/presets';

describe('PresetButtons', () => {
  const defaultProps = {
    customPresets: [],
    showPresetInput: false,
    newPresetName: '',
    newPresetText: '',
    onApplyPreset: jest.fn(),
    onDeletePreset: jest.fn(),
    onRenamePreset: jest.fn(),
    onMovePreset: jest.fn(),
    onShowPresetInput: jest.fn(),
    onNewPresetNameChange: jest.fn(),
    onNewPresetTextChange: jest.fn(),
    onSavePreset: jest.fn(),
  };

  it('renders Quick Presets label', () => {
    render(<PresetButtons {...defaultProps} />);
    expect(screen.getByText('Quick Presets:')).toBeInTheDocument();
  });

  it('renders built-in preset buttons (SOS, MAYDAY, CQ, 73)', () => {
    render(<PresetButtons {...defaultProps} />);
    expect(screen.getByText('SOS')).toBeInTheDocument();
    expect(screen.getByText('MAYDAY')).toBeInTheDocument();
    expect(screen.getByText('CQ')).toBeInTheDocument();
    expect(screen.getByText('73')).toBeInTheDocument();
  });

  it('calls onApplyPreset when a built-in preset is clicked', () => {
    const onApplyPreset = jest.fn();
    render(
      <PresetButtons {...defaultProps} onApplyPreset={onApplyPreset} />,
    );
    fireEvent.click(screen.getByText('SOS'));
    expect(onApplyPreset).toHaveBeenCalledWith('SOS');
  });

  it('includes QSO presets that use station profile placeholders', () => {
    const byName = Object.fromEntries(
      BUILT_IN_PRESETS.map(preset => [preset.name, preset.text]),
    );
    expect(byName['CQ']).toContain('{CALL}');
    expect(byName['QSO']).toContain('{NAME}');
    expect(byName['QSO']).toContain('{QTH}');
    expect(byName['RIG/ANT/PWR']).toBe('RIG {RIG} ANT {ANT} PWR {PWR}');
  });

  it('renders Add Custom button', () => {
    render(<PresetButtons {...defaultProps} />);
    expect(screen.getByText('Add Custom')).toBeInTheDocument();
  });

  it('shows preset input fields when showPresetInput is true', () => {
    render(
      <PresetButtons {...defaultProps} showPresetInput={true} />,
    );
    expect(screen.getByPlaceholderText('Name')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Message')).toBeInTheDocument();
    expect(screen.getByText('Save')).toBeInTheDocument();
    expect(screen.getByText('Cancel')).toBeInTheDocument();
  });

  it('calls onShowPresetInput when Add Custom is clicked', () => {
    const onShowPresetInput = jest.fn();
    render(
      <PresetButtons
        {...defaultProps}
        onShowPresetInput={onShowPresetInput}
      />,
    );
    fireEvent.click(screen.getByText('Add Custom'));
    expect(onShowPresetInput).toHaveBeenCalledWith(true);
  });

  it('calls onSavePreset with name and text when Save is clicked', () => {
    const onSavePreset = jest.fn();
    render(
      <PresetButtons
        {...defaultProps}
        showPresetInput={true}
        newPresetName="Test"
        newPresetText="HELLO"
        onSavePreset={onSavePreset}
      />,
    );
    fireEvent.click(screen.getByText('Save'));
    expect(onSavePreset).toHaveBeenCalledWith('Test', 'HELLO');
  });

  it('disables Save button when name or text is empty', () => {
    render(
      <PresetButtons
        {...defaultProps}
        showPresetInput={true}
        newPresetName=""
        newPresetText=""
      />,
    );
    expect(screen.getByText('Save')).toBeDisabled();
  });

  it('renders custom presets when provided', () => {
    const customPresets = [
      { id: 'custom-1', name: 'Custom1', text: 'CUSTOM TEXT' },
    ];
    render(
      <PresetButtons
        {...defaultProps}
        customPresets={customPresets}
      />,
    );
    expect(screen.getByText('Custom1')).toBeInTheDocument();
  });

  it('calls onDeletePreset when custom preset delete is clicked', () => {
    const onDeletePreset = jest.fn();
    const customPresets = [
      { id: 'custom-1', name: 'Custom1', text: 'CUSTOM TEXT' },
    ];
    render(
      <PresetButtons
        {...defaultProps}
        customPresets={customPresets}
        onDeletePreset={onDeletePreset}
      />,
    );
    fireEvent.click(screen.getByLabelText('Delete Custom1'));
    expect(onDeletePreset).toHaveBeenCalledWith('custom-1');
  });

  it('calls onMovePreset for left and right moves', () => {
    const onMovePreset = jest.fn();
    const customPresets = [
      { id: 'custom-1', name: 'First', text: 'ONE' },
      { id: 'custom-2', name: 'Second', text: 'TWO' },
    ];
    render(
      <PresetButtons
        {...defaultProps}
        customPresets={customPresets}
        onMovePreset={onMovePreset}
      />,
    );
    expect(screen.getByLabelText('Move First left')).toBeDisabled();
    expect(screen.getByLabelText('Move Second right')).toBeDisabled();
    fireEvent.click(screen.getByLabelText('Move Second left'));
    expect(onMovePreset).toHaveBeenCalledWith('custom-2', -1);
    fireEvent.click(screen.getByLabelText('Move First right'));
    expect(onMovePreset).toHaveBeenCalledWith('custom-1', 1);
  });

  it('renames a custom preset', () => {
    const onRenamePreset = jest.fn();
    const customPresets = [
      { id: 'custom-1', name: 'Custom1', text: 'CUSTOM TEXT' },
    ];
    render(
      <PresetButtons
        {...defaultProps}
        customPresets={customPresets}
        onRenamePreset={onRenamePreset}
      />,
    );
    fireEvent.click(screen.getByLabelText('Rename Custom1'));
    fireEvent.change(screen.getByLabelText('New name for Custom1'), {
      target: { value: ' My Call ' },
    });
    fireEvent.click(screen.getByText('Save'));
    expect(onRenamePreset).toHaveBeenCalledWith('custom-1', 'My Call');
  });

  it('shows an error when a rename uses an existing preset name', () => {
    const onRenamePreset = jest.fn();
    const customPresets = [
      { id: 'custom-1', name: 'Custom1', text: 'ONE' },
      { id: 'custom-2', name: 'Custom2', text: 'TWO' },
    ];
    render(
      <PresetButtons
        {...defaultProps}
        customPresets={customPresets}
        onRenamePreset={onRenamePreset}
      />,
    );
    fireEvent.click(screen.getByLabelText('Rename Custom1'));
    fireEvent.change(screen.getByLabelText('New name for Custom1'), {
      target: { value: 'custom2' },
    });
    fireEvent.click(screen.getByText('Save'));
    expect(
      screen.getByText('A preset named "custom2" already exists.'),
    ).toBeInTheDocument();
    expect(onRenamePreset).not.toHaveBeenCalled();
  });

  it('shows an error and disables Save for a duplicate or reserved name', () => {
    render(
      <PresetButtons
        {...defaultProps}
        showPresetInput={true}
        newPresetName="cq"
        newPresetText="HELLO"
      />,
    );
    expect(
      screen.getByText('A preset named "cq" already exists.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Save')).toBeDisabled();
  });

  it('does not call onSavePreset for a duplicate custom name', () => {
    const onSavePreset = jest.fn();
    const customPresets = [
      { id: 'custom-1', name: 'Mine', text: 'HELLO' },
    ];
    render(
      <PresetButtons
        {...defaultProps}
        customPresets={customPresets}
        showPresetInput={true}
        newPresetName="MINE"
        newPresetText="HELLO"
        onSavePreset={onSavePreset}
      />,
    );
    expect(screen.getByText('Save')).toBeDisabled();
  });

  it('calls onApplyPreset when custom preset is clicked', () => {
    const onApplyPreset = jest.fn();
    const customPresets = [
      { id: 'custom-1', name: 'Custom1', text: 'CUSTOM TEXT' },
    ];
    render(
      <PresetButtons
        {...defaultProps}
        customPresets={customPresets}
        onApplyPreset={onApplyPreset}
      />,
    );
    fireEvent.click(screen.getByText('Custom1'));
    expect(onApplyPreset).toHaveBeenCalledWith('CUSTOM TEXT');
  });

  it('clears the new preset name and message fields', () => {
    const onNewPresetNameChange = jest.fn();
    const onNewPresetTextChange = jest.fn();
    render(
      <PresetButtons
        {...defaultProps}
        showPresetInput={true}
        newPresetName="Test"
        newPresetText="HELLO"
        onNewPresetNameChange={onNewPresetNameChange}
        onNewPresetTextChange={onNewPresetTextChange}
      />,
    );
    fireEvent.click(screen.getByLabelText('Clear new preset name'));
    expect(onNewPresetNameChange).toHaveBeenCalledWith('');
    fireEvent.click(screen.getByLabelText('Clear new preset message'));
    expect(onNewPresetTextChange).toHaveBeenCalledWith('');
  });

  it('clears the rename input', () => {
    const customPresets = [
      { id: 'custom-1', name: 'Custom1', text: 'CUSTOM TEXT' },
    ];
    render(
      <PresetButtons {...defaultProps} customPresets={customPresets} />,
    );
    fireEvent.click(screen.getByLabelText('Rename Custom1'));
    const input = screen.getByLabelText('New name for Custom1') as HTMLInputElement;
    expect(input.value).toBe('Custom1');
    fireEvent.click(screen.getByLabelText('Clear preset name'));
    expect(input.value).toBe('');
  });

  it('calls onCancel when Cancel is clicked', () => {
    const onShowPresetInput = jest.fn();
    const onNewPresetNameChange = jest.fn();
    const onNewPresetTextChange = jest.fn();
    render(
      <PresetButtons
        {...defaultProps}
        showPresetInput={true}
        onShowPresetInput={onShowPresetInput}
        onNewPresetNameChange={onNewPresetNameChange}
        onNewPresetTextChange={onNewPresetTextChange}
      />,
    );
    fireEvent.click(screen.getByText('Cancel'));
    expect(onShowPresetInput).toHaveBeenCalledWith(false);
    expect(onNewPresetNameChange).toHaveBeenCalledWith('');
    expect(onNewPresetTextChange).toHaveBeenCalledWith('');
  });

  it('shows an error when the custom preset limit is reached', () => {
    const customPresets = Array.from({ length: PRESET_MAX_COUNT }, (_, i) => ({
      id: `custom-${i}`,
      name: `Preset ${i}`,
      text: 'HELLO',
    }));
    const onSavePreset = jest.fn();
    render(
      <PresetButtons
        {...defaultProps}
        customPresets={customPresets}
        showPresetInput={true}
        newPresetName='Extra'
        newPresetText='WORLD'
        onSavePreset={onSavePreset}
      />,
    );
    fireEvent.click(screen.getByText('Save'));
    expect(onSavePreset).not.toHaveBeenCalled();
    expect(
      screen.getByText(
        `You can save up to ${PRESET_MAX_COUNT} custom presets. Delete one first.`,
      ),
    ).toBeInTheDocument();
  });
});
