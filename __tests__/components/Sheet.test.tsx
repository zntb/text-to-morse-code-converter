import '@testing-library/jest-dom';
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';

function SheetHarness({ initialOpen = false }: { initialOpen?: boolean }) {
  const [open, setOpen] = React.useState(initialOpen);
  return (
    <>
      <button type='button' onClick={() => setOpen(true)}>
        Open settings
      </button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Playback Settings</SheetTitle>
            <SheetDescription>Adjust speed and tone</SheetDescription>
          </SheetHeader>
          <button type='button'>Inside action</button>
        </SheetContent>
      </Sheet>
    </>
  );
}

describe('Sheet accessibility', () => {
  it('hides closed sheet content from assistive technology and tab order', () => {
    render(<SheetHarness />);
    const dialog = screen.getByRole('dialog', { hidden: true });
    expect(dialog).toHaveAttribute('aria-hidden', 'true');
    expect(dialog).toHaveAttribute('inert');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
  });

  it('labels the dialog and moves focus inside when opened', () => {
    render(<SheetHarness />);
    fireEvent.click(screen.getByRole('button', { name: 'Open settings' }));

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAttribute('aria-hidden', 'false');
    expect(dialog).not.toHaveAttribute('inert');
    expect(dialog).toHaveAccessibleName('Playback Settings');
    expect(dialog).toHaveAccessibleDescription('Adjust speed and tone');
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
  });

  it('closes on Escape and returns focus to the trigger', () => {
    render(<SheetHarness />);
    const trigger = screen.getByRole('button', { name: 'Open settings' });
    trigger.focus();
    fireEvent.click(trigger);
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(trigger).toHaveFocus();
    const dialog = screen.getByRole('dialog', { hidden: true });
    expect(dialog).toHaveAttribute('aria-hidden', 'true');
    expect(dialog).toHaveAttribute('inert');
  });

  it('traps Tab inside the dialog', () => {
    render(<SheetHarness />);
    fireEvent.click(screen.getByRole('button', { name: 'Open settings' }));

    const closeButton = screen.getByRole('button', { name: 'Close' });
    const insideAction = screen.getByRole('button', { name: 'Inside action' });
    expect(closeButton).toHaveFocus();

    // The close button is the last focusable control, so Tab wraps to the first.
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(insideAction).toHaveFocus();

    // Shift+Tab on the first focusable control wraps to the last.
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(closeButton).toHaveFocus();
  });
});
