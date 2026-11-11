// SPDX-FileCopyrightText: OpenTalk GmbH <mail@opentalk.eu>
//
// SPDX-License-Identifier: EUPL-1.2
import { Button, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';

import LobbyAccessDeniedLayout from './LobbyAccessDeniedLayout';

interface LobbyAccessDeniedNotInvitedProps {
  displayName?: string;
  onSignOut: () => void;
}

const LobbyAccessDeniedNotInvited = ({ displayName, onSignOut }: LobbyAccessDeniedNotInvitedProps) => {
  const { t } = useTranslation();

  return (
    <LobbyAccessDeniedLayout heading={t('lobby-no-access-heading')} subtext={t('lobby-no-access-subtext')}>
      {displayName && <Typography variant="body2">{t('lobby-signed-in-as', { name: displayName })}</Typography>}
      <Button variant="outlined" color="secondary" onClick={onSignOut}>
        {t('lobby-sign-out')}
      </Button>
    </LobbyAccessDeniedLayout>
  );
};

export default LobbyAccessDeniedNotInvited;
