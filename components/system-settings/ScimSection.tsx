'use client';

import { useEffect, useState } from 'react';
import { ContentCopy as CopyIcon, Key as KeyIcon } from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  IconButton,
  MenuItem,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { useConfirm } from '@/components/common';
import type { DirectorySettings } from '@/lib/settings/schema';
import { SettingsSection } from './SettingsPage';

interface TokenInfo {
  hint: string;
  createdAt: string;
  createdBy: string;
}

/** SCIM-delen av Användarkatalog: bas-URL, token och vad DELETE gör */
export default function ScimSection({
  value,
  set,
}: {
  value: DirectorySettings;
  set: (path: string, value: unknown) => void;
}) {
  const [baseUrl, setBaseUrl] = useState('');
  const [token, setToken] = useState<TokenInfo | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const confirm = useConfirm();

  useEffect(() => {
    fetch('/api/admin/system/scim/token')
      .then(async (res) => {
        const data = await res.json();
        setBaseUrl(data.baseUrl);
        setToken(data.token);
      })
      .catch(() => setError('Kunde inte läsa SCIM-token'));
  }, []);

  const createToken = async () => {
    if (
      token &&
      !(await confirm({
        title: 'Skapa ny token?',
        message: 'Den nuvarande token slutar gälla direkt. SCIM-anrop med den gamla token nekas.',
        confirmLabel: 'Skapa ny token',
        confirmColor: 'warning',
      }))
    )
      return;
    const res = await fetch('/api/admin/system/scim/token', { method: 'POST' });
    const data = await res.json();
    if (res.ok) {
      setSecret(data.secret);
      setToken(data.token);
    } else setError(data.error ?? 'Kunde inte skapa token');
  };

  const revoke = async () => {
    const ok = await confirm({
      title: 'Återkalla token?',
      message: 'SCIM-anrop nekas tills en ny token skapas.',
      confirmLabel: 'Återkalla',
      confirmColor: 'error',
    });
    if (!ok) return;
    await fetch('/api/admin/system/scim/token', { method: 'DELETE' });
    setToken(null);
    setSecret(null);
  };

  return (
    <SettingsSection title="SCIM 2.0">
      <Typography variant="body2" color="text.secondary">
        Ange bas-URL och token som &quot;Tenant URL&quot; och &quot;Secret Token&quot; i Entra ID:s
        provisionering (Företagsprogram &gt; Etablering). Grupper som provisioneras kan mappas till
        roller under Roller &amp; grupper.
      </Typography>
      <TextField
        label="Bas-URL (Tenant URL)"
        value={baseUrl}
        slotProps={{ input: { readOnly: true } }}
        fullWidth
      />

      {secret && (
        <Alert severity="warning">
          <Typography variant="body2" sx={{ mb: 1 }}>
            Kopiera token nu – den visas bara en gång.
          </Typography>
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
            <TextField
              value={secret}
              size="small"
              fullWidth
              slotProps={{ input: { readOnly: true } }}
              onFocus={(e) => e.target.select()}
            />
            <Tooltip title="Kopiera">
              <IconButton
                onClick={() => void navigator.clipboard.writeText(secret)}
                aria-label="Kopiera token"
              >
                <CopyIcon />
              </IconButton>
            </Tooltip>
          </Box>
        </Alert>
      )}

      <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
        <Typography variant="body2">
          {token
            ? `Token ${token.hint} skapad ${new Date(token.createdAt).toLocaleString('sv-SE')} av ${token.createdBy}`
            : 'Ingen token skapad'}
        </Typography>
        <Button variant="outlined" startIcon={<KeyIcon />} onClick={() => void createToken()}>
          {token ? 'Skapa ny token' : 'Skapa token'}
        </Button>
        {token && (
          <Button color="error" onClick={() => void revoke()}>
            Återkalla
          </Button>
        )}
      </Box>
      {error && <Alert severity="error">{error}</Alert>}

      <TextField
        label="Attribut för personnummer"
        value={value.scim.personalNumberAttr}
        onChange={(e) => set('scim.personalNumberAttr', e.target.value)}
        placeholder="urn:ietf:params:scim:schemas:extension:enterprise:2.0:User:employeeNumber"
        helperText="Krävs för att chefer ska kunna signera med BankID. Mappa personnumret till detta attribut i identitetsleverantörens provisionering; tomt: synkas inte"
        slotProps={{ inputLabel: { shrink: true } }}
        fullWidth
      />

      <TextField
        select
        label="När ett konto tas bort via SCIM"
        value={value.scim.deprovision}
        onChange={(e) => set('scim.deprovision', e.target.value)}
        helperText="Konton med historik (ärenden m.m.) inaktiveras alltid i stället för att tas bort"
      >
        <MenuItem value="disable">Inaktivera (rekommenderas)</MenuItem>
        <MenuItem value="delete">Ta bort</MenuItem>
      </TextField>
    </SettingsSection>
  );
}
