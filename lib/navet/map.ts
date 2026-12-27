/**
 * Tolkning av svaret från Skatteverkets "Folkbokföringsuppgifter för offentliga aktörer" (v3, /hamta)
 * till formulärets personuppgifter. Ren modul (inga anrop), så att den kan enhetstestas.
 */

interface SvenskAdress {
  careOf?: string;
  adressfortsattning?: string;
  gatuadress?: string;
  postnummer?: string;
  postort?: string;
}

/** De delar av FolkbokforingspostHamta som används */
export interface Folkbokforingspost {
  identitet: { identitetsbeteckning: string };
  skyddAvPersonuppgifter: 'SAKNAS' | 'SEKRETESSMARKERING' | 'SKYDDAD_FOLKBOKFORING';
  avregistrering?: { orsakskod: string; orsakskodsbeskrivning: string; avregistreringsdatum?: string };
  namn?: {
    fornamn?: { namn: string };
    mellannamn?: { namn: string };
    efternamn?: { namn: string };
  };
  folkbokforing?: { adress?: SvenskAdress };
  kontaktadress?: { sverige?: SvenskAdress };
}

export interface HamtaResponse {
  folkbokforingsposter?: Folkbokforingspost[];
  fel?: { id?: string; orsakskod: number; orsakskodsbeskrivning: string }[];
}

export type LookupOutcome = 'found' | 'not_found' | 'protected' | 'deregistered';

export interface PersonData {
  firstName: string;
  lastName: string;
  address: string;
  postalCode: string;
  city: string;
}

/**
 * Det verkliga utfallet finns bara på servern (uppslagsloggen). Användaren får samma svar för
 * skyddade, avregistrerade (t.ex. avlidna) och saknade personer: ingen träff och inga uppgifter,
 * så att svaret inte avslöjar att en person har skyddade personuppgifter.
 */
export interface LookupResult {
  outcome: LookupOutcome;
  /** Namn och adress vid träff; annars null */
  person: PersonData | null;
}

export const NO_HIT_MESSAGE =
  'Personnumret gav ingen träff i folkbokföringen. Kontrollera numret, eller fyll i uppgifterna för hand enligt organisationens rutin.';

/** Skatteverket skriver postorten med versaler: STOCKHOLM -> Stockholm, UPPLANDS VÄSBY -> Upplands Väsby */
export function titleCase(value: string): string {
  return value
    .toLowerCase()
    .replace(/(^|[\s-])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toUpperCase());
}

const postalCode = (value?: string) => {
  const d = (value ?? '').replace(/\D/g, '');
  return d.length === 5 ? `${d.slice(0, 3)} ${d.slice(3)}` : (value ?? '');
};

function street(a: SvenskAdress): string {
  const parts = [a.gatuadress, a.adressfortsattning].map((p) => p?.trim()).filter(Boolean);
  const careOf = a.careOf?.trim() ? `c/o ${a.careOf.trim()}, ` : '';
  return careOf + parts.join(', ');
}

/** Svaret för ett personnummer. Postadressen (kontaktadress) går före folkbokföringsadressen. */
export function toLookupResult(response: HamtaResponse, personalNumber: string): LookupResult {
  const post = response.folkbokforingsposter?.find((p) => p.identitet.identitetsbeteckning === personalNumber);
  if (!post) return { outcome: 'not_found', person: null };
  // Avregistrerade (avlidna, utvandrade m.fl.) och skyddade personer visas inte alls
  if (post.avregistrering) return { outcome: 'deregistered', person: null };
  if (post.skyddAvPersonuppgifter !== 'SAKNAS') return { outcome: 'protected', person: null };

  const names = post.namn;
  const address = post.kontaktadress?.sverige ?? post.folkbokforing?.adress;
  return {
    outcome: 'found',
    person: {
      firstName: names?.fornamn?.namn ?? '',
      lastName: [names?.mellannamn?.namn, names?.efternamn?.namn].filter(Boolean).join(' '),
      address: address ? street(address) : '',
      postalCode: postalCode(address?.postnummer),
      city: address?.postort ? titleCase(address.postort) : '',
    },
  };
}
