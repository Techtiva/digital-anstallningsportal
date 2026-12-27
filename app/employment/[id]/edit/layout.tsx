import { EmploymentFormProvider } from '@/contexts/EmploymentFormContext';

export default function EditLayout({ children }: { children: React.ReactNode }) {
  return <EmploymentFormProvider>{children}</EmploymentFormProvider>;
}
