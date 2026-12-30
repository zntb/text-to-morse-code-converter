import '@testing-library/jest-dom';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import StationProfileForm from '@/components/StationProfileForm';
import { DEFAULT_STATION_PROFILE } from '@/lib/station-profile';

describe('StationProfileForm', () => {
  const onChange = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows Not set in the summary when no callsign is saved', () => {
    render(
      <StationProfileForm profile={DEFAULT_STATION_PROFILE} onChange={onChange} />,
    );
    expect(screen.getByText('Not set')).toBeInTheDocument();
  });

  it('shows the callsign in the summary', () => {
    render(
      <StationProfileForm
        profile={{ ...DEFAULT_STATION_PROFILE, callsign: 'K1ABC' }}
        onChange={onChange}
      />,
    );
    expect(screen.getByText('K1ABC')).toBeInTheDocument();
  });

  it('renders all six station fields', () => {
    render(
      <StationProfileForm profile={DEFAULT_STATION_PROFILE} onChange={onChange} />,
    );
    expect(screen.getByLabelText('Callsign')).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toBeInTheDocument();
    expect(screen.getByLabelText('QTH (location)')).toBeInTheDocument();
    expect(screen.getByLabelText('Rig')).toBeInTheDocument();
    expect(screen.getByLabelText('Antenna')).toBeInTheDocument();
    expect(screen.getByLabelText('Power')).toBeInTheDocument();
  });

  it('calls onChange with the field key and value', () => {
    render(
      <StationProfileForm profile={DEFAULT_STATION_PROFILE} onChange={onChange} />,
    );
    fireEvent.change(screen.getByLabelText('QTH (location)'), {
      target: { value: 'Boston FN42' },
    });
    expect(onChange).toHaveBeenCalledWith('qth', 'Boston FN42');
  });

  it('upper-cases the callsign', () => {
    render(
      <StationProfileForm profile={DEFAULT_STATION_PROFILE} onChange={onChange} />,
    );
    fireEvent.change(screen.getByLabelText('Callsign'), {
      target: { value: 'k1abc' },
    });
    expect(onChange).toHaveBeenCalledWith('callsign', 'K1ABC');
  });

  it('clears a filled field with its clear button', () => {
    render(
      <StationProfileForm
        profile={{ ...DEFAULT_STATION_PROFILE, callsign: 'K1ABC', name: 'Sam' }}
        onChange={onChange}
      />,
    );
    expect(screen.queryByLabelText('Clear QTH (location)')).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Clear Callsign'));
    expect(onChange).toHaveBeenCalledWith('callsign', '');
    fireEvent.click(screen.getByLabelText('Clear Name'));
    expect(onChange).toHaveBeenCalledWith('name', '');
  });
});
