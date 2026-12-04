import React, { useEffect, useRef, useState } from 'react';

export default function GoogleAuthButton({ text = 'signup_with', onCredential, onError }) {
  return (
    <button
      type="button"
      disabled
      title="Google Sign-In is temporarily disabled"
      style={{
        width: '100%',
        height: 44,
        borderRadius: 12,
        border: '1px solid rgba(255, 255, 255, 0.08)',
        background: '#1c1c1c',
        color: '#737373',
        fontSize: 13.5,
        fontWeight: 500,
        cursor: 'not-allowed',
        opacity: 0.6,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
      }}
    >
      <span>{text === 'signin_with' ? 'Sign in with Google (Disabled)' : 'Sign up with Google (Disabled)'}</span>
    </button>
  );
}

function GoogleAuthButtonLegacy({ text = 'signup_with', onCredential, onError }) {
  const btnRef = useRef(null);
  const [clientId, setClientId] = useState('');
  const [gsiReady, setGsiReady] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/google-config')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d?.clientId) setClientId(d.clientId);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!clientId) return undefined;
    let attempts = 0;
    const renderBtn = () => {
      if (window.google?.accounts?.id && btnRef.current) {
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: (response) => {
            if (response?.credential && onCredential) {
              onCredential(response.credential);
            } else if (onError) {
              onError('Google sign-in did not return a credential.');
            }
          },
        });
        btnRef.current.innerHTML = '';
        window.google.accounts.id.renderButton(btnRef.current, {
          theme: 'filled_black',
          size: 'large',
          text,
          shape: 'rectangular',
          width: 400,
        });
        setGsiReady(true);
        return true;
      }
      return false;
    };

    if (renderBtn()) return undefined;
    const timer = setInterval(() => {
      attempts += 1;
      if (renderBtn() || attempts > 25) clearInterval(timer);
    }, 200);
    return () => clearInterval(timer);
  }, [clientId, text, onCredential, onError]);

  const label = text === 'signin_with' ? 'Sign in with Google' : 'Sign up with Google';

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: 44,
        borderRadius: 12,
        overflow: 'hidden',
      }}
    >
      {/* Sleek VIP Holdings Obsidian & Gold Button */}
      <button
        type="button"
        className="vx-btn-ghost"
        style={{
          width: '100%',
          height: '100%',
          justifyContent: 'center',
          gap: 10,
          borderRadius: 12,
          background:
            'linear-gradient(180deg, rgba(19, 29, 48, 0.92) 0%, rgba(11, 18, 32, 0.96) 100%)',
          border: '1px solid rgba(226, 193, 133, 0.28)',
          color: '#f8fafc',
          fontSize: '0.86rem',
          fontWeight: 600,
          letterSpacing: '0.01em',
          boxShadow: '0 4px 18px rgba(0, 0, 0, 0.28)',
        }}
        onClick={() => {
          if (!clientId && onError) {
            onError(
              'Google Sign-Up requires GOOGLE_CLIENT_ID to be configured in your server environment.'
            );
          }
        }}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#EA4335"
            d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
          />
          <path
            fill="#34A853"
            d="M3.6 7.5l3.2 2.3C7.7 7.6 9.7 6 12 6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5 8.3 2.5 5.2 4.6 3.6 7.5z"
          />
          <path
            fill="#FBBC05"
            d="M12 21.5c2.6 0 4.8-.9 6.4-2.4l-3-2.5c-.8.6-1.9 1-3.4 1-2.6 0-4.8-1.7-5.6-4.1l-3.2 2.5c1.6 3.1 4.8 5.5 8.8 5.5z"
          />
          <path
            fill="#4285F4"
            d="M21.1 12.2c0-.6-.1-1.1-.2-1.6H12v3.9h5.5c-.3 1.3-1.1 2.4-2.1 3.1l3 2.5c1.8-1.6 2.7-4 2.7-7.9z"
          />
        </svg>
        <span>{label}</span>
      </button>

      {/* Transparent Google GSI Click Target Overlay */}
      {clientId && (
        <div
          ref={btnRef}
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            opacity: gsiReady ? 0.001 : 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: gsiReady ? 'auto' : 'none',
            cursor: 'pointer',
            transform: 'scale(1.15)',
          }}
        />
      )}
    </div>
  );
}
