import { BookUser, FileUp, School, Settings, UserCog, Users } from 'lucide-react';
import { useState } from 'react';
import { Tabs } from '../../components/Tabs';
import { PageHeader } from '../../components/ui';
import { AssignmentsTab } from './AssignmentsTab';
import { ClassesTab } from './ClassesTab';
import { ImportTab } from './ImportTab';
import { StudentsTab } from './StudentsTab';
import { UsersTab } from './UsersTab';

const TABS = [
  { id: 'kelas', label: 'Kelas', icon: School },
  { id: 'siswa', label: 'Siswa dan wali', icon: Users },
  { id: 'pengguna', label: 'Pengguna', icon: UserCog },
  { id: 'penugasan', label: 'Guru mengajar', icon: BookUser },
  { id: 'impor', label: 'Impor siswa', icon: FileUp },
] as const;

type TabId = (typeof TABS)[number]['id'];

export function AdminPage() {
  const [tab, setTab] = useState<TabId>('kelas');

  return (
    <>
      <PageHeader title="Kelola sekolah" description="Atur kelas, siswa, akun pengguna, dan penugasan guru." icon={Settings} />
      <Tabs tabs={TABS} active={tab} onChange={setTab} />
      {tab === 'kelas' && <ClassesTab />}
      {tab === 'siswa' && <StudentsTab />}
      {tab === 'pengguna' && <UsersTab />}
      {tab === 'penugasan' && <AssignmentsTab />}
      {tab === 'impor' && <ImportTab />}
    </>
  );
}
