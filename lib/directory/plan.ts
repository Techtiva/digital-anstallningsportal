import type { DirectorySettings } from '@/lib/settings/schema';
import { pickRole, type RoleMapping } from './match';
import type { DirectoryUser } from './ldap';

/**
 * Planering av LDAP-synken. Ren modul (jämför katalogen med kontona, ändrar ingenting) så att
 * den kan enhetstestas och användas för "Förhandsgranska".
 */

export interface Account {
  id: string;
  email: string;
  name: string | null;
  externalId: string | null;
  ldapDn: string | null;
  personalNumber: string | null;
  phone: string | null;
  source: 'idp' | 'ldap' | 'scim';
  roleId: number;
  roleSource: 'groups' | 'manual';
  disabled: boolean;
  disabledBySync: boolean;
  missingSince: Date | null;
}

export interface MissingPolicy {
  action: DirectorySettings['ldap']['sync']['missingAction'];
  graceDays: number;
  now: Date;
}

export interface SyncPlan {
  create: { user: DirectoryUser; roleId: number }[];
  update: {
    id: string;
    email: string;
    changes: Partial<Pick<Account, 'email' | 'name' | 'externalId' | 'ldapDn' | 'roleId' | 'personalNumber' | 'phone'>>;
  }[];
  returned: { id: string; email: string; enable: boolean }[];
  markMissing: { id: string; email: string }[];
  disable: { id: string; email: string }[];
  remove: { id: string; email: string }[];
}

export interface PlanInput {
  existing: Account[];
  found: DirectoryUser[];
  policy: MissingPolicy;
  roles: RoleMapping[];
  defaultRoleId: number;
}

/** Ren funktion: jämför katalogen med kontona. Ändrar ingenting. */
export function planSync(input: PlanInput): SyncPlan {
  const plan: SyncPlan = { create: [], update: [], returned: [], markMissing: [], disable: [], remove: [] };
  const matched = planFound(input, plan);
  // Saknade konton kräver en katalog som svarade med användare; ett tomt svar är troligen ett fel
  if (input.found.length > 0) planMissing(input, matched, plan);
  return plan;
}

/** Nya och ändrade konton, och konton som kommit tillbaka. Returnerar id för matchade konton. */
function planFound({ existing, found, roles, defaultRoleId }: PlanInput, plan: SyncPlan): Set<string> {
  // Utan grupper på någon roll sätts bara standardroll på nya konton
  const mappingActive = roles.some((r) => r.groups.length > 0);
  const byExternal = new Map(existing.filter((a) => a.externalId).map((a) => [a.externalId!, a]));
  const byEmail = new Map(existing.map((a) => [a.email.toLowerCase(), a]));
  const matched = new Set<string>();

  for (const user of found) {
    const account = byExternal.get(user.externalId) ?? byEmail.get(user.email);
    const roleId = mappingActive ? (pickRole(user.groups, roles)?.id ?? defaultRoleId) : defaultRoleId;
    if (!account) {
      plan.create.push({ user, roleId });
      continue;
    }
    matched.add(account.id);

    const changes: SyncPlan['update'][number]['changes'] = {};
    // En e-postadress kan bara höra till ett konto
    if (account.email.toLowerCase() !== user.email && !byEmail.has(user.email)) changes.email = user.email;
    if ((account.name ?? '') !== user.name) changes.name = user.name;
    if (account.externalId !== user.externalId) changes.externalId = user.externalId;
    if (account.ldapDn !== user.dn) changes.ldapDn = user.dn;
    // Bara när attributet är inställt; ett saknat eller ogiltigt värde i katalogen tömmer det
    if (user.personalNumber !== undefined && account.personalNumber !== user.personalNumber) {
      changes.personalNumber = user.personalNumber;
    }
    // Likaså telefonnumret
    if (user.phone !== undefined && account.phone !== user.phone) changes.phone = user.phone;
    if (mappingActive && account.roleSource === 'groups' && account.roleId !== roleId) changes.roleId = roleId;
    if (Object.keys(changes).length > 0) plan.update.push({ id: account.id, email: account.email, changes });

    if (account.missingSince || (account.disabled && account.disabledBySync)) {
      plan.returned.push({ id: account.id, email: account.email, enable: account.disabledBySync });
    }
  }
  return matched;
}

/** Synkade konton (källa ldap) som inte längre finns: markeras, och inaktiveras/tas bort efter grace-perioden */
function planMissing({ existing, policy }: PlanInput, matched: Set<string>, plan: SyncPlan) {
  const graceMs = policy.graceDays * 24 * 60 * 60 * 1000;
  for (const account of existing) {
    if (account.source !== 'ldap' || matched.has(account.id)) continue;
    if (!account.missingSince) {
      plan.markMissing.push({ id: account.id, email: account.email });
      // Grace 0: hanteras direkt
      if (policy.graceDays > 0) continue;
    } else if (policy.now.getTime() - account.missingSince.getTime() < graceMs) {
      continue;
    }
    if (policy.action === 'delete') plan.remove.push({ id: account.id, email: account.email });
    else if (policy.action === 'disable' && !account.disabled) plan.disable.push({ id: account.id, email: account.email });
  }
}
