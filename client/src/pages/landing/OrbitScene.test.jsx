import React from 'react';
import { act, render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import OrbitScene from './OrbitScene';

function createContext() {
  const gradient = { addColorStop: vi.fn() };
  return {
    clearRect: vi.fn(), beginPath: vi.fn(), closePath: vi.fn(), arc: vi.fn(), ellipse: vi.fn(),
    moveTo: vi.fn(), lineTo: vi.fn(), stroke: vi.fn(), fill: vi.fn(), save: vi.fn(), restore: vi.fn(),
    translate: vi.fn(), rotate: vi.fn(), setTransform: vi.fn(), createRadialGradient: () => gradient,
    createLinearGradient: () => gradient, fillText: vi.fn(),
  };
}

describe('OrbitScene', () => {
  let intersectionCallback;
  beforeEach(() => {
    vi.stubGlobal('IntersectionObserver', class {
      constructor(callback) { intersectionCallback = callback; }
      observe() {}
      disconnect() {}
    });
    vi.stubGlobal('ResizeObserver', class {
      observe() {}
      disconnect() {}
    });
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', { configurable: true, value: vi.fn(() => createContext()) });
    Object.defineProperty(HTMLElement.prototype, 'getBoundingClientRect', {
      configurable: true,
      value: vi.fn(() => ({ width: 560, height: 560, top: 0, left: 0, right: 560, bottom: 560 })),
    });
    vi.stubGlobal('requestAnimationFrame', vi.fn(() => 77));
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
  });

  it('runs one decorative animation loop and cancels it on unmount', () => {
    window.matchMedia = vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    const { container, unmount } = render(<OrbitScene />);

    const canvas = container.querySelector('canvas');
    expect(canvas).toHaveAttribute('aria-hidden', 'true');
    expect(canvas).toHaveAttribute('tabindex', '-1');
    expect(requestAnimationFrame).toHaveBeenCalledTimes(1);

    unmount();
    expect(cancelAnimationFrame).toHaveBeenCalledWith(77);
  });

  it('draws a static composition without scheduling frames for reduced motion', () => {
    window.matchMedia = vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    const { container } = render(<OrbitScene />);

    expect(container.querySelector('canvas')).toHaveAttribute('aria-hidden', 'true');
    expect(requestAnimationFrame).not.toHaveBeenCalled();
    expect(HTMLCanvasElement.prototype.getContext).toHaveBeenCalled();
  });

  it('pauses both Canvas and CSS motion at the viewport boundary and resumes once', () => {
    window.matchMedia = vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    const { container } = render(<OrbitScene />);
    const root = container.querySelector('.vx-orbit-static');

    expect(root).toHaveAttribute('data-orbit-mode', 'active');
    act(() => intersectionCallback([{ isIntersecting: false }]));
    expect(root).toHaveAttribute('data-orbit-mode', 'paused');
    expect(cancelAnimationFrame).toHaveBeenCalledWith(77);
    expect(requestAnimationFrame).toHaveBeenCalledTimes(1);

    act(() => intersectionCallback([{ isIntersecting: true }]));
    expect(root).toHaveAttribute('data-orbit-mode', 'active');
    expect(requestAnimationFrame).toHaveBeenCalledTimes(2);
  });

  it('keeps the static ornament when observer APIs are unavailable', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    vi.stubGlobal('ResizeObserver', undefined);
    window.matchMedia = vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));

    const { container } = render(<OrbitScene />);
    expect(container.querySelector('.vx-orbit-static')).toHaveAttribute('data-orbit-mode', 'static');
    expect(requestAnimationFrame).not.toHaveBeenCalled();
  });
});
