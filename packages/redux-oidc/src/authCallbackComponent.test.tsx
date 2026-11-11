// SPDX-FileCopyrightText: OpenTalk GmbH <mail@opentalk.eu>
//
// SPDX-License-Identifier: EUPL-1.2
import { render } from '@testing-library/react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Mock, vi } from 'vitest';

import AuthCallbackComponent from './authCallbackComponent';
import { AuthContext, type AuthContextValues } from './authContext';
import { getAppDispatch, type AuthState } from './store';
import { SessionStatus } from './utils';

vi.mock('react-redux', async (importOriginal) => ({
  ...((await importOriginal()) as typeof import('react-redux')),
  useSelector: vi.fn(),
}));

vi.mock('react-router-dom', async (importOriginal) => ({
  ...((await importOriginal()) as typeof import('react-router-dom')),
  useNavigate: vi.fn(),
  useSearchParams: () => [new URLSearchParams()],
}));

vi.mock('./store', async (importOriginal) => ({
  ...((await importOriginal()) as typeof import('./store')),
  getAppDispatch: vi.fn(),
}));

const renderCallback = (state: SessionStatus, savedRedirectUrl?: string) => {
  const authState: { auth: AuthState } = {
    auth: { state, loginTimestamp: undefined, refreshTokenLoading: false, loading: false, error: undefined },
  };
  (useSelector as unknown as Mock).mockImplementation((selector: (state: { auth: AuthState }) => unknown) =>
    selector(authState)
  );
  const navigate = vi.fn();
  (useNavigate as Mock).mockReturnValue(navigate);
  (getAppDispatch as Mock).mockReturnValue(vi.fn());
  const auth = {
    openidConfig: {},
    signIn: vi.fn(() => Promise.resolve()),
    getSavedRedirectUrl: () => savedRedirectUrl,
  } as unknown as AuthContextValues;

  render(
    <AuthContext.Provider value={auth}>
      <AuthCallbackComponent />
    </AuthContext.Provider>
  );

  return { auth, navigate };
};

describe('AuthCallbackComponent', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('replaces the callback page with the saved location after signing in', () => {
    const { navigate } = renderCallback(SessionStatus.AUTHORIZED, '/room/room-id');

    expect(navigate).toHaveBeenCalledExactlyOnceWith('/room/room-id', { replace: true });
  });

  it('replaces the callback page with the fallback location without a saved one', () => {
    const { navigate } = renderCallback(SessionStatus.AUTHORIZED);

    expect(navigate).toHaveBeenCalledExactlyOnceWith('/', { replace: true });
  });

  it('starts the sign-in again without a valid authorization code', () => {
    const { auth, navigate } = renderCallback(SessionStatus.ANONYMOUS);

    expect(auth.signIn).toHaveBeenCalledOnce();
    expect(navigate).not.toHaveBeenCalled();
  });
});
