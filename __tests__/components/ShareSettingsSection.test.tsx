import '@testing-library/jest-dom';
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import ShareSettingsSection from '@/components/ShareSettingsSection';

describe('ShareSettingsSection', () => {
  it('renders the heading, description, and buttons', () => {
    render(
      <ShareSettingsSection onExport={jest.fn()} onImport={jest.fn()} />,
    );
    expect(screen.getByText('Share Presets & Settings')).toBeInTheDocument();
    expect(
      screen.getByText(/Export your custom presets, station profile, and settings/),
    ).toBeInTheDocument();
    expect(screen.getByText('Export JSON')).toBeInTheDocument();
    expect(screen.getByText('Import JSON')).toBeInTheDocument();
  });

  it('calls onExport when Export JSON is clicked', () => {
    const onExport = jest.fn();
    render(<ShareSettingsSection onExport={onExport} onImport={jest.fn()} />);
    fireEvent.click(screen.getByText('Export JSON'));
    expect(onExport).toHaveBeenCalledTimes(1);
  });

  it('opens the hidden file input when Import JSON is clicked', () => {
    render(<ShareSettingsSection onExport={jest.fn()} onImport={jest.fn()} />);
    const input = screen.getByLabelText(
      'Import settings JSON file',
    ) as HTMLInputElement;
    const clickSpy = jest.spyOn(input, 'click');
    fireEvent.click(screen.getByText('Import JSON'));
    expect(clickSpy).toHaveBeenCalledTimes(1);
  });

  it('passes the chosen JSON file to onImport and clears the input', () => {
    const onImport = jest.fn();
    render(
      <ShareSettingsSection onExport={jest.fn()} onImport={onImport} />,
    );
    const input = screen.getByLabelText(
      'Import settings JSON file',
    ) as HTMLInputElement;
    const file = new File(['{"version":1}'], 'morse_settings.json', {
      type: 'application/json',
    });

    fireEvent.change(input, { target: { files: [file] } });
    expect(onImport).toHaveBeenCalledWith(file);
    expect(input.value).toBe('');
  });

  it('does not call onImport when no file is chosen', () => {
    const onImport = jest.fn();
    render(
      <ShareSettingsSection onExport={jest.fn()} onImport={onImport} />,
    );
    const input = screen.getByLabelText(
      'Import settings JSON file',
    ) as HTMLInputElement;
    fireEvent.change(input, { target: { files: [] } });
    expect(onImport).not.toHaveBeenCalled();
  });

  it('supports bottom-sheet styling', () => {
    const { container } = render(
      <ShareSettingsSection
        onExport={jest.fn()}
        onImport={jest.fn()}
        isBottomSheet={true}
      />,
    );
    expect(container.querySelector('.grid.grid-cols-2')).toBeInTheDocument();
  });
});
