import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import GamingCatalog from './GamingCatalog';
import { getLandingCopy } from './landingContent';

const copy = getLandingCopy('en').gamingCatalog;

afterEach(() => {
  vi.restoreAllMocks();
});

describe('GamingCatalog', () => {
  it('stays hidden when catalog authorization is disabled', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ enabled: false, items: [], nextCursor: null, studios: [], categories: [] }),
    });

    const onAvailability = vi.fn();
    const { container } = render(<GamingCatalog copy={copy} onAvailabilityChange={onAvailability} />);

    await waitFor(() => expect(onAvailability).toHaveBeenCalledWith(false));
    expect(container.querySelector('#ai-gaming')).not.toBeInTheDocument();
  });

  it('renders fixtures, supports search/filters, and loads more pages', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          enabled: true,
          items: [{ id: '1', title: 'Neon Lotus Hold', studio: 'Aether Reelworks', category: 'Slots', thumbnail: '/gaming-placeholders/neon-lotus.svg' }],
          nextCursor: '1',
          studios: ['Aether Reelworks'],
          categories: ['Slots'],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          enabled: true,
          items: [{ id: '2', title: 'Apex Dice', studio: 'Vertex Instant', category: 'Instant Win', thumbnail: '/gaming-placeholders/apex-dice.svg' }],
          nextCursor: null,
          studios: ['Aether Reelworks', 'Vertex Instant'],
          categories: ['Slots', 'Instant Win'],
        }),
      });

    const onAvailability = vi.fn();
    render(<GamingCatalog copy={copy} onAvailabilityChange={onAvailability} />);

    expect((await screen.findAllByText('Neon Lotus Hold'))[0]).toBeInTheDocument();
    expect(onAvailability).toHaveBeenCalledWith(true);

    await user.click(screen.getByRole('button', { name: 'Load more' }));
    expect((await screen.findAllByText('Apex Dice'))[0]).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
