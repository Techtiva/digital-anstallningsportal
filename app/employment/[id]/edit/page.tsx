'use client';

import { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';

export default function EditEmploymentCasePage() {
  const params = useParams();
  const router = useRouter();
  const caseId = params.id as string;

  useEffect(() => {
    // Redirect to step 1 with case ID
    router.replace(`/employment/${caseId}/edit/step1`);
  }, [caseId, router]);

  return null;
}
