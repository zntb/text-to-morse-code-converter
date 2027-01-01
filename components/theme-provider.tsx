'use client';

import * as React from 'react';
import { ThemeProvider as NextThemesProvider } from 'next-themes';

export function ThemeProvider({
  children,
  scriptProps,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  // React 19 warns when a component renders a script tag on the client.
  // Keep the server script executable, but make the client copy inert.
  const resolvedScriptProps = {
    type: typeof window === 'undefined' ? 'text/javascript' : 'text/plain',
    ...scriptProps,
  };

  return (
    <NextThemesProvider {...props} scriptProps={resolvedScriptProps}>
      {children}
    </NextThemesProvider>
  );
}
