import { describe, expect, it } from 'vitest';
import { getRegisterHref } from './landingLinks';

describe('landing registration links', () => {
  it.each([
    ['', '/register'],
    ['?ref=', '/register'],
    ['?ref=%20%20', '/register'],
    ['?source=campaign', '/register'],
    ['?ref=alpha', '/register?ref=alpha'],
    ['?ref=%20alpha%20', '/register?ref=alpha'],
    ['?ref=alpha+beta', '/register?ref=alpha+beta'],
    ['?ref=%ED%95%9C%EA%B8%80', '/register?ref=%ED%95%9C%EA%B8%80'],
    ['?ref=a%26b', '/register?ref=a%26b'],
  ])('maps %s to %s', (search, expected) => {
    expect(getRegisterHref(search)).toBe(expected);
  });
});
