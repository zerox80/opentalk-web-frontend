// SPDX-FileCopyrightText: OpenTalk GmbH <mail@opentalk.eu>
//
// SPDX-License-Identifier: EUPL-1.2
import { LEFT_ROOM_MESSAGE, notifyEmbedderOfLeaving } from './embedding';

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
