'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function NewEmployment() {
  const router = useRouter();

  useEffect(() => {
    // Redirect to step 1
    router.replace('/employment/new/step1');
  }, [router]);

  return null;
}
