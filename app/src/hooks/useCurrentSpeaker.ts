// SPDX-FileCopyrightText: OpenTalk GmbH <mail@opentalk.eu>
//
// SPDX-License-Identifier: EUPL-1.2
import { useSortedParticipants } from '@livekit/components-react';
import { Participant } from 'livekit-client';

import { selectPinnedConnectionIdentifier } from '../store/slices/uiSlice';
import { ConnectionIdentifier } from '../types';
import { useAppSelector } from './useCustomRedux';
import { useThresholdSpeaker } from './useThresholdSpeaker';

export function useCurrentSpeaker(
  remoteParticipants: Participant[],
  participantIds: ReadonlySet<ConnectionIdentifier>
): {
  currentSpeakerId: ConnectionIdentifier | undefined;
  sustainedActivity: ReadonlyMap<string, Date>;
} {
  const pinnedConnectionIdentifier = useAppSelector(selectPinnedConnectionIdentifier);

  const sortedParticipants = useSortedParticipants(remoteParticipants).filter((participant) =>
    participantIds.has(participant.identity as ConnectionIdentifier)
  );

  const speakerId = pinnedConnectionIdentifier || (sortedParticipants[0]?.identity as ConnectionIdentifier);
  const speakerLastSpokeAt = speakerId
    ? sortedParticipants.find((participant) => participant.identity === speakerId)?.lastSpokeAt
    : undefined;

  const { stableSpeakerId, sustainedActivity } = useThresholdSpeaker({
    speakerId,
    isPinned: Boolean(pinnedConnectionIdentifier),
    participantIds,
    speakerLastSpokeAt,
  });

  return { currentSpeakerId: (stableSpeakerId as ConnectionIdentifier) ?? undefined, sustainedActivity };
}
