import React from 'react';
import { ShieldCheck } from 'lucide-react';

export default function LoginLoadingScreen({ isAdmin = false }) {
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background:
          'radial-gradient(circle at 50% 35%, rgba(226, 193, 133, 0.14) 0%, #070b12 62%)',
        display: 'grid',
        placeItems: 'center',
        padding: 24,
      }}
    >
      <style>{`
        @keyframes vxSpin {
          to { transform: rotate(360deg); }
        }
        @keyframes vxFill3s {
          from { width: 0%; }
          to { width: 100%; }
        }
      `}</style>

      <div
        style={{
          width: '100%',
          maxWidth: 380,
          padding: '32px 28px',
          borderRadius: 22,
          background: 'rgba(12, 19, 32, 0.92)',
          border: '1px solid rgba(226, 193, 133, 0.3)',
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.65)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: 16,
        }}
      >
        <div style={{ position: 'relative', width: 76, height: 76, display: 'grid', placeItems: 'center' }}>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: '9999px',
              border: '2px solid rgba(226, 193, 133, 0.16)',
              borderTopColor: '#e2c185',
              animation: 'vxSpin 1s linear infinite',
            }}
          />
          <img
            src="/vaultx.png"
            alt="VIP Holdings"
            style={{ width: 42, height: 42, objectFit: 'contain', borderRadius: 10 }}
          />
        </div>

        <div>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: '0.72rem',
              fontWeight: 700,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              color: '#e2c185',
              marginBottom: 6,
            }}
          >
            <ShieldCheck size={14} /> {isAdmin ? 'Admin Console Verified' : 'Session Authenticated'}
          </div>
          <h2 style={{ margin: '0 0 6px', fontSize: '1.2rem', fontWeight: 800, color: '#f8fafc' }}>
            Welcome to VIP Holdings
          </h2>
          <p style={{ margin: 0, fontSize: '0.8rem', color: '#94a3b8' }}>
            {isAdmin
              ? 'Initializing governance console & live ledger...'
              : 'Securing your portfolio & live yield workspace...'}
          </p>
        </div>

        <div
          style={{
            width: '100%',
            height: 6,
            borderRadius: 999,
            background: 'rgba(255, 255, 255, 0.08)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              height: '100%',
              borderRadius: 999,
              background: 'linear-gradient(90deg, #b8914b 0%, #e2c185 100%)',
              animation: 'vxFill3s 3s cubic-bezier(0.22, 1, 0.36, 1) forwards',
            }}
          />
        </div>
      </div>
    </div>
  );
}

