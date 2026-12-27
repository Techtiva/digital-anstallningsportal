import { EmploymentFormProvider } from '@/contexts/EmploymentFormContext';

export default function EmploymentNewLayout({ children }: { children: React.ReactNode }) {
  return <EmploymentFormProvider>{children}</EmploymentFormProvider>;
}
