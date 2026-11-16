// SPDX-FileCopyrightText: OpenTalk GmbH <mail@opentalk.eu>
//
// SPDX-License-Identifier: EUPL-1.2
import { useRemoteParticipants } from '@livekit/components-react';
import { RemoteParticipant, RoomEvent } from 'livekit-client';
import { useMemo } from 'react';

import { selectAllOnlineParticipants } from '../store/slices/participantsSlice';
import { selectCinemaViewOrder } from '../store/slices/uiSlice';
import { ConnectionIdentifier, Participant } from '../types';
import { constructConnectionIdentifier } from '../utils/constructConnectionIdentifier';
import { sortCinemaViewParticipants } from '../utils/sortCinemaViewParticipants';
import { useCurrentSpeaker } from './useCurrentSpeaker';
import { useAppSelector } from './useCustomRedux';

export type CinemaViewParticipant = Participant & {
  audioLevel: number;
  isCameraEnabled: boolean;
  isSpeaking: boolean;
  lastSpokeAt?: Date;
};

/**
 * Merges participant data from controller with livekit participant data and sorts it
 * according to the selected cinema view sort order
 * @returns Sorted list of merged participants
 */
export function useCinemaViewParticipants(): {
  cinemaViewParticipants: CinemaViewParticipant[];
  remoteParticipantsMap: Map<string, RemoteParticipant>;
  currentSpeakerId?: string;
} {
  const remoteParticipants = useRemoteParticipants({
    updateOnlyOn: [
      RoomEvent.ParticipantConnected,
      RoomEvent.ParticipantDisconnected,
      RoomEvent.TrackPublished,
      RoomEvent.TrackUnpublished,
      RoomEvent.TrackMuted,
      RoomEvent.TrackUnmuted,
      RoomEvent.ActiveSpeakersChanged,
    ],
  });
  const onlineParticipants = useAppSelector(selectAllOnlineParticipants);
  const participantsByConnection = useMemo(
    () =>
      new Map(
        onlineParticipants.flatMap((participant) =>
          participant.connections.map((connectionId): [ConnectionIdentifier, Participant] => [
            constructConnectionIdentifier(participant.id, connectionId),
            { ...participant, connections: [connectionId] },
          ])
        )
      ),
    [onlineParticipants]
  );
  const participantIds = useMemo(() => new Set(participantsByConnection.keys()), [participantsByConnection]);
  const { currentSpeakerId, sustainedActivity } = useCurrentSpeaker(remoteParticipants, participantIds);

  const remoteParticipantsMap = useMemo(
    () => new Map(remoteParticipants.map((rp) => [rp.identity, rp])),
    [remoteParticipants]
  );

  const viewOrder = useAppSelector(selectCinemaViewOrder);

  const cinemaViewParticipants = useMemo(() => {
    const mergedParticipants = Array.from(participantsByConnection, ([connectionIdentifier, participant]) => {
      const remoteParticipant = remoteParticipantsMap.get(connectionIdentifier);

      return {
        ...participant,
        audioLevel: remoteParticipant?.audioLevel ?? 0,
        isCameraEnabled: remoteParticipant?.isCameraEnabled ?? false,
        isSpeaking: remoteParticipant?.isSpeaking ?? false,
        lastSpokeAt: sustainedActivity.get(connectionIdentifier),
      };
    });

    return sortCinemaViewParticipants(mergedParticipants, viewOrder);
  }, [participantsByConnection, remoteParticipantsMap, viewOrder, sustainedActivity]);

  return { cinemaViewParticipants, remoteParticipantsMap, currentSpeakerId };
}
