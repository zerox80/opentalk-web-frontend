// SPDX-FileCopyrightText: OpenTalk GmbH <mail@opentalk.eu>
//
// SPDX-License-Identifier: EUPL-1.2
import { AuthCallbackComponent, selectAuthIsPending, selectIsAuthenticated } from '@opentalk/redux-oidc';
import { PropsWithChildren, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Outlet, To, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';

import Error from '../../components/Error';
import { useAppDispatch, useAppSelector } from '../../hooks';
import { useAuthActions } from '../../hooks/useAuthActions';
import { selectUiMode, setUiMode, UiMode } from '../../store/slices/uiSlice';

type ProtectedRouteProps = PropsWithChildren<{
  allowGuests?: boolean;
}>;

export const AuthRedirect = ({ label }: { label: string }) => {
  return (
    <AuthCallbackComponent>
      <p>{label}</p>
    </AuthCallbackComponent>
  );
};

export const RouteNotFound = () => {
  const { t } = useTranslation();
  return <Error title={t('route-not-found')} />;
};

export const Redirect = ({ to }: { to: To }) => {
  const navigate = useNavigate();
  const { roomId } = useParams();

  useEffect(() => {
    roomId ? navigate(`${to}/${roomId}`) : navigate(to);
  }, [navigate, to, roomId]);
  return null;
};

/**
 * Query parameter of guest-enabled routes. With `sign_in=auto`, they sign in like protected routes
 * instead of offering the guest lobby: apps that embed a meeting for a user who is already signed in
 * at the same identity provider (e.g. OpenCloud) get that user into the meeting without a click.
 */
const SIGN_IN_PARAM = 'sign_in';

export const ProtectedRoute = ({ children, allowGuests = false }: ProtectedRouteProps) => {
  const { signIn, isAuthAvailable } = useAuthActions();
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const isAuthPending = useAppSelector(selectAuthIsPending);
  const [searchParams] = useSearchParams();
  const guestsAllowed = allowGuests && searchParams.get(SIGN_IN_PARAM) !== 'auto';
  const shouldSignIn = !isAuthPending && !isAuthenticated && !guestsAllowed;

  // Trigger sign-in from an effect rather than during render, so the redirect side effect is not
  // invoked twice under React StrictMode (which would race two PKCE/state pairs and loop the login).
  useEffect(() => {
    if (shouldSignIn && isAuthAvailable) {
      signIn();
    }
  }, [shouldSignIn, isAuthAvailable, signIn]);

  if (isAuthPending) {
    return null;
  }

  if (!isAuthenticated && !guestsAllowed) {
    return null;
  }

  if (children !== undefined) {
    return <>{children}</>;
  }
  return <Outlet />;
};

export const RouteUiMode = ({ children }: ProtectedRouteProps) => {
  const location = useLocation();
  const uiMode = useAppSelector(selectUiMode);
  const dispatch = useAppDispatch();
  useEffect(() => {
    const path = location.pathname;
    if (path.includes(UiMode.Dashboard) && uiMode !== UiMode.Dashboard) {
      dispatch(setUiMode(UiMode.Dashboard));
    }
    if (path.includes(UiMode.Room) && uiMode !== UiMode.Room) {
      dispatch(setUiMode(UiMode.Room));
    }
  }, [dispatch, location.pathname, uiMode]);

  if (children !== undefined) {
    return <>{children}</>;
  }
  return <Outlet />;
};
