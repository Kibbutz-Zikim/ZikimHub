import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  AppContext,
  DataContext,
  UserContext,
  createLocalDataBackend,
  useChargeNumbers,
  useCurrentUser,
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
  appAdminOf: ['pub'],
};

function setup(user: HubUser | null, chargeNumbers: DataBackend['chargeNumbers']) {
  const backend = { ...createLocalDataBackend('u1'), chargeNumbers };
  return ({ children }: { children: ReactNode }) => (
    <AppContext.Provider
      value={{ manifest: { slug: 'pub' } as AppManifest, basePath: '/apps/pub' }}
    >
      <UserContext.Provider value={user}>
        <DataContext.Provider value={backend}>{children}</DataContext.Provider>
      </UserContext.Provider>
    </AppContext.Provider>
  );
}

describe('charge numbers', () => {
  it('are never requested for someone without permission, even an app admin', () => {
    const load = vi.fn(async () => ({ u2: '12' }));
    const { result } = renderHook(() => useChargeNumbers(['u2']), { wrapper: setup(USER, load) });
    expect(result.current).toMatchObject({ status: 'notAllowed', numbers: {} });
    expect(load).not.toHaveBeenCalled();
  });

  it('are not available when sign-in is off', () => {
    const { result } = renderHook(() => useChargeNumbers(['u2']), {
      wrapper: setup(null, async () => ({ u2: '12' })),
    });
    expect(result.current.status).toBe('notAllowed');
  });

  it('load for people with permission, once per person', async () => {
    const load = vi.fn(async () => ({ u2: '012' }));
    const { result } = renderHook(() => useChargeNumbers(['u3', 'u2', 'u2']), {
      wrapper: setup({ ...USER, seesChargeNumbers: true }, load),
    });
    expect(result.current.status).toBe('loading');
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.numbers).toEqual({ u2: '012' });
    expect(load).toHaveBeenCalledExactlyOnceWith(['u2', 'u3']);
  });

  it('load for hub admins, and can be retried after a failure', async () => {
    const load = vi
      .fn<NonNullable<DataBackend['chargeNumbers']>>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue({ u2: '5' });
    const { result } = renderHook(() => useChargeNumbers(['u2']), {
      wrapper: setup({ ...USER, isHubAdmin: true }, load),
    });
    await waitFor(() => expect(result.current.status).toBe('error'));
    act(() => result.current.reload());
    await waitFor(() => expect(result.current.numbers).toEqual({ u2: '5' }));
  });

  it('stay out of the current user, who only learns whether they are approved', () => {
    const { result } = renderHook(() => useCurrentUser(), {
      wrapper: setup({ ...USER, canBeCharged: true }, undefined),
    });
    expect(result.current).toMatchObject({ canBeCharged: true, seesChargeNumbers: false });
    expect(JSON.stringify(result.current)).not.toMatch(/chargeNumber"/);
  });
});
