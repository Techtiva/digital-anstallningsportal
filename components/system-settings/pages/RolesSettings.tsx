'use client';

import { useEffect, useState } from 'react';
import { Save as SaveIcon } from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  MenuItem,
  Paper,
  TextField,
  Typography,
} from '@mui/material';
import { useSystemSettings } from '@/components/system-settings/useSystemSettings';
import type { RolesSettings } from '@/lib/settings/schema';

interface Role {
  id: number;
  name: string;
  description: string | null;
  priority: number;
  groups: string[];
  users: number;
}

export default function RolesSettingsPage() {
  const [roles, setRoles] = useState<Role[] | null>(null);
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const defaults = useSystemSettings<RolesSettings>('roles');

  const load = (data: { roles: Role[] }) => {
    setRoles(data.roles);
    setDrafts(Object.fromEntries(data.roles.map((r) => [r.id, r.groups.join('\n')])));
  };

  useEffect(() => {
    fetch('/api/admin/system/roles')
      .then(async (res) =>
        res.ok
          ? load(await res.json())
          : setMessage({ type: 'error', text: 'Kunde inte läsa roller' })
      )
      .catch(() => setMessage({ type: 'error', text: 'Kunde inte läsa roller' }));
  }, []);

  const save = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch('/api/admin/system/roles', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roles: Object.entries(drafts).map(([id, text]) => ({
            id: Number(id),
            groups: text.split('\n'),
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ type: 'error', text: data.error ?? 'Kunde inte spara' });
        return;
      }
      load(data);
      await defaults.save();
      setMessage({ type: 'success', text: 'Roller och grupper är sparade' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box sx={{ maxWidth: 820 }}>
      <Typography variant="h5" sx={{ fontWeight: 600, mb: 0.5 }}>
        Roller & grupper
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Användare får automatiskt den roll vars grupper de är med i, från LDAP, SCIM eller
        gruppanspråken vid inloggning (Entra, SAML, OIDC). Matchar flera roller gäller den med högst
        prioritet. Konton vars roll satts manuellt under Användare påverkas inte.
      </Typography>

      {!roles ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress />
        </Box>
      ) : (
        <>
          {roles.map((role) => (
            <Paper key={role.id} variant="outlined" sx={{ p: 3, mb: 2 }}>
              <Box
                sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5, flexWrap: 'wrap' }}
              >
                <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                  {role.name}
                </Typography>
                <Chip size="small" label={`Prioritet ${role.priority}`} />
                <Chip size="small" variant="outlined" label={`${role.users} användare`} />
              </Box>
              {role.description && (
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                  {role.description}
                </Typography>
              )}
              <TextField
                label="Grupper (en per rad)"
                value={drafts[role.id] ?? ''}
                onChange={(e) => setDrafts((d) => ({ ...d, [role.id]: e.target.value }))}
                helperText="Gruppnamn, DN (cn=HR,ou=Groups,dc=example,dc=com) eller objekt-id från Entra"
                multiline
                minRows={2}
                fullWidth
              />
            </Paper>
          ))}

          {defaults.value && (
            <Paper variant="outlined" sx={{ p: 3, mb: 2 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2 }}>
                Konton utan matchande grupp
              </Typography>
              <TextField
                select
                label="Standardroll"
                value={defaults.value.defaultRole}
                onChange={(e) => defaults.set('defaultRole', e.target.value)}
                sx={{ minWidth: 280 }}
                helperText="Gäller nya konton, och konton som styrs av grupper när ingen grupp matchar"
              >
                {roles.map((r) => (
                  <MenuItem key={r.id} value={r.name}>
                    {r.name}
                  </MenuItem>
                ))}
              </TextField>
            </Paper>
          )}

          {message && (
            <Alert severity={message.type} sx={{ mt: 2 }}>
              {message.text}
            </Alert>
          )}
          <Button
            variant="contained"
            sx={{ mt: 3 }}
            startIcon={saving ? <CircularProgress size={18} /> : <SaveIcon />}
            onClick={() => void save()}
            disabled={saving}
          >
            Spara
          </Button>
        </>
      )}
    </Box>
  );
}
