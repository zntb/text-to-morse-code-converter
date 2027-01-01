import '@testing-library/jest-dom';
import React from 'react';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@/components/theme-provider';

describe('ThemeProvider', () => {
  it('renders children', () => {
    render(
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
        <div>Test Child</div>
      </ThemeProvider>,
    );
    expect(screen.getByText('Test Child')).toBeInTheDocument();
  });

  it('renders with dark theme', () => {
    render(
      <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false}>
        <span>Content</span>
      </ThemeProvider>,
    );
    expect(screen.getByText('Content')).toBeInTheDocument();
  });

  it('renders the client theme script as an inert data block', () => {
    const { container } = render(
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
        <div>Test Child</div>
      </ThemeProvider>,
    );
    const script = container.querySelector('script');
    expect(script).toBeInTheDocument();
    expect(script).toHaveAttribute('type', 'text/plain');
  });

  it('lets an explicit scriptProps type override the client type', () => {
    const { container } = render(
      <ThemeProvider
        attribute="class"
        defaultTheme="system"
        enableSystem
        scriptProps={{ type: 'application/json' }}
      >
        <div>Test Child</div>
      </ThemeProvider>,
    );
    expect(container.querySelector('script')).toHaveAttribute(
      'type',
      'application/json',
    );
  });
});
