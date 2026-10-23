// SPDX-FileCopyrightText: OpenTalk GmbH <mail@opentalk.eu>
//
// SPDX-License-Identifier: EUPL-1.2
import { useMaybeRoomContext } from '@livekit/components-react';
import { screen } from '@testing-library/react';
import { Mock } from 'vitest';

import { configureStore, renderWithProviders } from '../../../utils/testUtils';
import VideoButton from './VideoButton';

vi.mock('@livekit/components-react', () => ({
  useMaybeRoomContext: vi.fn(),
  useLocalParticipantPermissions: vi.fn(),
  useMediaDeviceSelect: () => ({
    devices: [
      { deviceId: 'xxxxx', groupId: 'xxxxxx', kind: 'audioinput', label: 'audio' },
      { deviceId: 'xxxx1', groupId: 'xxxxx1', kind: 'videoinput', label: 'video' },
    ],
  }),
}));

describe('Video Button', () => {
  it('Button is disabled if isLivekitUnavailable is true', async () => {
    const { store } = configureStore({
      initialState: {
        livekit: {
          unavailable: true,
        },
      },
    });

    renderWithProviders(<VideoButton videoEnabled={false} onVideoButtonToggle={vi.fn()} />, {
      store,
      provider: { snackbar: true, mui: true },
    });
    expect(screen.getByTestId('toolbarVideoButton')).toBeDisabled();
  });

  it('Button stays enabled in the lobby if isLivekitUnavailable is true', () => {
    (useMaybeRoomContext as Mock).mockReturnValue(undefined);
    const { store } = configureStore({
      initialState: {
        livekit: {
          unavailable: true,
        },
      },
    });

    renderWithProviders(<VideoButton isLobby videoEnabled={false} onVideoButtonToggle={vi.fn()} />, {
      store,
      provider: { snackbar: true, mui: true },
    });
    expect(screen.getByTestId('toolbarVideoButton')).not.toBeDisabled();
  });
});
