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
