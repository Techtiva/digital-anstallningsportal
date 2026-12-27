'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle as CheckCircleIcon,
  ContentCopy as CopyIcon,
  Link as LinkIcon,
} from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  Chip,
  IconButton,
  Paper,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import BankIdSignDialog, { type BankIdCompletion } from '@/components/bankid/BankIdSignDialog';
import { formatDateTime } from '@/lib/format-date';
import type { Signature } from '@/types/case-detail';
import ManagerSigners, { type CaseSignersResponse } from './ManagerSigners';

interface CaseSigningPanelProps {
  caseId: string;
  /** Ärendet går att signera (pågående) */
  signable: boolean;
  signatures: Signature[];
  /** Anropas när en signatur sparats, så att sidan kan hämta om ärendet */
  onSigned: () => void;
}

/**
 * Signering av ärendet med BankID: först chefen, sedan arbetstagaren via en personlig länk.
 */
const signatureLabels: Record<string, string> = { manager: 'Chef', employee: 'Arbetstagare' };

function SignatureList({ signatures }: { signatures: Signature[] }) {
  if (signatures.length === 0) return null;
  return (
    <Paper variant="outlined" sx={{ p: 2, mb: 3 }}>
      <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>
        Signaturer
      </Typography>
      {signatures.map((sig) => (
        <Box
          key={sig.id}
          sx={{ display: 'flex', gap: 1.5, alignItems: 'center', flexWrap: 'wrap', py: 0.5 }}
        >
          <CheckCircleIcon color="success" fontSize="small" />
          <Typography variant="body2" sx={{ fontWeight: 500 }}>
            {signatureLabels[sig.signature_type] ?? sig.signature_type}: {sig.user_name}
            {sig.personal_number_masked ? ` (${sig.personal_number_masked})` : ''}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {formatDateTime(sig.signed_at)}
          </Typography>
          <Chip
            size="small"
            variant="outlined"
            color={sig.signing_method === 'bankid' ? 'primary' : 'default'}
            label={sig.signing_method === 'bankid' ? 'BankID' : 'Utan e-legitimation'}
          />
        </Box>
      ))}
    </Paper>
  );
}

export default function CaseSigningPanel({
  caseId,
  signable,
  signatures,
  onSigned,
}: CaseSigningPanelProps) {
  // Vem som får signera; avgörs av servern (utsedd chef eller andra chef)
  const [signers, setSigners] = useState<CaseSignersResponse | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadSigners = useCallback(async () => {
    const res = await fetch(`/api/cases/${caseId}/signers`);
    if (res.ok) setSigners((await res.json()) as CaseSignersResponse);
  }, [caseId]);

  useEffect(() => {
    void loadSigners();
  }, [loadSigners, signatures.length]);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [employeeSignUrl, setEmployeeSignUrl] = useState<string | null>(null);
  const [emailedTo, setEmailedTo] = useState<string | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const managerSigned = signatures.some((s) => s.signature_type === 'manager');
  const employeeSigned = signatures.some((s) => s.signature_type === 'employee');

  const signaturesList = <SignatureList signatures={signatures} />;
  if (!signers || employeeSigned) return signaturesList;

  const list = (
    <>
      {signaturesList}
      {notice && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}
      {(signable || signers.managerSigned) && (
        <ManagerSigners
          caseId={caseId}
          signers={signers}
          onChanged={(message) => {
            setNotice(message);
            void loadSigners();
          }}
        />
      )}
    </>
  );

  const handleComplete = (result: BankIdCompletion) => {
    setDialogOpen(false);
    if (result.employeeSignUrl) setEmployeeSignUrl(result.employeeSignUrl);
    setEmailedTo(result.emailedTo ?? null);
    onSigned();
  };

  const renewLink = async () => {
    setLinkError(null);
    const res = await fetch(`/api/cases/${caseId}/sign/employee-link`, { method: 'POST' });
    const data = await res.json();
    if (res.ok) {
      setEmployeeSignUrl(data.employeeSignUrl);
      setEmailedTo(data.emailedTo ?? null);
    } else setLinkError(data.error ?? 'Kunde inte skapa länk');
  };

  const copyLink = async () => {
    if (!employeeSignUrl) return;
    await navigator.clipboard.writeText(employeeSignUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!managerSigned) {
    if (!signable || !signers.canSign) return list;
    if (signers.missingPersonalNumber) {
      return (
        <>
          {list}
          <Alert severity="warning" sx={{ mb: 3 }}>
            Ärendet väntar på din signatur, men ditt personnummer saknas och du kan därför inte signera
            med BankID. Personnumret synkas från användarkatalogen; kontakta en systemadministratör,
            eller låt en andra chef signera.
          </Alert>
        </>
      );
    }
    return (
      <>
        {list}
        <Alert
          severity="info"
          sx={{ mb: 3 }}
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => setDialogOpen(true)}
              startIcon={<CheckCircleIcon />}
            >
              Signera med BankID
            </Button>
          }
        >
          Detta ärende väntar på din signatur
        </Alert>
        <BankIdSignDialog
          open={dialogOpen}
          title={`Signera anställningsärende #${caseId}`}
          startUrl={`/api/cases/${caseId}/sign/bankid`}
          orderUrl={`/api/cases/${caseId}/sign/bankid`}
          onComplete={handleComplete}
          onClose={() => setDialogOpen(false)}
        />
      </>
    );
  }

  // Chefen har signerat: arbetstagaren signerar via sin personliga länk
  if (!signers.canManageLink) return list;
  return (
    <>
      {list}
      <Alert severity="success" icon={<LinkIcon />} sx={{ mb: 3 }}>
        <Typography variant="body2" sx={{ mb: employeeSignUrl ? 1.5 : 0 }}>
          Chefen har signerat. Ärendet väntar på arbetstagarens signatur med BankID.
          {emailedTo && ` Länken har skickats till ${emailedTo}.`}
          {!employeeSignUrl &&
            ' Länken visas bara en gång när den skapas; skapa en ny om den behövs.'}
        </Typography>
        {employeeSignUrl ? (
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
            <TextField
              value={employeeSignUrl}
              size="small"
              fullWidth
              label="Skicka länken till arbetstagaren"
              slotProps={{ input: { readOnly: true } }}
              onFocus={(e) => e.target.select()}
            />
            <Tooltip title={copied ? 'Kopierad!' : 'Kopiera länk'}>
              <IconButton onClick={() => void copyLink()} color="primary" aria-label="Kopiera länk">
                <CopyIcon />
              </IconButton>
            </Tooltip>
          </Box>
        ) : (
          <Button size="small" variant="outlined" onClick={() => void renewLink()} sx={{ mt: 1 }}>
            Skapa ny länk till arbetstagaren
          </Button>
        )}
        {linkError && (
          <Typography variant="body2" color="error" sx={{ mt: 1 }}>
            {linkError}
          </Typography>
        )}
      </Alert>
    </>
  );
}
