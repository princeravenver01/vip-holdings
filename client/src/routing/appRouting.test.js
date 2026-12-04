import { describe, expect, it } from 'vitest';
import { resolveAppRoute } from './appRouting';

describe('application route resolution', () => {
  const resolve = (pathname, hostname = 'vipholdings.com') => resolveAppRoute({ pathname, hostname });

  it('routes the main public host without changing existing application paths', () => {
    expect(resolve('/')).toBe('landing');
    expect(resolve('/register')).toBe('register');
    expect(resolve('/login')).toBe('login');
    expect(resolve('/user')).toBe('user');
    expect(resolve('/admin')).toBe('admin');
    expect(resolve('/master')).toBe('master');
    expect(resolve('/super-admin')).toBe('master');
    expect(resolve('/master/login')).toBe('master-login');
    expect(resolve('/master-login')).toBe('master-login');
    expect(resolve('/admin/login')).toBe('admin-login');
    expect(resolve('/admin-login')).toBe('admin-login');
  });

  it('keeps admin-host root and login behavior', () => {
    expect(resolve('/', 'admin.vipholdings.com')).toBe('admin');
    expect(resolve('/login', 'admin.vipholdings.com')).toBe('admin-login');
    expect(resolve('/register', 'admin.vipholdings.com')).toBe('register');
  });

  it('keeps master-host routing strict', () => {
    expect(resolve('/', 'master.vipholdings.com')).toBe('master');
    expect(resolve('/login', 'master.vipholdings.com')).toBe('master-login');
    expect(resolve('/admin/login', 'master.vipholdings.com')).toBe('master-login');
    expect(resolve('/anything', 'master.vipholdings.com')).toBe('master');
  });

  it('preserves the legacy registration fallback for unknown main-host paths', () => {
    expect(resolve('/invited')).toBe('register');
  });
});
