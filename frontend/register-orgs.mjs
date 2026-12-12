import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";

const SUPABASE_URL = "https://knpwtcyywbvqvnpweblh.supabase.co";
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

const ORG_STATUS = "active";
const PROFILE_ROLE = null; // biarkan null, role default dari trigger sudah cukup
const MEMBER_POSITION = "Akun Organisasi";

if (!SERVICE_ROLE_KEY) {
  console.error("Set SUPABASE_SERVICE_ROLE_KEY dulu.");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const orgs = [
  { name: "Himpunan Mahasiswa Kimia", email: "himaki@bem.unair.ac.id" },
  { name: "Himpunan Mahasiswa Fisika", email: "himafi@bem.unair.ac.id" },
  { name: "Himpunan Mahasiswa Matematika", email: "himatika@bem.unair.ac.id" },
  { name: "Himpunan Mahasiswa Biologi", email: "himbio@bem.unair.ac.id" },
  { name: "Himpunan Mahasiswa Sistem Informasi", email: "himsi@bem.unair.ac.id" },
  { name: "Himpunan Mahasiswa Teknik Biomedis", email: "hmtb@bem.unair.ac.id" },
  { name: "Himpunan Mahasiswa Statistika", email: "himasta@bem.unair.ac.id" },
  { name: "Himpunan Mahasiswa Teknik Lingkungan", email: "hmtl@bem.unair.ac.id" },
];

const results = ["nama,email,password,hasil"];

async function rollback(userId, orgId) {
  if (orgId) await supabase.from("organizations").delete().eq("id", orgId);
  if (userId) await supabase.auth.admin.deleteUser(userId);
}

for (const org of orgs) {
  const password = randomBytes(9).toString("base64url");
  let userId = null;
  let orgId = null;

  try {
    // 1. Akun login
    const { data: created, error: userErr } = await supabase.auth.admin.createUser({
      email: org.email,
      password,
      email_confirm: true,
      user_metadata: { full_name: org.name },
    });
    if (userErr) throw new Error(`user: ${userErr.message}`);
    userId = created.user.id;

    // 2. Organisasi
    const { data: orgRow, error: orgErr } = await supabase
      .from("organizations")
      .insert({ name: org.name, contact_email: org.email, status: ORG_STATUS })
      .select("id")
      .single();
    if (orgErr) throw new Error(`organisasi: ${orgErr.message}`);
    orgId = orgRow.id;

    // 3. Profil (upsert, karena trigger sudah membuat baris profil otomatis)
    const profile = { id: userId, full_name: org.name, email: org.email };
    if (PROFILE_ROLE) profile.role = PROFILE_ROLE;
    const { error: profErr } = await supabase.from("profiles").upsert(profile);
    if (profErr) throw new Error(`profil: ${profErr.message}`);

    // 4. Hubungkan akun ke organisasi
    const { error: memErr } = await supabase
      .from("organization_members")
      .insert({ organization_id: orgId, user_id: userId, position: MEMBER_POSITION });
    if (memErr) throw new Error(`member: ${memErr.message}`);

    console.log(`OK ${org.name}`);
    results.push(`"${org.name}",${org.email},${password},OK`);
  } catch (err) {
    console.error(`GAGAL ${org.name}: ${err.message}`);
    await rollback(userId, orgId);
    results.push(`"${org.name}",${org.email},,GAGAL ${err.message}`);
  }
}

writeFileSync("hasil-pendaftaran.csv", results.join("\n"));
console.log("Selesai. Password ada di hasil-pendaftaran.csv");
