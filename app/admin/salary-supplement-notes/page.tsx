'use client';
import ReferenceDataPage from '@/components/admin/ReferenceDataPage';
import { NoteAdd as NoteAddIcon } from '@mui/icons-material';

export default function AdminSalarySupplementNotesPage() {
  return (
    <ReferenceDataPage
      title="Lönetillägg"
      description="Hantera löneanteckningskoder för lönetillägg"
      icon={<NoteAddIcon sx={{ fontSize: 36 }} />}
      apiBase="/api/admin/salary-supplement-notes"
      itemsKey="salarySupplementNotes"
      nameLabel="Lönetillägg"
    />
  );
}
