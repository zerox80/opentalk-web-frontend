// SPDX-FileCopyrightText: OpenTalk GmbH <mail@opentalk.eu>
//
// SPDX-License-Identifier: EUPL-1.2

/**
 * Message posted to the parent window when the frontend runs in a frame, so an app that embeds a
 * meeting (e.g. OpenCloud) can close it once the user left. It carries no data, so it may go to any
 * embedding origin.
 */
export const LEFT_ROOM_MESSAGE = { source: 'opentalk', type: 'left' } as const;

/** Tells the app that embeds the frontend in a frame, if any, that the user left the room. */
export const notifyEmbedderOfLeaving = () => {
  if (window.parent !== window) {
    window.parent.postMessage(LEFT_ROOM_MESSAGE, '*');
  }
};

/** Query parameter with the language of the app that embeds the frontend, like `de` or `pt-BR`. */
export const EMBEDDER_LANGUAGE_PARAM = 'lng';
const EMBEDDER_LANGUAGE_KEY = 'opentalk.embedder-language';

/**
 * Remembers the language an embedding app (e.g. OpenCloud) asked for with `?lng=`, for this window:
 * the parameter is gone from the URL after the sign-in redirect.
 */
export const rememberEmbedderLanguage = () => {
  const language = new URLSearchParams(window.location.search).get(EMBEDDER_LANGUAGE_PARAM);
  if (!language) {
    return;
  }
  try {
    sessionStorage.setItem(EMBEDDER_LANGUAGE_KEY, language);
  } catch {
    // storage may be blocked in frames; the parameter still sets the language of this page
  }
};

/** The language an embedding app asked for in this window, if any. It wins over the profile language. */
export const embedderLanguage = (): string | undefined => {
  try {
    return sessionStorage.getItem(EMBEDDER_LANGUAGE_KEY) ?? undefined;
  } catch {
    return undefined;
  }
};
