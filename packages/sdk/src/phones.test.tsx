import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  AppContext,
  DataContext,
  UserContext,
  createLocalDataBackend,
  useCurrentUser,
  usePhoneNumbers,
  type AppManifest,
  type DataBackend,
  type HubUser,
} from './index';

const USER: HubUser = {
  id: 'u1',
  displayName: 'Tester',
  avatarUrl: null,
  avatarEmoji: null,
  kind: 'member',
  isHubAdmin: false,
  appAdminOf: [],
};

function setup(user: HubUser | null, phoneNumbers?: DataBackend['phoneNumbers']) {
  const backend = { ...createLocalDataBackend('u1'), phoneNumbers };
  return ({ children }: { children: ReactNode }) => (
    <AppContext.Provider
      value={{ manifest: { slug: 'booking' } as AppManifest, basePath: '/apps/booking' }}
    >
      <UserContext.Provider value={user}>
        <DataContext.Provider value={backend}>{children}</DataContext.Provider>
      </UserContext.Provider>
    </AppContext.Provider>
  );
}

describe('phone numbers', () => {
  it.each([
    ['a resident', USER],
    ['an admin of another app', { ...USER, appAdminOf: ['pub'] }],
    ['someone allowed to see charge numbers', { ...USER, seesChargeNumbers: true }],
    ['nobody (sign-in off)', null],
  ])('are never requested for %s', (_who, user) => {
    const load = vi.fn(async () => ({ u2: '0500000000' }));
    const { result } = renderHook(() => usePhoneNumbers(['u2']), { wrapper: setup(user, load) });
    expect(result.current).toMatchObject({ status: 'notAllowed', phones: {} });
    expect(load).not.toHaveBeenCalled();
  });

  it.each([
    ['the app’s admin', { ...USER, appAdminOf: ['booking'] }],
    ['a hub admin', { ...USER, isHubAdmin: true }],
  ])('load for %s, once per person, without unknown owners', async (_who, user) => {
    const load = vi.fn(async () => ({ u2: '0500000000' }));
    const { result } = renderHook(() => usePhoneNumbers(['u3', 'u2', 'u2', '']), {
      wrapper: setup(user, load),
    });
    await waitFor(() => expect(result.current.status).toBe('ready'));
    // u3 hasn't added a number, so they are missing.
    expect(result.current.phones).toEqual({ u2: '0500000000' });
    expect(load).toHaveBeenCalledExactlyOnceWith(['u2', 'u3']);
  });

  it('report an error instead of an empty list when loading fails', async () => {
    const { result } = renderHook(() => usePhoneNumbers(['u2']), {
      wrapper: setup({ ...USER, isHubAdmin: true }, async () => {
        throw new Error('offline');
      }),
    });
    await waitFor(() => expect(result.current.status).toBe('error'));
  });

  it('tell an app only whether the person has one', () => {
    const { result } = renderHook(() => useCurrentUser(), {
      wrapper: setup({ ...USER, hasPhone: true }),
    });
    expect(result.current?.hasPhone).toBe(true);
    const without = renderHook(() => useCurrentUser(), { wrapper: setup(USER) });
    expect(without.result.current?.hasPhone).toBe(false);
  });
});
