import type { NextRequest } from 'next/server';
import { getAuthenticatedUser, unauthorized, serverError, success } from '@/lib/api-auth';
import pool from '@/lib/db';
import type { RowDataPacket } from 'mysql2/promise';

/**
 * GET /api/profile
 * Hämtar användarens profildata från databasen
 */
export async function GET(req: NextRequest) {
  try {
    // Autentisering
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return unauthorized('Du måste vara inloggad för att se din profil');
    }

    // Rate limiting

    // Hämta användardata från databasen
    const query = `
      SELECT
        u.id,
        u.email,
        u.name,
        u.image,
        u.created_at,
        r.name as role_name,
        r.description as role_description
      FROM users u
      LEFT JOIN roles r ON u.role_id = r.id
      WHERE u.id = ?
    `;

    const [rows] = await pool.execute<RowDataPacket[]>(query, [user.id]);

    if (rows.length === 0) {
      return unauthorized('Användare hittades inte');
    }

    const userData = rows[0];

    // Returnera profildata
    const profile = {
      id: userData.id,
      name: userData.name,
      email: userData.email,
      image: userData.image,
      role: userData.role_name,
      roleDescription: userData.role_description,
      createdAt: userData.created_at,
    };

    return success({ profile });
  } catch (error) {
    console.error('Error fetching profile:', error);
    return serverError('Ett fel uppstod vid hämtning av profil');
  }
}
