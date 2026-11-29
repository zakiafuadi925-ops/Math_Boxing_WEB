import dotenv from "dotenv";
import { MongoClient } from "mongodb";

dotenv.config();

const sourceUrl = process.env.SOURCE_SUPABASE_URL?.replace(/\/$/, "");
const sourceKey = process.env.SOURCE_SUPABASE_SERVICE_ROLE_KEY;
const mongoUri = process.env.MONGODB_URI;
const databaseName = process.env.MONGODB_DATABASE || "math_boxing";

if (!sourceUrl || !sourceKey || !mongoUri) {
  throw new Error("Atur SOURCE_SUPABASE_URL, SOURCE_SUPABASE_SERVICE_ROLE_KEY, dan MONGODB_URI sebelum migrasi.");
}

async function fetchAll(table: string) {
  const rows: any[] = [];
  for (let offset = 0; ; offset += 1000) {
    const response = await fetch(`${sourceUrl}/rest/v1/${table}?select=*&limit=1000&offset=${offset}`, {
      headers: { apikey: sourceKey!, Authorization: `Bearer ${sourceKey!}` },
    });
    if (!response.ok) throw new Error(`Gagal membaca ${table}: ${response.status} ${await response.text()}`);
    const page = await response.json() as any[];
    rows.push(...page);
    if (page.length < 1000) return rows;
  }
}

async function fetchAuthEmails() {
  const emails = new Map<string, string>();
  for (let page = 1; ; page++) {
    const response = await fetch(`${sourceUrl}/auth/v1/admin/users?page=${page}&per_page=1000`, {
      headers: { apikey: sourceKey!, Authorization: `Bearer ${sourceKey!}` },
    });
    if (!response.ok) throw new Error(`Gagal membaca akun Auth untuk pencocokan profil: ${response.status} ${await response.text()}`);
    const result = await response.json() as { users?: any[] };
    const users = result.users || [];
    users.forEach((user) => { if (user.id && user.email) emails.set(String(user.id), String(user.email).toLowerCase()); });
    if (users.length < 1000) return emails;
  }
}

function asDate(value: any) { return value ? new Date(value) : value; }

async function main() {
  const [profiles, leaderboard, history, rooms, emails] = await Promise.all([
    fetchAll("profiles"), fetchAll("leaderboard"), fetchAll("match_history"), fetchAll("rooms"), fetchAuthEmails(),
  ]);
  const client = new MongoClient(mongoUri!);
  await client.connect();
  try {
    const db = client.db(databaseName);
    const profileDocs = profiles.map((row) => {
      const { id, ...rest } = row;
      return { ...rest, _id: String(id), email: emails.get(String(id)) || row.email || null, created_at: asDate(row.created_at), updated_at: asDate(row.updated_at) };
    });
    const leaderboardDocs = leaderboard.map((row) => {
      const { id, user_id, ...rest } = row;
      const playerName = String(row.player_name || row.name || "Petinju").trim();
      return { ...rest, _id: String(user_id || `legacy:${id}`), user_id: user_id ? String(user_id) : null, player_name: playerName, updated_at: asDate(row.updated_at) };
    });
    const historyDocs = history.map((row) => {
      const { id, ...rest } = row;
      return { ...rest, _id: String(id), user_id: row.user_id ? String(row.user_id) : null, created_at: asDate(row.created_at) };
    });
    const roomDocs = rooms.map((row) => {
      const { id, ...rest } = row;
      return { ...rest, _id: String(id), host_id: row.host_id ? String(row.host_id) : null, guest_id: row.guest_id ? String(row.guest_id) : null, winner_id: row.winner_id ? String(row.winner_id) : null, created_at: asDate(row.created_at), updated_at: asDate(row.updated_at) };
    });

    await replaceById(db.collection("profiles"), profileDocs);
    await replaceById(db.collection("leaderboard"), leaderboardDocs);
    await replaceById(db.collection("match_history"), historyDocs);
    await replaceById(db.collection("rooms"), roomDocs);
    console.log(JSON.stringify({ database: databaseName, copied: { profiles: profileDocs.length, leaderboard: leaderboardDocs.length, match_history: historyDocs.length, rooms: roomDocs.length }, note: "Google OAuth will link migrated profiles by verified email." }, null, 2));
  } finally {
    await client.close();
  }
}

async function replaceById(collection: any, documents: any[]) {
  if (!documents.length) return;
  await collection.bulkWrite(documents.map((document) => ({ replaceOne: { filter: { _id: document._id }, replacement: document, upsert: true } })), { ordered: false });
}

main().catch((error) => {
  console.error("Supabase to MongoDB migration failed:", error);
  process.exitCode = 1;
});
