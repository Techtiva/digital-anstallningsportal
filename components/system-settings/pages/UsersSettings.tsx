'use client';

import { useCallback, useEffect, useState } from 'react';
import { Edit as EditIcon, Key as KeyIcon, PersonAdd as PersonAddIcon } from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  MenuItem,
  Paper,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
} from '@mui/material';
import { formatDate } from '@/lib/format-date';
import type { UserRole } from '@/types/next-auth';

interface User {
  id: string;
  email: string;
  name: string | null;
  role: UserRole;
  roleSource: 'groups' | 'manual';
  source: 'idp' | 'ldap' | 'scim' | 'local';
  hasPassword: boolean;
  disabled: boolean;
  disabledBySync: boolean;
  missingSince: string | null;
  /** Maskerat (ÅÅÅÅMMDD-XXXX), eller null om inget är sparat */
  personalNumber: string | null;
}

const roles: UserRole[] = ['SystemAdmin', 'HR', 'Chef', 'Administrator', 'Medarbetare'];
const sourceLabels = { idp: 'Inloggning', ldap: 'LDAP', scim: 'SCIM', local: 'Lokalt konto' };
const emptyNewUser = { name: '', email: '', role: 'Chef' as UserRole, password: '' };

function passwordHint(u: User): string {
  if (u.source === 'local') return u.hasPassword ? 'Byt lösenord' : 'Sätt lösenord';
  return u.hasPassword ? 'Byt testlösenord' : 'Sätt testlösenord (bara testläge)';
}

function activeHint(self: boolean, u: User): string {
  if (self) return 'Du kan inte inaktivera dig själv';
  return u.disabledBySync ? 'Inaktiverad av katalogsynk' : '';
}

export default function UsersSettingsPage() {
  const [users, setUsers] = useState<User[] | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  // Testläge: lokala konton kan skapas här
  const [localAccounts, setLocalAccounts] = useState(false);
  // Testläge: lösenord kan sättas på alla konton, även från katalogen
  const [testPasswords, setTestPasswords] = useState(false);
  const [newUser, setNewUser] = useState<typeof emptyNewUser | null>(null);
  const [newUserError, setNewUserError] = useState<string | null>(null);
  const [passwordFor, setPasswordFor] = useState<User | null>(null);
  const [password, setPassword] = useState('');
  const [pnrFor, setPnrFor] = useState<User | null>(null);
  const [pnr, setPnr] = useState('');

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/system/users');
    const data = await res.json();
    if (res.ok) {
      setUsers(data.users);
      setCurrentUserId(data.currentUserId);
      setLocalAccounts(Boolean(data.localAccounts));
      setTestPasswords(Boolean(data.testPasswords));
    } else setMessage({ type: 'error', text: data.error ?? 'Kunde inte läsa användare' });
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const update = async (
    user: User,
    change: {
      role?: string;
      roleSource?: string;
      disabled?: boolean;
      password?: string;
      personalNumber?: string | null;
    }
  ) => {
    setMessage(null);
    const res = await fetch(`/api/admin/system/users/${encodeURIComponent(user.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(change),
    });
    const data = await res.json();
    setMessage(
      res.ok
        ? { type: 'success', text: `${user.email}: ${data.message}` }
        : { type: 'error', text: data.error }
    );
    await load();
  };

  const createUser = async () => {
    if (!newUser) return;
    setNewUserError(null);
    const res = await fetch('/api/admin/system/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newUser),
    });
    const data = await res.json();
    if (!res.ok) {
      setNewUserError(data.error ?? 'Kunde inte skapa användaren');
      return;
    }
    setMessage({ type: 'success', text: `${newUser.email}: ${data.message}` });
    setNewUser(null);
    await load();
  };

  const savePassword = async () => {
    if (!passwordFor) return;
    await update(passwordFor, { password });
    setPasswordFor(null);
    setPassword('');
  };

  const savePnr = async () => {
    if (!pnrFor) return;
    await update(pnrFor, { personalNumber: pnr.trim() || null });
    setPnrFor(null);
    setPnr('');
  };

  const shown = (users ?? []).filter((u) =>
    `${u.name ?? ''} ${u.email} ${u.role}`.toLowerCase().includes(filter.toLowerCase())
  );

  return (
    <Box>
      <Typography variant="h5" sx={{ fontWeight: 600, mb: 0.5 }}>
        Användare
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        En roll som ändras här blir manuell och skrivs inte över av grupper. Välj &quot;Från
        grupper&quot; för att låta gruppmappningen styra igen. Inaktiverade konton kan inte logga
        in. Personnummer krävs för att signera ärenden med BankID; för konton från LDAP eller SCIM
        synkas det från katalogen.
      </Typography>

      {message && (
        <Alert severity={message.type} sx={{ mb: 2 }} onClose={() => setMessage(null)}>
          {message.text}
        </Alert>
      )}

      {!users ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress />
        </Box>
      ) : (
        <>
          <Box sx={{ display: 'flex', gap: 2, mb: 2, alignItems: 'center', flexWrap: 'wrap' }}>
            <TextField
              label="Sök"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              size="small"
              sx={{ minWidth: 320 }}
            />
            {localAccounts && (
              <Button
                variant="contained"
                startIcon={<PersonAddIcon />}
                onClick={() => {
                  setNewUserError(null);
                  setNewUser(emptyNewUser);
                }}
              >
                Ny användare
              </Button>
            )}
          </Box>
          {localAccounts && (
            <Alert severity="info" sx={{ mb: 2 }}>
              Testläge: användare som skapas här loggar in med e-post och lösenord. Konton från
              användarkatalogen eller inloggning kan få ett testlösenord via nyckelknappen; det tas bort
              när tjänsten byter till produktion.
            </Alert>
          )}
          <TableContainer component={Paper} variant="outlined">
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Användare</TableCell>
                  <TableCell>Roll</TableCell>
                  <TableCell>Rollen styrs av</TableCell>
                  <TableCell>Källa</TableCell>
                  <TableCell>Personnummer</TableCell>
                  <TableCell>Aktiv</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {shown.map((u) => {
                  const self = u.id === currentUserId;
                  return (
                    <TableRow key={u.id} sx={{ opacity: u.disabled ? 0.6 : 1 }}>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 500 }}>
                          {u.name ?? '–'}{' '}
                          {self && <Chip size="small" label="Du" sx={{ ml: 0.5 }} />}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {u.email}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <TextField
                          select
                          size="small"
                          value={u.role}
                          disabled={self}
                          onChange={(e) => void update(u, { role: e.target.value })}
                          sx={{ minWidth: 160 }}
                        >
                          {roles.map((r) => (
                            <MenuItem key={r} value={r}>
                              {r}
                            </MenuItem>
                          ))}
                        </TextField>
                      </TableCell>
                      <TableCell>
                        <TextField
                          select
                          size="small"
                          value={u.roleSource}
                          disabled={self}
                          onChange={(e) => void update(u, { roleSource: e.target.value })}
                          sx={{ minWidth: 150 }}
                        >
                          <MenuItem value="groups">Från grupper</MenuItem>
                          <MenuItem value="manual">Manuellt</MenuItem>
                        </TextField>
                      </TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          variant="outlined"
                          label={sourceLabels[u.source] ?? u.source}
                        />
                        {((localAccounts && u.source === 'local') || testPasswords) && (
                          <Tooltip title={passwordHint(u)}>
                            <IconButton
                              size="small"
                              onClick={() => setPasswordFor(u)}
                              aria-label={`Lösenord för ${u.email}`}
                            >
                              <KeyIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                        {u.source !== 'local' && u.hasPassword && testPasswords && (
                          <Chip size="small" label="Testlösenord" sx={{ ml: 0.5 }} />
                        )}
                        {u.missingSince && (
                          <Tooltip
                            title={`Saknas i katalogen sedan ${formatDate(u.missingSince)}`}
                          >
                            <Chip size="small" color="warning" label="Saknas" sx={{ ml: 0.5 }} />
                          </Tooltip>
                        )}
                      </TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>
                        <Typography
                          variant="body2"
                          component="span"
                          color={u.personalNumber ? 'text.primary' : 'text.secondary'}
                        >
                          {u.personalNumber ?? 'Saknas'}
                        </Typography>
                        {u.source !== 'ldap' && u.source !== 'scim' && (
                          <Tooltip title="Ange personnummer">
                            <IconButton
                              size="small"
                              onClick={() => {
                                setPnr('');
                                setPnrFor(u);
                              }}
                              aria-label={`Personnummer för ${u.email}`}
                            >
                              <EditIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                      </TableCell>
                      <TableCell>
                        <Tooltip title={activeHint(self, u)}>
                          <span>
                            <Switch
                              checked={!u.disabled}
                              disabled={self}
                              onChange={(e) => void update(u, { disabled: !e.target.checked })}
                            />
                          </span>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </>
      )}

      <Dialog open={Boolean(newUser)} onClose={() => setNewUser(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Ny användare</DialogTitle>
        {newUser && (
          <DialogContent sx={{ display: 'grid', gap: 2, pt: '8px !important' }}>
            <TextField
              label="Namn"
              value={newUser.name}
              onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
              autoFocus
            />
            <TextField
              label="E-post (inloggning)"
              type="email"
              value={newUser.email}
              onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
            />
            <TextField
              select
              label="Roll"
              value={newUser.role}
              onChange={(e) => setNewUser({ ...newUser, role: e.target.value as UserRole })}
            >
              {roles.map((r) => (
                <MenuItem key={r} value={r}>
                  {r}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Lösenord"
              type="password"
              value={newUser.password}
              onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
              helperText="Minst 12 tecken"
              autoComplete="new-password"
            />
            {newUserError && <Alert severity="error">{newUserError}</Alert>}
          </DialogContent>
        )}
        <DialogActions>
          <Button onClick={() => setNewUser(null)}>Avbryt</Button>
          <Button variant="contained" onClick={() => void createUser()}>
            Skapa
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={Boolean(passwordFor)}
        onClose={() => setPasswordFor(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Lösenord för {passwordFor?.email}</DialogTitle>
        <DialogContent sx={{ pt: '8px !important' }}>
          <TextField
            label="Nytt lösenord"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            helperText="Minst 12 tecken"
            autoComplete="new-password"
            fullWidth
            autoFocus
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPasswordFor(null)}>Avbryt</Button>
          <Button variant="contained" onClick={() => void savePassword()}>
            Spara
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(pnrFor)} onClose={() => setPnrFor(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Personnummer för {pnrFor?.email}</DialogTitle>
        <DialogContent sx={{ pt: '8px !important' }}>
          <TextField
            label="Personnummer"
            value={pnr}
            onChange={(e) => setPnr(e.target.value)}
            placeholder="ÅÅÅÅMMDDNNNN"
            helperText={
              pnrFor?.personalNumber
                ? `Sparat: ${pnrFor.personalNumber}. Lämna tomt och spara för att ta bort.`
                : 'Används när personen signerar ärenden med BankID'
            }
            slotProps={{ inputLabel: { shrink: true } }}
            fullWidth
            autoFocus
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPnrFor(null)}>Avbryt</Button>
          <Button variant="contained" onClick={() => void savePnr()}>
            Spara
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
