// SPDX-FileCopyrightText: OpenTalk GmbH <mail@opentalk.eu>
//
// SPDX-License-Identifier: EUPL-1.2
import { act } from '@testing-library/react';
import { range } from 'lodash';

import { CinemaViewSortOrder } from '../store/slices/common';
import { initialState as initialUiState, setPaginationPage, updatedCinemaViewSortOrder } from '../store/slices/uiSlice';
import { ParticipationKind, Role } from '../types';
import { shuffleArrayItems } from '../utils/arrayUtils';
import { mockedParticipant, mockStore, renderHookWithProviders } from '../utils/testUtils';
import { CinemaViewParticipant, useCinemaViewParticipants } from './useCinemaViewParticipants';
import { useCinemaViewParticipantsOrdering } from './useCinemaViewParticipantsOrdering';
import { DEFAULT_THRESHOLD_MS } from './useThresholdSpeaker';

const mockUseRemoteParticipants = vi.fn();
const mockUseSortedParticipants = vi.fn<() => Array<{ identity: string; lastSpokeAt?: Date }>>(() => []);
vi.mock('@livekit/components-react', async (importOriginal) => {
  const actual = (await importOriginal()) as typeof import('@livekit/components-react');

  return {
    ...actual,
    useSortedParticipants: () => mockUseSortedParticipants(),
    useRemoteParticipants: () => mockUseRemoteParticipants(),
  };
});

vi.mock('./useMediaQuery', () => ({ useIsMobile: () => false }));

type mockedRemoteParticipantOptions = {
  usersWithCameraOn?: number;
  moderators?: number;
  registeredUsers?: number;
  guests?: number;
};
const mockedRemoteParticipants = (
  total: number,
  options: mockedRemoteParticipantOptions = { usersWithCameraOn: 0, moderators: 0, registeredUsers: total, guests: 0 }
) => {
  const participantIds = range(total);
  let [generatedUsersWithCameraOn, generatedModerators, generatedRegistered, generatedGuests] = [0, 0, 0, 0];
  const participants = participantIds.map((id) => {
    let isCameraEnabled = false;
    let role: Role = Role.User;
    let kind: ParticipationKind = ParticipationKind.Registered;
    if (generatedUsersWithCameraOn < options.usersWithCameraOn!) {
      isCameraEnabled = true;
      generatedUsersWithCameraOn++;
    }
    if (generatedModerators < options.moderators!) {
      role = Role.Moderator;
      generatedModerators++;
    } else if (generatedRegistered < options.registeredUsers!) {
      kind = ParticipationKind.Registered;
      generatedRegistered++;
    } else if (generatedGuests < options.guests!) {
      kind = ParticipationKind.Guest;
      generatedGuests++;
    }

    const base = mockedParticipant(id, kind, role);
    return {
      ...base,
      // Align identity with connection identifier for remote participant mapping in hook
      identity: base.identity,
      isCameraEnabled,
    };
  });
  return shuffleArrayItems(participants);
};

describe('useCinemaViewParticipants hook', () => {
  describe('sort order: join time', () => {
    mockUseRemoteParticipants.mockImplementation(() => mockedRemoteParticipants(10));
    const { store } = mockStore(10, {
      randomizeJoinTime: true,
      store: {
        initialState: {
          ui: { cinemaViewOrder: CinemaViewSortOrder.FirstJoined },
        },
      },
    });

    const { result } = renderHookWithProviders(() => useCinemaViewParticipants(), { store });
    const { cinemaViewParticipants } = result.current;

    it('should return participants sorted by join time', () => {
      range(8).forEach((index) => {
        const firstParticipantJoinTime = new Date(cinemaViewParticipants[index].joinedAt).getTime();
        const secondParticipantJoinTime = new Date(cinemaViewParticipants[index + 1].joinedAt).getTime();
        expect(firstParticipantJoinTime).toBeLessThanOrEqual(secondParticipantJoinTime);
      });
    });
  });

  describe('sort order: cameras first', () => {
    mockUseRemoteParticipants.mockImplementation(() => mockedRemoteParticipants(10, { usersWithCameraOn: 3 }));
    const { store } = mockStore(10, {
      randomizeJoinTime: true,
    });

    const { result } = renderHookWithProviders(() => useCinemaViewParticipants(), { store });
    const { cinemaViewParticipants } = result.current;
    const enabledCameraCount = cinemaViewParticipants.reduce((sum, p) => sum + (p.isCameraEnabled ? 1 : 0), 0);

    it('should return participants sorted by active cameras first (default option)', () => {
      expect(enabledCameraCount).toBe(3);
      expect(cinemaViewParticipants[enabledCameraCount - 1].isCameraEnabled).toBe(true);
      expect(cinemaViewParticipants[enabledCameraCount - 1]).not.toEqual(cinemaViewParticipants[enabledCameraCount]);
    });
  });

  describe('sort order: moderators first', () => {
    const countByRole = (participants: CinemaViewParticipant[], role: Role) =>
      participants.reduce((sum, p) => sum + (p.role === role ? 1 : 0), 0);
    const countByKind = (participants: CinemaViewParticipant[], kind: ParticipationKind) =>
      participants.reduce((sum, p) => sum + (p.participationKind === kind ? 1 : 0), 0);
    describe('given moderators, registered users and guests', () => {
      mockUseRemoteParticipants.mockImplementation(() =>
        mockedRemoteParticipants(10, { moderators: 3, registeredUsers: 4, guests: 3 })
      );
      const { store } = mockStore(10, {
        randomizeJoinTime: true,
        store: {
          initialState: {
            ui: { cinemaViewOrder: CinemaViewSortOrder.ModeratorsFirst },
          },
        },
      });

      const { result } = renderHookWithProviders(() => useCinemaViewParticipants(), { store });
      const { cinemaViewParticipants } = result.current;

      it('should sort moderators first, registered users next and guests last', () => {
        const moderatorCount = countByRole(cinemaViewParticipants, Role.Moderator);
        const registeredCount = countByKind(cinemaViewParticipants, ParticipationKind.Registered);
        const guestCount = countByKind(cinemaViewParticipants, ParticipationKind.Guest);
        range(0, moderatorCount).map((index) => expect(cinemaViewParticipants[index].role).toBe(Role.Moderator));
        range(moderatorCount, moderatorCount + registeredCount).map((index) =>
          expect(cinemaViewParticipants[index].participationKind).toBe(ParticipationKind.Registered)
        );
        range(moderatorCount + registeredCount, moderatorCount + registeredCount + guestCount).map((index) =>
          expect(cinemaViewParticipants[index].participationKind).toBe(ParticipationKind.Guest)
        );
      });
    });

    describe('given only registered users and guests are present', () => {
      mockUseRemoteParticipants.mockImplementation(() =>
        mockedRemoteParticipants(10, { registeredUsers: 7, guests: 3 })
      );
      const { store } = mockStore(10, {
        randomizeJoinTime: true,
        store: {
          initialState: {
            ui: { cinemaViewOrder: CinemaViewSortOrder.ModeratorsFirst },
          },
        },
      });

      const { result } = renderHookWithProviders(() => useCinemaViewParticipants(), { store });
      const { cinemaViewParticipants } = result.current;

      it('should sort registered users first and guests last', () => {
        const registeredCount = countByKind(cinemaViewParticipants, ParticipationKind.Registered);
        const guestCount = countByKind(cinemaViewParticipants, ParticipationKind.Guest);
        range(0, registeredCount).map((index) =>
          expect(cinemaViewParticipants[index].participationKind).toBe(ParticipationKind.Registered)
        );
        range(registeredCount, registeredCount + guestCount).map((index) =>
          expect(cinemaViewParticipants[index].participationKind).toBe(ParticipationKind.Guest)
        );
      });
    });

    describe('given only moderators and guests are present', () => {
      mockUseRemoteParticipants.mockImplementation(() => mockedRemoteParticipants(10, { moderators: 3, guests: 7 }));
      const { store } = mockStore(10, {
        randomizeJoinTime: true,
        store: {
          initialState: {
            ui: { cinemaViewOrder: CinemaViewSortOrder.ModeratorsFirst },
          },
        },
      });

      const { result } = renderHookWithProviders(() => useCinemaViewParticipants(), { store });
      const { cinemaViewParticipants } = result.current;

      it('should sort moderators first and guests last', () => {
        const moderatorCount = countByRole(cinemaViewParticipants, Role.Moderator);
        const guestCount = countByKind(cinemaViewParticipants, ParticipationKind.Guest);
        range(0, moderatorCount).map((index) => expect(cinemaViewParticipants[index].role).toBe(Role.Moderator));
        range(moderatorCount, moderatorCount + guestCount).map((index) =>
          expect(cinemaViewParticipants[index].participationKind).toBe(ParticipationKind.Guest)
        );
      });
    });

    describe('given only moderators and registered users are present', () => {
      mockUseRemoteParticipants.mockImplementation(() =>
        mockedRemoteParticipants(10, { moderators: 3, registeredUsers: 7 })
      );
      const { store } = mockStore(10, {
        randomizeJoinTime: true,
        store: {
          initialState: {
            ui: { cinemaViewOrder: CinemaViewSortOrder.ModeratorsFirst },
          },
        },
      });

      const { result } = renderHookWithProviders(() => useCinemaViewParticipants(), { store });
      const { cinemaViewParticipants } = result.current;

      it('should sort moderators first and guests last', () => {
        const moderatorCount = countByRole(cinemaViewParticipants, Role.Moderator);
        const registeredCount = countByKind(cinemaViewParticipants, ParticipationKind.Registered);
        range(0, moderatorCount).map((index) => expect(cinemaViewParticipants[index].role).toBe(Role.Moderator));
        range(moderatorCount, moderatorCount + registeredCount).map((index) =>
          expect(cinemaViewParticipants[index].participationKind).toBe(ParticipationKind.Registered)
        );
      });
    });
  });

  describe('live activity ordering', () => {
    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2024-06-01T09:00:00Z'));
    });

    afterEach(() => {
      vi.useRealTimers();
      mockUseSortedParticipants.mockReturnValue([]);
    });

    const setupOrdering = (
      count: number,
      cinemaViewOrder = CinemaViewSortOrder.ActivityFirst,
      unbounded = false,
      cinemaGridSize = 9
    ) => {
      const participants = range(count).map((index) => ({
        ...mockedParticipant(index),
        lastSpokeAt: undefined as Date | undefined,
        isSpeaking: false,
      }));
      mockUseRemoteParticipants.mockReturnValue(participants);
      mockUseSortedParticipants.mockReturnValue([participants[0]]);
      const { store } = mockStore(count, {
        store: { initialState: { ui: { ...initialUiState, cinemaGridSize, cinemaViewOrder, paginationPage: 1 } } },
      });
      const view = renderHookWithProviders(
        () => {
          const merged = useCinemaViewParticipants();
          const ordering = useCinemaViewParticipantsOrdering(merged.cinemaViewParticipants, {
            unbounded,
            currentSpeakerId: merged.currentSpeakerId,
          });
          return {
            ...merged,
            ...ordering,
          };
        },
        { store }
      );

      const setSpeaker = (index: number) => {
        participants.forEach((participant, participantIndex) => {
          participant.isSpeaking = participantIndex === index;
        });
        participants[index].lastSpokeAt = new Date();
        mockUseSortedParticipants.mockReturnValue([participants[index]]);
        mockUseRemoteParticipants.mockReturnValue([...participants]);
        view.rerender();
      };

      const setCamera = (index: number, enabled: boolean) => {
        participants[index].isCameraEnabled = enabled;
        mockUseRemoteParticipants.mockReturnValue([...participants]);
        view.rerender();
      };

      return { ...view, participants, store, setSpeaker, setCamera };
    };

    const advanceTime = (milliseconds: number) => {
      act(() => {
        vi.advanceTimersByTime(milliseconds);
      });
    };

    it('replaces the oldest silent fallback when a later participant enables their camera', () => {
      const { result, participants, setCamera } = setupOrdering(3, CinemaViewSortOrder.ActivityFirst, false, 2);
      expect(result.current.currentSpeakerId).toBe(participants[0].identity);
      expect(result.current.pageParticipants.map(({ id }) => id)).toEqual([participants[0].id, participants[1].id]);

      advanceTime(1000);
      setCamera(2, true);
      expect(result.current.currentSpeakerId).toBe(participants[0].identity);
      expect(result.current.orderedParticipants.map(({ id }) => id)).toEqual([
        participants[2].id,
        participants[1].id,
        participants[0].id,
      ]);
    });

    it('protects qualified speech but releases the featured fallback when speech stops', () => {
      const { result, participants, setSpeaker, setCamera, rerender } = setupOrdering(
        3,
        CinemaViewSortOrder.ActivityFirst,
        false,
        2
      );
      advanceTime(1000);
      setSpeaker(0);
      advanceTime(DEFAULT_THRESHOLD_MS);
      advanceTime(1000);
      setCamera(1, true);
      advanceTime(1000);
      setCamera(2, true);
      expect(result.current.orderedParticipants.map(({ id }) => id)).toEqual([
        participants[0].id,
        participants[2].id,
        participants[1].id,
      ]);

      participants[0].isSpeaking = false;
      mockUseRemoteParticipants.mockReturnValue([...participants]);
      rerender();
      setCamera(1, false);
      advanceTime(1000);
      setCamera(1, true);
      expect(result.current.currentSpeakerId).toBe(participants[0].identity);
      expect(result.current.orderedParticipants.map(({ id }) => id)).toEqual([
        participants[1].id,
        participants[2].id,
        participants[0].id,
      ]);
    });

    it.each([false, true])(
      'ignores short noise and promotes speech only after the threshold (unbounded: %s)',
      (unbounded) => {
        const { result, participants, setSpeaker } = setupOrdering(10, CinemaViewSortOrder.ActivityFirst, unbounded);
        advanceTime(1000);
        setSpeaker(0);
        const initialOrder = result.current.orderedParticipants.map((participant) => participant.id);

        advanceTime(1000);
        setSpeaker(9);
        advanceTime(DEFAULT_THRESHOLD_MS / 3);
        expect(result.current.currentSpeakerId).toBe(participants[0].identity);
        expect(result.current.orderedParticipants.map((participant) => participant.id)).toEqual(initialOrder);
        expect(
          result.current.cinemaViewParticipants.find((participant) => participant.id === participants[9].id)
        ).toHaveProperty('lastSpokeAt', undefined);

        setSpeaker(0);
        advanceTime(DEFAULT_THRESHOLD_MS);
        expect(result.current.orderedParticipants.map((participant) => participant.id)).toEqual(initialOrder);

        advanceTime(1000);
        setSpeaker(9);
        advanceTime(DEFAULT_THRESHOLD_MS - 1);
        expect(result.current.orderedParticipants.map((participant) => participant.id)).toEqual(initialOrder);

        advanceTime(1);
        expect(result.current.currentSpeakerId).toBe(participants[9].identity);
        const expectedOrder = unbounded
          ? [participants[9].id, ...initialOrder.slice(0, 9)]
          : [initialOrder[0], participants[9].id, ...initialOrder.slice(2, 9), initialOrder[1]];
        expect(result.current.orderedParticipants.map((participant) => participant.id)).toEqual(expectedOrder);
        expect(result.current.pageParticipants.map((participant) => participant.id)).toEqual(expectedOrder.slice(0, 9));
        expect(result.current.orderedParticipants).toHaveLength(10);
      }
    );

    it('keeps qualified history when a previous speaker makes a new short noise', () => {
      const { result, participants, setSpeaker } = setupOrdering(3);
      advanceTime(1000);
      setSpeaker(2);
      advanceTime(DEFAULT_THRESHOLD_MS);
      const qualifiedAt = result.current.pageParticipants.find(
        (participant) => participant.id === participants[2].id
      )?.lastSpokeAt;
      expect(qualifiedAt).toEqual(participants[2].lastSpokeAt);
      const initialOrder = result.current.pageParticipants.map((participant) => participant.id);

      advanceTime(1000);
      setSpeaker(1);
      advanceTime(DEFAULT_THRESHOLD_MS);
      expect(result.current.currentSpeakerId).toBe(participants[1].identity);
      expect(result.current.pageParticipants.map((participant) => participant.id)).toEqual(initialOrder);

      advanceTime(1000);
      setSpeaker(2);
      advanceTime(DEFAULT_THRESHOLD_MS / 3);
      expect(result.current.currentSpeakerId).toBe(participants[1].identity);
      expect(result.current.pageParticipants.map((participant) => participant.id)).toEqual(initialOrder);
      expect(
        result.current.pageParticipants.find((participant) => participant.id === participants[2].id)
      ).toHaveProperty('lastSpokeAt', qualifiedAt);
    });

    it('keeps visible tiles stable through camera toggles and qualified speech', () => {
      const { result, participants, setSpeaker, setCamera, rerender } = setupOrdering(5);
      const initialOrder = result.current.pageParticipants.map((participant) => participant.id);
      for (const index of range(5).reverse()) {
        advanceTime(1000);
        setSpeaker(index);
        advanceTime(DEFAULT_THRESHOLD_MS);
      }
      expect(result.current.pageParticipants.map((participant) => participant.id)).toEqual(initialOrder);

      advanceTime(1000);
      setCamera(4, true);
      expect(result.current.pageParticipants.map((participant) => participant.id)).toEqual(initialOrder);

      advanceTime(1000);
      setSpeaker(1);
      advanceTime(DEFAULT_THRESHOLD_MS);
      expect(result.current.currentSpeakerId).toBe(participants[1].identity);
      expect(result.current.pageParticipants.map((participant) => participant.id)).toEqual(initialOrder);

      advanceTime(5000);
      rerender();
      expect(result.current.pageParticipants.map((participant) => participant.id)).toEqual(initialOrder);

      setCamera(4, false);
      expect(result.current.pageParticipants.map((participant) => participant.id)).toEqual(initialOrder);
      advanceTime(1000);
      setCamera(4, true);
      expect(result.current.pageParticipants.map((participant) => participant.id)).toEqual(initialOrder);
    });

    it('follows live camera updates in VideoFirst without activity reconciliation', () => {
      const { result, participants, setCamera } = setupOrdering(5, CinemaViewSortOrder.VideoFirst);
      setCamera(4, true);
      expect(result.current.pageParticipants[0].id).toBe(participants[4].id);

      setCamera(4, false);
      expect(result.current.pageParticipants.map((participant) => participant.id)).toEqual(
        participants.map((participant) => participant.id)
      );
    });

    it('uses camera-first order when selecting Activity despite more recent speech', () => {
      const { result, participants, store, setSpeaker, setCamera } = setupOrdering(5, CinemaViewSortOrder.VideoFirst);
      setCamera(4, true);
      advanceTime(1000);
      setSpeaker(1);
      advanceTime(DEFAULT_THRESHOLD_MS);

      act(() => {
        store.dispatch(updatedCinemaViewSortOrder(CinemaViewSortOrder.ActivityFirst));
      });

      expect(result.current.currentSpeakerId).toBe(participants[1].identity);
      expect(result.current.pageParticipants.map((participant) => participant.id)).toEqual([
        participants[4].id,
        ...participants.slice(0, 4).map((participant) => participant.id),
      ]);
    });

    it('defers activity reordering while browsing page 2 until returning to page 1', () => {
      const { result, participants, store, setCamera } = setupOrdering(10);
      act(() => {
        store.dispatch(setPaginationPage(2));
      });
      const initialOrder = result.current.orderedParticipants.map((participant) => participant.id);
      advanceTime(1000);
      setCamera(9, true);
      expect(result.current.orderedParticipants.map((participant) => participant.id)).toEqual(initialOrder);
      expect(result.current.pageParticipants.map((participant) => participant.id)).toEqual([participants[9].id]);

      act(() => {
        store.dispatch(setPaginationPage(1));
      });
      expect(result.current.orderedParticipants.map((participant) => participant.id)).toEqual([
        participants[9].id,
        ...initialOrder.slice(1, 9),
        initialOrder[0],
      ]);
    });
  });
});
