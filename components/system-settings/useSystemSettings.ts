'use client';

import { useCallback, useEffect, useState } from 'react';

/**
 * Läser och sparar ett område i systeminställningarna. Hemligheter kommer alltid tillbaka som ''
 * med en flagga i secretsSet; ett tomt hemlighetsfält vid sparande behåller den sparade.
 */

export interface SettingsMeta {
  secretsSet: Record<string, boolean>;
  /** Värdet servern använder när ett textfält är tomt (visas som platshållare) */
  fallbacks: Record<string, string>;
  source: 'db' | 'default';
  updatedAt: string | null;
  updatedBy: string | null;
  canStoreSecrets: boolean;
}

export function useSystemSettings<T extends object>(section: string) {
  const [value, setValue] = useState<T | null>(null);
  const [meta, setMeta] = useState<SettingsMeta | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [clearSecrets, setClearSecrets] = useState<string[]>([]);

  const apply = useCallback(
    (data: { value: T } & Partial<SettingsMeta>, canStoreSecrets?: boolean) => {
      setValue(data.value);
      setMeta((prev) => ({
        secretsSet: data.secretsSet ?? {},
        fallbacks: data.fallbacks ?? prev?.fallbacks ?? {},
        source: data.source ?? 'db',
        updatedAt: data.updatedAt ?? null,
        updatedBy: data.updatedBy ?? null,
        canStoreSecrets: canStoreSecrets ?? data.canStoreSecrets ?? prev?.canStoreSecrets ?? false,
      }));
    },
    []
  );

  useEffect(() => {
    fetch(`/api/admin/system/settings/${section}`)
      .then(async (res) => {
        const data = await res.json();
        if (res.ok) apply(data);
        else setMessage({ type: 'error', text: data.error ?? 'Kunde inte läsa inställningarna' });
      })
      .catch(() => setMessage({ type: 'error', text: 'Kunde inte läsa inställningarna' }));
  }, [section, apply]);

  /** Uppdatera ett fält med punktnotation, t.ex. 'saml.entryPoint' */
  const set = useCallback((path: string, fieldValue: unknown) => {
    setValue((prev) => {
      if (!prev) return prev;
      const next = structuredClone(prev) as Record<string, unknown>;
      const keys = path.split('.');
      let o = next;
      for (const k of keys.slice(0, -1)) o = o[k] as Record<string, unknown>;
      o[keys.at(-1)!] = fieldValue;
      return next as T;
    });
    setErrors((prev) => {
      const { [path]: _removed, ...rest } = prev;
      return rest;
    });
  }, []);

  const clearSecret = (path: string) => {
    setClearSecrets((prev) => [...new Set([...prev, path])]);
    setMeta((prev) =>
      prev ? { ...prev, secretsSet: { ...prev.secretsSet, [path]: false } } : prev
    );
  };

  const save = async () => {
    if (!value) return;
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/system/settings/${section}`, {
        method: 'PUT',
        // eslint-disable-next-line @typescript-eslint/naming-convention
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value, clearSecrets }),
      });
      const data = await res.json();
      if (res.ok) {
        apply(data);
        setErrors({});
        setClearSecrets([]);
        setMessage({ type: 'success', text: 'Inställningarna är sparade' });
      } else {
        const fieldErrors: Record<string, string> = {};
        for (const issue of (data.issues ?? []) as { path: string; message: string }[])
          fieldErrors[issue.path] = issue.message;
        setErrors(fieldErrors);
        setMessage({ type: 'error', text: data.error ?? 'Kunde inte spara' });
      }
    } catch {
      setMessage({ type: 'error', text: 'Kunde inte spara' });
    } finally {
      setSaving(false);
    }
  };

  return { value, meta, errors, message, setMessage, saving, set, save, clearSecret };
}
