import '@testing-library/jest-dom';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import BandPlanCard from '@/components/BandPlanCard';

describe('BandPlanCard', () => {
  it('starts collapsed', () => {
    render(<BandPlanCard />);
    expect(screen.getByText('Band Plan & CW Timing')).toBeInTheDocument();
    expect(
      screen.queryByText('Common CW calling frequencies'),
    ).not.toBeInTheDocument();
  });

  it('expands to show calling frequencies, timing, note, and links', () => {
    render(<BandPlanCard speed={20} />);
    fireEvent.click(screen.getByText('Band Plan & CW Timing'));

    expect(
      screen.getByText('Common CW calling frequencies'),
    ).toBeInTheDocument();
    expect(screen.getByText('3.560 MHz')).toBeInTheDocument();
    expect(screen.getByText('7.030 MHz')).toBeInTheDocument();
    expect(screen.getByText('14.060 MHz')).toBeInTheDocument();
    expect(screen.getByText('28.060 MHz')).toBeInTheDocument();
    expect(screen.getByText(/differ by region/i)).toBeInTheDocument();

    expect(screen.getByText('Transmit timing at 20 WPM')).toBeInTheDocument();
    expect(screen.getAllByText('60 ms')).toHaveLength(2);
    expect(screen.getAllByText('180 ms')).toHaveLength(2);
    expect(screen.getByText('420 ms')).toBeInTheDocument();
    expect(screen.getByText('20 WPM')).toBeInTheDocument();

    const iaruLink = screen.getByRole('link', {
      name: /IARU band plan reference/i,
    });
    expect(iaruLink).toHaveAttribute(
      'href',
      'https://www.iaru.org/reference/band-plans/',
    );
    expect(iaruLink).toHaveAttribute('target', '_blank');
  });

  it('shows the character speed note when Farnsworth is active', () => {
    render(
      <BandPlanCard
        startExpanded={true}
        speed={10}
        useFarnsworthTiming={true}
      />,
    );
    expect(screen.getByText('10 WPM')).toBeInTheDocument();
    expect(screen.getByText('18 WPM')).toBeInTheDocument();
    expect(screen.getByText(/Farnsworth is on/)).toBeInTheDocument();
    expect(screen.getByText('Character speed')).toBeInTheDocument();
  });

  it('hides the Farnsworth note at or above the reference speed', () => {
    render(
      <BandPlanCard
        startExpanded={true}
        speed={25}
        useFarnsworthTiming={true}
      />,
    );
    expect(screen.getByText('Transmit timing at 25 WPM')).toBeInTheDocument();
    expect(screen.queryByText(/Farnsworth is on/)).not.toBeInTheDocument();
    expect(screen.queryByText('Character speed')).not.toBeInTheDocument();
  });

  it('collapses again when the header is clicked', () => {
    render(<BandPlanCard startExpanded={true} />);
    fireEvent.click(screen.getByText('Band Plan & CW Timing'));
    expect(
      screen.queryByText('Common CW calling frequencies'),
    ).not.toBeInTheDocument();
  });
});
