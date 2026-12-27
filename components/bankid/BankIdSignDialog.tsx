'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from '@mui/material';

/**
 * BankID-signering med animerad QR-kod (ny kod varje sekund) eller BankID-appen på samma enhet.
 * Används både av chefen på ärendesidan och av arbetstagaren på den publika signeringssidan.
 */

export interface BankIdCompletion {
  employeeSignUrl?: string;
  /** Adressen länken mejlades till, om e-post är konfigurerad */
  emailedTo?: string;
  fullySigned?: boolean;
}

interface BankIdSignDialogProps {
  open: boolean;
  title: string;
  /** POST: startar ordern; svarar { orderRef, autoStartToken, qr } */
  startUrl: string;
  /** Bas-URL för poll (GET) och avbryt (DELETE): `${orderUrl}/${orderRef}` */
  orderUrl: string;
  onComplete: (result: BankIdCompletion) => void;
  onClose: () => void;
}

interface PollResponse extends BankIdCompletion {
  status: 'pending' | 'failed' | 'complete';
  message: string;
  qr?: string;
  error?: string;
}

const POLL_MS = 1000;

export default function BankIdSignDialog({
  open,
  title,
  startUrl,
  orderUrl,
  onComplete,
  onClose,
}: BankIdSignDialogProps) {
  const [qrSvg, setQrSvg] = useState<string | null>(null);
  const [autoStartToken, setAutoStartToken] = useState<string | null>(null);
  const [message, setMessage] = useState('Startar BankID...');
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const orderRef = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const active = useRef(false);

  const renderQr = async (data?: string) => {
    if (data)
      setQrSvg(await QRCode.toString(data, { type: 'svg', margin: 1, errorCorrectionLevel: 'L' }));
  };

  const stop = useCallback(() => {
    active.current = false;
    setRunning(false);
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);

  const poll = useCallback(async () => {
    if (!active.current || !orderRef.current) return;
    try {
      const res = await fetch(`${orderUrl}/${orderRef.current}`, { cache: 'no-store' });
      const data = (await res.json()) as PollResponse;
      if (!active.current) return;
      if (!res.ok) {
        stop();
        setError(data.error ?? 'Signeringen misslyckades');
        return;
      }
      setMessage(data.message);
      if (data.status === 'pending') {
        await renderQr(data.qr);
        timer.current = setTimeout(() => void poll(), POLL_MS);
      } else if (data.status === 'complete') {
        stop();
        onComplete({
          employeeSignUrl: data.employeeSignUrl,
          emailedTo: data.emailedTo,
          fullySigned: data.fullySigned,
        });
      } else {
        stop();
        setQrSvg(null);
        setError(data.message);
      }
    } catch {
      // Tillfälligt nätverksfel: försök igen vid nästa intervall
      if (active.current) timer.current = setTimeout(() => void poll(), POLL_MS);
    }
  }, [orderUrl, onComplete, stop]);

  const start = useCallback(async () => {
    stop();
    setError(null);
    setQrSvg(null);
    setAutoStartToken(null);
    setMessage('Startar BankID...');
    try {
      const res = await fetch(startUrl, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'Kunde inte starta BankID');
        return;
      }
      orderRef.current = data.orderRef;
      setAutoStartToken(data.autoStartToken);
      await renderQr(data.qr);
      setMessage('Starta BankID-appen och läs av QR-koden.');
      active.current = true;
      setRunning(true);
      timer.current = setTimeout(() => void poll(), POLL_MS);
    } catch {
      setError('Kunde inte starta BankID');
    }
  }, [startUrl, poll, stop]);

  useEffect(() => {
    if (open) void start();
    return stop;
  }, [open, start, stop]);

  const handleCancel = () => {
    const ref = orderRef.current;
    stop();
    orderRef.current = null;
    if (ref) void fetch(`${orderUrl}/${ref}`, { method: 'DELETE' });
    onClose();
  };

  return (
    <Dialog open={open} onClose={handleCancel} maxWidth="xs" fullWidth>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        {error ? (
          <Alert severity="error">{error}</Alert>
        ) : (
          <Box
            sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, pt: 1 }}
          >
            {qrSvg ? (
              // QR-koden måste vara läsbar oavsett tema: svart på vitt
              <Box
                aria-label="QR-kod för BankID"
                role="img"
                sx={{ width: 220, height: 220, bgcolor: '#ffffff', p: 1, borderRadius: 1 }}
                dangerouslySetInnerHTML={{ __html: qrSvg }}
              />
            ) : (
              <CircularProgress />
            )}
            <Typography variant="body2" color="text.secondary" align="center" aria-live="polite">
              {message}
            </Typography>
            {autoStartToken && (
              <Button
                variant="outlined"
                href={`bankid:///?autostarttoken=${encodeURIComponent(autoStartToken)}&redirect=null`}
              >
                Öppna BankID på den här enheten
              </Button>
            )}
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        {error && (
          <Button onClick={() => void start()} variant="contained">
            Försök igen
          </Button>
        )}
        <Button onClick={handleCancel}>{running ? 'Avbryt' : 'Stäng'}</Button>
      </DialogActions>
    </Dialog>
  );
}
