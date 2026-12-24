import { useState } from 'react';
import { useCurrentUser } from '@zikim/sdk';
import { Admin } from './Admin';
import { Ask } from './Ask';
import { Home } from './Home';
import { VolunteerForm } from './VolunteerForm';
import { useHelp } from './useHelp';

type View = 'home' | 'ask' | 'volunteer' | 'admin' | 'askForSomeone';
export type Notice =
  | 'sent'
  | 'taken'
  | 'tooLate'
  | 'finished'
  | 'closed'
  | 'thanked'
  | 'backup'
  | 'gaveBack'
  | 'gaveToBackup'
  | 'gaveBackLate'
  | 'confirmed'
  | 'justTaken'
  | 'volunteerSaved'
  | 'volunteerRemoved'
  | 'reopened'
  | 'topicAdded';

/** Residents ask for help; volunteers see the requests that suit them and take one. */
export default function MutualHelpApp() {
  const help = useHelp();
  const me = useCurrentUser();
  const [view, setView] = useState<View>('home');
  const [notice, setNotice] = useState<Notice | null>(null);

  const go = (next: View, news: Notice | null = null) => {
    setNotice(news);
    setView(next);
  };

  if (view === 'ask') return <Ask help={help} onDone={(n) => go('home', n)} />;
  if (view === 'volunteer') return <VolunteerForm help={help} onDone={(n) => go('home', n)} />;
  if (me?.isAppAdmin && view === 'askForSomeone') {
    return <Ask help={help} onBehalf onDone={(n) => go('admin', n)} />;
  }
  if (me?.isAppAdmin && view === 'admin') {
    return (
      <Admin
        help={help}
        notice={notice}
        onNotice={setNotice}
        onAsk={() => go('askForSomeone')}
        onBack={() => go('home')}
      />
    );
  }
  return <Home help={help} notice={notice} onNotice={setNotice} onOpen={go} />;
}
