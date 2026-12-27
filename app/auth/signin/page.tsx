import { redirect } from 'next/navigation';
import { getSignInMethods } from '@/lib/auth';
import { getSetupState } from '@/lib/setup/state';
import SignInForm from './SignInForm';

// Inloggningsmetoderna läses från systeminställningarna vid varje visning
export const dynamic = 'force-dynamic';

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const setup = await getSetupState();
  // Ny installation: guiden skapar först en administratör
  if (!setup.completed) redirect('/setup');

  const { error } = await searchParams;
  return (
    <SignInForm methods={await getSignInMethods()} localLogin={setup.localLogin} error={error} />
  );
}
