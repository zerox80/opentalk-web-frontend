// SPDX-FileCopyrightText: OpenTalk GmbH <mail@opentalk.eu>
//
// SPDX-License-Identifier: EUPL-1.2
import { LEFT_ROOM_MESSAGE, embedderLanguage, notifyEmbedderOfLeaving, rememberEmbedderLanguage } from './embedding';

describe('notifyEmbedderOfLeaving', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('tells the embedding window that the user left when running in a frame', () => {
    const postMessage = vi.fn();
    vi.spyOn(window, 'parent', 'get').mockReturnValue({ postMessage } as unknown as Window);

    notifyEmbedderOfLeaving();

    expect(postMessage).toHaveBeenCalledExactlyOnceWith(LEFT_ROOM_MESSAGE, '*');
  });

  it('posts no message when not running in a frame', () => {
    const postMessage = vi.spyOn(window, 'postMessage');

    notifyEmbedderOfLeaving();

    expect(postMessage).not.toHaveBeenCalled();
  });
});

describe('embedder language', () => {
  afterEach(() => {
    sessionStorage.clear();
    window.history.replaceState(null, '', '/');
  });

  it('remembers the language of the embedding app for the sign-in redirect', () => {
    window.history.replaceState(null, '', '/room/1?sign_in=auto&lng=de');
    rememberEmbedderLanguage();

    window.history.replaceState(null, '', '/auth/callback?code=x');
    rememberEmbedderLanguage();

    expect(embedderLanguage()).toBe('de');
  });

  it('has no language when the embedding app asked for none', () => {
    window.history.replaceState(null, '', '/room/1');
    rememberEmbedderLanguage();

    expect(embedderLanguage()).toBeUndefined();
  });
});
