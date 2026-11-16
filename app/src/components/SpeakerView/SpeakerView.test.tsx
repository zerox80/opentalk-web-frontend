// SPDX-FileCopyrightText: OpenTalk GmbH <mail@opentalk.eu>
//
// SPDX-License-Identifier: EUPL-1.2
import { screen } from '@testing-library/react';

import SpeakerView from '.';
import type { CinemaViewParticipant } from '../../hooks/useCinemaViewParticipants';
import { ConnectionId, ParticipantId } from '../../types';
import { renderWithProviders, mockStore } from '../../utils/testUtils';

const { mockSpeakerWindow, mockThumbsRow } = vi.hoisted(() => ({
  mockSpeakerWindow: vi.fn(),
  mockThumbsRow: vi.fn(),
}));

vi.mock('./fragments/SpeakerWindow', () => ({
  __esModule: true,
  default: (props: unknown) => {
    mockSpeakerWindow(props);
    return <div />;
  },
}));

vi.mock('./fragments/ThumbsRow', () => ({
  __esModule: true,
  default: (props: unknown) => {
    mockThumbsRow(props);
    return <div />;
  },
}));

const createParticipant = (index: number, connections = [`connection-${index}` as ConnectionId]) =>
  ({
    id: `participant-${index}` as ParticipantId,
    connections,
    displayName: `Participant ${index}`,
  }) as CinemaViewParticipant;

describe('SpeakerView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders SpeakerView correctly', () => {
    const { store } = mockStore(0);
    renderWithProviders(<SpeakerView cinemaViewParticipants={[]} remoteParticipantsMap={new Map()} />, { store });

    // Initial elements appear
    expect(screen.getByTestId('SpeakerView-Container')).toBeInTheDocument();
  });

  describe('while LiveKit has not determined a current speaker yet', () => {
    it('features the first participant known to the controller', () => {
      const participants = [createParticipant(1), createParticipant(2)];
      const { store } = mockStore(0);
      renderWithProviders(<SpeakerView cinemaViewParticipants={participants} remoteParticipantsMap={new Map()} />, {
        store,
      });

      const expected = { cinemaViewParticipants: participants, currentSpeakerId: 'participant-1:connection-1' };
      expect(mockSpeakerWindow).toHaveBeenLastCalledWith(expect.objectContaining(expected));
      expect(mockThumbsRow).toHaveBeenLastCalledWith(expect.objectContaining(expected));
    });

    it('skips participants without a connection', () => {
      const { store } = mockStore(0);
      renderWithProviders(
        <SpeakerView
          cinemaViewParticipants={[createParticipant(1, []), createParticipant(2)]}
          remoteParticipantsMap={new Map()}
        />,
        { store }
      );

      expect(mockSpeakerWindow).toHaveBeenLastCalledWith(
        expect.objectContaining({ currentSpeakerId: 'participant-2:connection-2' })
      );
    });
  });

  it('prefers the current speaker from LiveKit over the controller fallback', () => {
    const { store } = mockStore(0);
    renderWithProviders(
      <SpeakerView
        cinemaViewParticipants={[createParticipant(1), createParticipant(2)]}
        remoteParticipantsMap={new Map()}
        currentSpeakerId="participant-2:connection-2"
      />,
      { store }
    );

    expect(mockSpeakerWindow).toHaveBeenLastCalledWith(
      expect.objectContaining({ currentSpeakerId: 'participant-2:connection-2' })
    );
    expect(mockThumbsRow).toHaveBeenLastCalledWith(
      expect.objectContaining({ currentSpeakerId: 'participant-2:connection-2' })
    );
  });
});
