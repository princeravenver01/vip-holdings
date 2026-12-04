import { describe, expect, it, vi } from 'vitest';
import { getOrbitMode, resizeOrbitCanvas } from './orbitRenderer';

describe('orbit renderer state', () => {
  it('chooses static, paused, and active modes from lifecycle inputs', () => {
    expect(getOrbitMode({ reducedMotion: true, documentHidden: false, inViewport: true })).toBe('static');
    expect(getOrbitMode({ reducedMotion: false, documentHidden: true, inViewport: true })).toBe('paused');
    expect(getOrbitMode({ reducedMotion: false, documentHidden: false, inViewport: false })).toBe('paused');
    expect(getOrbitMode({ reducedMotion: false, documentHidden: false, inViewport: true })).toBe('active');
  });

  it('caps canvas density while retaining CSS dimensions', () => {
    const setTransform = vi.fn();
    const canvas = { width: 0, height: 0, style: {}, getContext: () => ({ setTransform }) };

    expect(resizeOrbitCanvas(canvas, 480.8, 320.2, 3.5)).toEqual({ width: 480, height: 320, dpr: 2 });
    expect(canvas.width).toBe(960);
    expect(canvas.height).toBe(640);
    expect(canvas.style.width).toBe('480px');
    expect(canvas.style.height).toBe('320px');
    expect(setTransform).toHaveBeenCalledWith(2, 0, 0, 2, 0, 0);
  });
});
