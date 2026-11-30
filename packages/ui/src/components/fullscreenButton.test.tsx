import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FullscreenButton } from './FullscreenButton';

let fsElement: Element | null;
const request = vi.fn(async () => { fsElement = document.documentElement; document.dispatchEvent(new Event('fullscreenchange')); });
const exit = vi.fn(async () => { fsElement = null; document.dispatchEvent(new Event('fullscreenchange')); });

function mock(enabled: boolean) {
  fsElement = null;
  Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: enabled });
  Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => fsElement });
  Object.defineProperty(document, 'exitFullscreen', { configurable: true, value: exit });
  Object.defineProperty(document.documentElement, 'requestFullscreen', { configurable: true, value: request });
}

describe('FullscreenButton', () => {
  beforeEach(() => { request.mockClear(); exit.mockClear(); });
  afterEach(() => { for (const k of ['fullscreenEnabled', 'fullscreenElement', 'exitFullscreen']) Reflect.deleteProperty(document, k);
    Reflect.deleteProperty(document.documentElement, 'requestFullscreen'); });

  it('toggles label and calls request then exit', async () => {
    mock(true);
    render(<FullscreenButton />);
    await userEvent.click(screen.getByRole('button', { name: 'Full screen' }));
    expect(request).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'Leave full screen' })).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Leave full screen' }));
    expect(exit).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'Full screen' })).toBeTruthy();
  });
  it('follows external fullscreen changes such as pressing Escape', () => {
    mock(true);
    render(<FullscreenButton />);
    act(() => { fsElement = document.documentElement; document.dispatchEvent(new Event('fullscreenchange')); });
    expect(screen.getByRole('button', { name: 'Leave full screen' })).toBeTruthy();
  });
  it('warns and keeps the label when the request is rejected', async () => {
    mock(true);
    request.mockRejectedValueOnce(new Error('denied'));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    render(<FullscreenButton />);
    await userEvent.click(screen.getByRole('button', { name: 'Full screen' }));
    expect(warn).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Full screen' })).toBeTruthy();
    warn.mockRestore();
  });
  it('renders nothing when unsupported', () => {
    mock(false);
    render(<FullscreenButton />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});
