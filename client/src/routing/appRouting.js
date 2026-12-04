export function resolveAppRoute({ pathname, hostname }) {
  const path = String(pathname || '/').toLowerCase();
  const host = String(hostname || '').toLowerCase();
  const isAdminHost = host.startsWith('admin.');
  const isMasterHost = host === 'master.vipholdings.com' || host.startsWith('master.');

  if (isMasterHost) {
    if (['/master/login', '/master-login', '/login', '/admin/login'].includes(path)) {
      return 'master-login';
    }
    return 'master';
  }

  if (path === '/master/login' || path === '/master-login') return 'master-login';
  if (path === '/admin/login' || path === '/admin-login') return 'admin-login';
  if (path === '/login') return isAdminHost ? 'admin-login' : 'login';
  if (path === '/user') return 'user';
  if (path === '/admin' || (isAdminHost && path === '/')) return 'admin';
  if (path === '/master' || path === '/super-admin') return 'master';
  if (path === '/register') return 'register';
  if (path === '/') return 'landing';
  return 'register';
}
