import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '../../i18n/I18nContext';

const NAV_ITEMS = [
  ['#homepage-content', 'overview'],
  ['#ventures', 'ventures'],
  ['#about', 'about'],
];

export default function LandingHeader({ copy, registerHref }) {
  const { lang, setLang } = useI18n();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const openButtonRef = useRef(null);
  const firstMobileLinkRef = useRef(null);
  const menuRef = useRef(null);

  useEffect(() => {
    if (menuOpen) firstMobileLinkRef.current?.focus();
  }, [menuOpen]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const closeMenu = ({ restoreFocus = false } = {}) => {
    setMenuOpen(false);
    if (restoreFocus) requestAnimationFrame(() => openButtonRef.current?.focus());
  };

  useEffect(() => {
    if (!menuOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeMenu({ restoreFocus: true });
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = [...menuRef.current.querySelectorAll('a[href], button:not([disabled])')];
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const renderNavLinks = (mobile = false) => NAV_ITEMS.map(([href, key], index) => (
    <a
      key={key}
      ref={mobile && index === 0 ? firstMobileLinkRef : undefined}
      href={href}
      onClick={() => mobile && closeMenu()}
    >
      {copy.nav[key]}
    </a>
  ));

  return (
    <header className={`vx-landing-header${scrolled ? ' is-scrolled' : ''}`}>
      <a className="vx-landing-brand" href="#homepage-content" aria-label={copy.nav.home}>
        <img src="/logo_W.png" alt="VIP Holdings" />
      </a>
      <nav className="vx-landing-desktop-nav" aria-label={copy.nav.primaryNavigation}>{renderNavLinks()}</nav>
      <div className="vx-landing-header-actions">
        <a className="vx-landing-signin" href="/login">{copy.nav.signIn}</a>
        <a className="vx-landing-register vx-gold-button" href={registerHref}>{copy.nav.register}</a>
      </div>
      <button ref={openButtonRef} type="button" className="vx-landing-menu-button" aria-label={copy.nav.openMenu} aria-expanded={menuOpen} aria-controls="vip-mobile-nav" onClick={() => setMenuOpen(true)}>
        <span /><span />
      </button>
      {menuOpen && createPortal(
        <div ref={menuRef} className="vx-landing-mobile-shell" role="dialog" aria-modal="true" aria-label={copy.nav.menuLabel}>
          <div className="vx-landing-mobile-top"><span>{copy.nav.menuLabel}</span><button type="button" aria-label={copy.nav.closeMenu} onClick={() => closeMenu({ restoreFocus: true })}>×</button></div>
          <nav id="vip-mobile-nav" className="vx-landing-mobile-nav" aria-label={copy.nav.mobileNavigation}>
            {renderNavLinks(true)}
            <a href="/login" onClick={() => closeMenu()}>{copy.nav.signIn}</a>
            <a className="vx-gold-button" href={registerHref} onClick={() => closeMenu()}>{copy.nav.register}</a>
          </nav>
        </div>,
        document.querySelector('.vx-landing') || document.body
      )}
    </header>
  );
}
