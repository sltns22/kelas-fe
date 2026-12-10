import { useState } from 'react';
import { PageHeader } from '../../components/feedback';
import { Tabs } from '../../components/Tabs';
import { AssignmentsTab } from './AssignmentsTab';
import { ClassesTab } from './ClassesTab';
import { ImportTab } from './ImportTab';
import { StudentsTab } from './StudentsTab';
import { UsersTab } from './UsersTab';

const TABS = [
  { id: 'kelas', label: 'Kelas' },
  { id: 'siswa', label: 'Siswa dan wali' },
  { id: 'pengguna', label: 'Pengguna' },
  { id: 'penugasan', label: 'Guru mengajar' },
  { id: 'impor', label: 'Impor siswa' },
] as const;

type TabId = (typeof TABS)[number]['id'];

export function AdminPage() {
  const [tab, setTab] = useState<TabId>('kelas');

  return (
    <>
      <PageHeader title="Kelola sekolah" />
      <Tabs tabs={TABS} active={tab} onChange={setTab} />
      {tab === 'kelas' && <ClassesTab />}
      {tab === 'siswa' && <StudentsTab />}
      {tab === 'pengguna' && <UsersTab />}
      {tab === 'penugasan' && <AssignmentsTab />}
      {tab === 'impor' && <ImportTab />}
    </>
  );
}
