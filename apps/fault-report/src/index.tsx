import { useState } from 'react';
import { useApp, useAppT, useCurrentUser, useSettings } from '@zikim/sdk';
import { Page, PageHeader, Tabs } from '@zikim/ui';
import { Manage, NewReportsNotice } from './Manage';
import { MyReports, UpdatesNotice } from './MyReports';
import { ReportForm } from './ReportForm';
import { Tutorial } from './Tutorial';

type Screen = 'report' | 'mine' | 'manage';

/** Residents report something broken and follow it; the app's managers take care of the reports. */
export default function FaultReportApp() {
  const { t } = useAppT();
  const { manifest } = useApp();
  const { locale } = useSettings();
  const isManager = useCurrentUser()?.isAppAdmin === true;
  const [screen, setScreen] = useState<Screen>('report');
  const screens: Screen[] = isManager ? ['report', 'mine', 'manage'] : ['report', 'mine'];

  return (
    <Page>
      <PageHeader title={manifest.name[locale]} description={manifest.description[locale]} />
      <Tutorial isManager={isManager} />
      {isManager && screen !== 'manage' && <NewReportsNotice onOpen={() => setScreen('manage')} />}
      {screen !== 'mine' && <UpdatesNotice onOpen={() => setScreen('mine')} />}
      <Tabs
        value={screen}
        keepMounted={false}
        onChange={(value) => setScreen(screens.find((s) => s === value) ?? 'report')}
      >
        <Tabs.List mb="lg">
          {screens.map((s) => (
            <Tabs.Tab key={s} value={s} mih={48} fz="md">
              {t(`tabs.${s}`)}
            </Tabs.Tab>
          ))}
        </Tabs.List>
        <Tabs.Panel value="report">
          <ReportForm onShowMine={() => setScreen('mine')} />
        </Tabs.Panel>
        <Tabs.Panel value="mine">
          <MyReports onReport={() => setScreen('report')} />
        </Tabs.Panel>
        {isManager && (
          <Tabs.Panel value="manage">
            <Manage />
          </Tabs.Panel>
        )}
      </Tabs>
    </Page>
  );
}
