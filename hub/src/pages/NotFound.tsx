import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { Page, StateMessage } from '@zikim/ui';

export function NotFound() {
  const { t } = useTranslation('hub');
  const navigate = useNavigate();
  return (
    <Page>
      <StateMessage
        icon="🧭"
        title={t('notFoundTitle')}
        action={{ label: t('goHome'), onClick: () => navigate('/') }}
      />
    </Page>
  );
}
