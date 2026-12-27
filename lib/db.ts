import mysql from 'mysql2/promise';
import type { RowDataPacket } from 'mysql2/promise';
import { env } from './env';

const pool = mysql.createPool({
  host: env.MARIADB_HOST,
  user: env.MARIADB_USERNAME,
  password: env.MARIADB_PASSWORD,
  database: env.MARIADB_DATABASE,
  waitForConnections: true,
  connectionLimit: env.DB_POOL_SIZE,
  queueLimit: env.DB_QUEUE_LIMIT,
  connectTimeout: 10000,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
});

export default pool;

// Helper-funktion för att hämta användare från databasen
export async function getUserByEmail(email: string) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT u.*, r.name as role_name
     FROM users u
     JOIN roles r ON u.role_id = r.id
     WHERE u.email = ?`,
    [email]
  );
  return rows[0] ?? null;
}

// Helper-funktion för att hämta användare från id (lokala konton)
export async function getUserById(id: string) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT u.*, r.name as role_name
     FROM users u
     JOIN roles r ON u.role_id = r.id
     WHERE u.id = ?`,
    [id]
  );
  return rows[0] ?? null;
}

// Helper-funktion för att hämta användare från Azure ID
export async function getUserByAzureId(azureId: string) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT u.*, r.name as role_name
     FROM users u
     JOIN roles r ON u.role_id = r.id
     WHERE u.azure_id = ?`,
    [azureId]
  );
  return rows[0] ?? null;
}

// Helper-funktion för att skapa ny användare
export async function createUser(userData: {
  id: string;
  email: string;
  name?: string;
  azureId: string;
  roleId: number;
  image?: string;
}) {
  await pool.execute(
    `INSERT INTO users (id, email, name, azure_id, role_id, image)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [userData.id, userData.email, userData.name ?? null, userData.azureId, userData.roleId, userData.image ?? null]
  );
}

// Helper-funktion för att uppdatera användare
export async function updateUser(
  userId: string,
  updates: {
    name?: string;
    email?: string;
    image?: string;
  }
) {
  const fields: string[] = [];
  const values: (string | null)[] = [];

  if (updates.name !== undefined) {
    fields.push('name = ?');
    values.push(updates.name);
  }
  if (updates.email !== undefined) {
    fields.push('email = ?');
    values.push(updates.email);
  }
  if (updates.image !== undefined) {
    fields.push('image = ?');
    values.push(updates.image);
  }

  if (fields.length > 0) {
    values.push(userId);
    await pool.execute(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, values);
  }
}

// Helper-funktion för att hämta roll-ID baserat på rollnamn
/** Kopplar en inloggningsidentitet (azure_id) till ett konto som saknar en, t.ex. skapat av LDAP/SCIM */
export async function linkLoginIdentity(userId: string, loginId: string) {
  await pool.execute('UPDATE users SET azure_id = ? WHERE id = ? AND azure_id IS NULL', [loginId, userId]);
}

/** Sätter användarens roll (från grupper eller av en admin) */
export async function setUserRole(userId: string, roleId: number, roleSource?: 'groups' | 'manual') {
  if (roleSource) {
    await pool.execute('UPDATE users SET role_id = ?, role_source = ? WHERE id = ?', [roleId, roleSource, userId]);
  } else {
    await pool.execute('UPDATE users SET role_id = ? WHERE id = ?', [roleId, userId]);
  }
}

export async function getRoleIdByName(roleName: string): Promise<number | null> {
  const [rows] = await pool.execute<RowDataPacket[]>('SELECT id FROM roles WHERE name = ?', [roleName]);
  const role = rows[0];
  return role ? (role.id as number) : null;
}
