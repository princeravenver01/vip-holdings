import { describe, expect, it } from 'vitest';
import { getLandingCopy } from './landingContent';

describe('landing content contract', () => {
  it('keeps the approved English narrative and disclosure copy together', () => {
    const copy = getLandingCopy('en');

    expect(copy.hero.titleLine1).toBe('A new era of');
    expect(copy.hero.titleLine2).toBe('multi-ventures.');
    expect(copy.hero.body).toContain('Virtual Innovative Projects');
    expect(copy.ventures.cards.map((c) => c.title)).toEqual([
      'AI Gaming',
      'AI Forex Trading',
    ]);
    expect(copy.about.title).toBe('Innovation across ventures');
    expect(copy.about.columns.map((c) => c.title)).toEqual([
      'Our portfolio',
      'Our approach',
      'Our vision',
    ]);
    expect(copy.risk.body).toBe(
      'Market participation involves risk. Information shown on this site is for educational and informational purposes and does not constitute investment, legal, or financial advice.'
    );
  });

  it('returns the approved Korean visitor-facing copy', () => {
    const copy = getLandingCopy('ko');

    expect(copy.hero.titleLine1).toBe('새로운 시대의');
    expect(copy.hero.titleLine2).toBe('멀티 벤처.');
    expect(copy.ventures.cards.map((c) => c.title)).toEqual([
      'AI 게이밍',
      'AI 외환 트레이딩',
    ]);
    expect(copy.about.title).toBe('벤처 전반의 혁신');
    expect(copy.risk.body).toBe(
      '시장 참여에는 위험이 따릅니다. 이 사이트의 정보는 교육 및 일반 정보 제공을 위한 것이며 투자, 법률 또는 재무 자문을 구성하지 않습니다.'
    );
  });

  it('falls back to English for an unknown locale', () => {
    expect(getLandingCopy('fr').hero.titleLine1).toBe('A new era of');
  });
});
