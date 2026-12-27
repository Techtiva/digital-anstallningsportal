/**
 * Gruppmatchning för rolltilldelning. Ren modul utan beroenden, så att den kan enhetstestas.
 */

export interface RoleMapping {
  id: number;
  name: string;
  priority: number;
  groups: string[];
}

/**
 * Delar en rolls grupplista. Grupper separeras med ';' eller radbrytning, inte komma, eftersom
 * ett DN innehåller komman ("cn=HR,ou=Groups,dc=example,dc=com" är en grupp).
 */
export function groupList(value: string | null | undefined): string[] {
  return (value ?? '')
    .split(/[;\n]/)
    .map((g) => g.trim())
    .filter(Boolean);
}

/** CN från ett DN ("cn=HR,ou=Groups,..." → "hr"), så att en roll kan ange bara gruppnamnet */
function commonName(group: string): string | null {
  const match = /^cn=([^,]+)/i.exec(group.trim());
  return match ? match[1].trim().toLowerCase() : null;
}

function matches(wanted: string, groups: string[]): boolean {
  const w = wanted.toLowerCase();
  return groups.some((g) => {
    const lower = g.trim().toLowerCase();
    return lower === w || commonName(g) === w || (commonName(wanted) !== null && commonName(wanted) === commonName(g));
  });
}

/** Ren funktion (testbar): rollen med högst prioritet vars grupper användaren har, annars null */
export function pickRole(groups: string[], roles: RoleMapping[]): RoleMapping | null {
  let best: RoleMapping | null = null;
  for (const role of roles) {
    if (role.groups.some((g) => matches(g, groups)) && (!best || role.priority > best.priority)) best = role;
  }
  return best;
}
