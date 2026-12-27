import { redirect } from 'next/navigation';

// Första sidan i Systeminställningar
export default function SystemSettingsIndex() {
  redirect('/admin/system/login');
}
