// SPDX-FileCopyrightText: OpenTalk GmbH <mail@opentalk.eu>
//
// SPDX-License-Identifier: EUPL-1.2
import { screen } from '@testing-library/react';
import { RemoteParticipant } from 'livekit-client';
import { PropsWithChildren } from 'react';

import { useCinemaViewParticipants } from '../../../hooks/useCinemaViewParticipants';
import { renderWithProviders, mockStore, mockedLivekitParticipant, mockedParticipant } from '../../../utils/testUtils';
import SpeakerWindow from './SpeakerWindow';

vi.mock('@livekit/components-react', () => ({
  useParticipantContext: () => mockedParticipant(0),
  useRoomContext: () => vi.fn(),
  useRemoteParticipants: () => [mockedParticipant(0)],
  useSortedParticipants: () => [mockedParticipant(0), mockedParticipant(1)],
  ParticipantContext: {
    Provider: ({ children }: PropsWithChildren) => {
      return <div data-testid="participantContext">{children}</div>;
    },
  },
}));

vi.mock('../../ParticipantWindow', () => ({
  __esModule: true,
  default: () => <div data-testid="participantWindow"></div>,
}));

const SpeakerWindowWithParticipants = () => {
  const participantsState = useCinemaViewParticipants();
  return <SpeakerWindow {...participantsState} />;
};

describe('SpeakerWindow', () => {
  it('SpeakerWindow is not rendered with zero participants', () => {
    const { store } = mockStore(0);
    renderWithProviders(<SpeakerWindowWithParticipants />, { store, provider: { mui: true } });

    expect(screen.queryByTestId('ParticipantWindow')).not.toBeInTheDocument();
  });

  it('SpeakerWindow is rendered with one participant', () => {
    const { store } = mockStore(1);
    renderWithProviders(<SpeakerWindowWithParticipants />, { store, provider: { mui: true } });

    expect(screen.getByTestId('participantWindow')).toBeInTheDocument();
  });

  it('renders no participant window without current speaker, even if LiveKit still reports participants', () => {
    const { store } = mockStore(0);
    const remoteParticipant = mockedLivekitParticipant(0) as unknown as RemoteParticipant;
    renderWithProviders(
      <SpeakerWindow
        cinemaViewParticipants={[]}
        remoteParticipantsMap={new Map([[remoteParticipant.identity, remoteParticipant]])}
      />,
      { store, provider: { mui: true } }
    );

    expect(screen.queryByTestId('participantWindow')).not.toBeInTheDocument();
  });
});
