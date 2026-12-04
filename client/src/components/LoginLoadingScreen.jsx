import React from 'react';
import { ShieldCheck } from 'lucide-react';

export default function LoginLoadingScreen({ role = 'user' }) {
  const isAdmin = role === 'admin' || role === 'super_admin';
  const subtitle = isAdmin
    ? 'Initializing operations console & treasury ledger...'
    : 'Securing your portfolio & live yield workspace...';

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        display: 'grid',
        placeItems: 'center',
        background:
          'radial-gradient(circle at 80% 15%, rgba(175, 254, 4, 0.14) 0%, transparent 45%), #0a0a0a',
        padding: 20,
      }}
      role="status"
      aria-live="polite"
    >
      <div
        style={{
          width: '100%',
          maxWidth: 400,
          background: '#141414',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          borderRadius: 22,
          padding: '34px 28px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: 14,
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.65)',
        }}
      >
        <div
          style={{
            position: 'relative',
            width: 84,
            height: 84,
            borderRadius: '999px',
            border: '2px solid rgba(255, 255, 255, 0.08)',
            borderTopColor: '#affe04',
            display: 'grid',
            placeItems: 'center',
            animation: 'spin 1.1s linear infinite',
          }}
        >
          <img
            src="/logo_W.png"
            alt="VIP Holdings"
            style={{
              height: 20,
              width: 'auto',
              objectFit: 'contain',
              animation: 'spinReverse 1.1s linear infinite',
            }}
          />
        </div>

        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 11,
            letterSpacing: '0.09em',
            textTransform: 'uppercase',
            color: '#affe04',
            fontWeight: 600,
          }}
        >
          <ShieldCheck size={14} /> SESSION AUTHENTICATED
        </span>

        <h2 style={{ margin: 0, fontSize: 21, fontWeight: 500, color: '#f5f5f5' }}>
          Welcome to VIP Holdings
        </h2>
        <p style={{ margin: 0, fontSize: 13, color: '#737373' }}>{subtitle}</p>

        <div
          style={{
            width: '100%',
            height: 6,
            borderRadius: 999,
            background: 'rgba(255, 255, 255, 0.07)',
            overflow: 'hidden',
            marginTop: 6,
          }}
        >
          <div
            style={{
              width: '78%',
              height: '100%',
              borderRadius: 999,
              background: 'linear-gradient(90deg, #10b981, #affe04)',
              boxShadow: '0 0 12px rgba(175, 254, 4, 0.4)',
            }}
          />
        </div>
      </div>
      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes spinReverse { to { transform: rotate(-360deg); } }
      `}</style>
    </div>
  );
}
