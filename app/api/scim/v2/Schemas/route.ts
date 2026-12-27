import type { NextRequest } from 'next/server';
import { authenticateScim, listResponse, SCHEMA_GROUP, SCHEMA_USER } from '@/lib/scim/core';

/** Förenklade schemabeskrivningar: de attribut tjänsten hanterar (RFC 7643 kap. 7) */
export async function GET(req: NextRequest) {
  const denied = await authenticateScim(req);
  if (denied) return denied;
  const attr = (name: string, type = 'string', extra: object = {}) => ({
    name,
    type,
    multiValued: false,
    required: false,
    mutability: 'readWrite',
    returned: 'default',
    ...extra,
  });
  const resources = [
    {
      id: SCHEMA_USER,
      name: 'User',
      attributes: [
        attr('userName', 'string', { required: true, uniqueness: 'server' }),
        attr('displayName'),
        attr('active', 'boolean'),
        attr('externalId'),
        {
          ...attr('name', 'complex'),
          subAttributes: [attr('givenName'), attr('familyName'), attr('formatted')],
        },
        {
          ...attr('emails', 'complex'),
          multiValued: true,
          subAttributes: [attr('value'), attr('type'), attr('primary', 'boolean')],
        },
      ],
    },
    {
      id: SCHEMA_GROUP,
      name: 'Group',
      attributes: [
        attr('displayName', 'string', { required: true }),
        attr('externalId'),
        {
          ...attr('members', 'complex'),
          multiValued: true,
          subAttributes: [attr('value'), attr('display')],
        },
      ],
    },
  ];
  return listResponse(resources, resources.length, 1);
}
