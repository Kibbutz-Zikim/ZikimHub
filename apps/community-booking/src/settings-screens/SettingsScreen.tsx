import { useAppT } from '@zikim/sdk';
import { PageHeader, Stack } from '@zikim/ui';
import type { ServiceRecord } from '../data';
import type { ScreenProps } from '../index';
import { isolate } from '../parts';
import type { SettingsPart } from '../view';
import { BookingSettings } from './BookingSettings';
import { Closures } from './Closures';
import { HoursSettings } from './HoursSettings';
import { InfoSettings } from './InfoSettings';

export type SettingsProps = Pick<ScreenProps, 'context'> & {
  service: ServiceRecord;
  onChanged: () => void;
};

const FORMS = {
  info: InfoSettings,
  hours: HoursSettings,
  booking: BookingSettings,
  closures: Closures,
};

/** For the service's manager only; `Screen` checks before opening it, and every save checks again. */
export function SettingsScreen({
  part,
  onBack,
  context,
  service,
  onChanged,
}: ScreenProps & SettingsProps & { part: SettingsPart }) {
  const { t } = useAppT();
  const Form = FORMS[part];
  return (
    <Stack gap="xl">
      <PageHeader
        title={t(`settings.parts.${part}.title`)}
        description={`${service.data.icon} ${isolate(service.data.name)}`}
        onBack={onBack}
      />
      <Form {...{ context, service, onChanged }} />
    </Stack>
  );
}
