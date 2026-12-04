export function getRegisterHref(search = '') {
  const params = new URLSearchParams(search);
  const referral = params.get('ref')?.trim();
  if (!referral) return '/register';

  const next = new URLSearchParams({ ref: referral });
  return `/register?${next.toString()}`;
}
