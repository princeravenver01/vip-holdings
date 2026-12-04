import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { I18nProvider } from '../../i18n/I18nContext';
import LandingPage from './LandingPage';

function renderLanding(search = '') {
  window.history.replaceState({}, '', `/${search}`);
  return render(
    <I18nProvider>
      <LandingPage />
    </I18nProvider>
  );
}

describe('VIP Holdings landing page', () => {
  it('renders the complete English narrative and routes every action', () => {
    const { container } = renderLanding('?ref=ABC123');

    expect(
      screen.getByRole('heading', { level: 1, name: /A new era of\s*multi-ventures\./i })
    ).toBeInTheDocument();
    expect(within(container.querySelector('#ventures')).getAllByRole('heading', { level: 2 })).toHaveLength(2);
    expect(screen.getAllByRole('heading', { level: 2, name: 'AI Gaming' })[0]).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 2, name: 'AI Forex Trading' })[0]).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Innovation across ventures' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Risk disclosure' })).toBeInTheDocument();
    expect(screen.getByText(/does not constitute investment, legal, or financial advice/i)).toBeInTheDocument();

    for (const id of ['homepage-content', 'ventures', 'about', 'risk-disclosure']) {
      expect(container.querySelector(`#${id}`)).toBeInTheDocument();
    }

    for (const link of screen.getAllByRole('link', { name: /register/i })) {
      expect(link).toHaveAttribute('href', '/register?ref=ABC123');
    }
    expect(screen.getAllByRole('link', { name: /sign in/i })[0]).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: 'Explore our ventures' })).toHaveAttribute('href', '#ventures');
    expect(screen.getByRole('link', { name: 'Our vision' })).toHaveAttribute('href', '#about');

    const footer = screen.getByRole('contentinfo');
    expect(within(footer).getByRole('link', { name: 'Overview' })).toHaveAttribute('href', '#homepage-content');
    expect(within(footer).getByRole('link', { name: 'Ventures' })).toHaveAttribute('href', '#ventures');
    expect(within(footer).getByRole('link', { name: 'About' })).toHaveAttribute('href', '#about');
    expect(within(footer).getByRole('link', { name: 'Risk disclosure' })).toHaveAttribute('href', '#risk-disclosure');
  });

  it('switches the complete visitor narrative to approved Korean copy', async () => {
    const user = userEvent.setup();
    renderLanding();

    await user.click(screen.getByRole('button', { name: '한국어' }));

    expect(document.documentElement).toHaveAttribute('lang', 'ko');
    expect(screen.getByRole('link', { name: '본문으로 건너뛰기' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: '주요 탐색' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '한국어' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('heading', { level: 1, name: /새로운 시대의\s*멀티 벤처\./i })).toBeInTheDocument();
    expect(screen.getAllByText('AI 게이밍')[0]).toBeInTheDocument();
    expect(screen.getAllByText('AI 외환 트레이딩')[0]).toBeInTheDocument();
    expect(screen.getByText(/투자, 법률 또는 재무 자문을 구성하지 않습니다/)).toBeInTheDocument();
  });

  it('exposes an operable mobile navigation menu', async () => {
    const mobileCss = document.createElement('style');
    mobileCss.textContent = '.vx-landing-menu-button{display:grid!important}.vx-landing-mobile-shell{display:flex!important}';
    document.head.appendChild(mobileCss);
    const user = userEvent.setup();
    renderLanding();

    const openButton = screen.getByRole('button', { name: 'Open navigation' });
    expect(openButton).toHaveAttribute('aria-expanded', 'false');

    await user.click(openButton);
    expect(openButton).toHaveAttribute('aria-expanded', 'true');

    const dialog = screen.getByRole('dialog', { name: 'VIP Holdings menu' });
    const mobileNavigation = within(dialog).getByRole('navigation', { name: 'Mobile navigation' });
    expect(within(mobileNavigation).getByRole('link', { name: 'Overview' })).toBeInTheDocument();
    expect(within(mobileNavigation).getByRole('link', { name: 'Overview' })).toHaveFocus();

    await user.tab({ shift: true });
    expect(within(dialog).getByRole('button', { name: 'Close navigation' })).toHaveFocus();
    await user.tab({ shift: true });
    expect(within(dialog).getByRole('button', { name: '한국어' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(openButton).toHaveAttribute('aria-expanded', 'false');
    await waitFor(() => expect(openButton).toHaveFocus());
    mobileCss.remove();
  });
});
