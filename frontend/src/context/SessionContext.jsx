import { createContext, useContext, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

const GUEST_SESSION_KEY = "campuscycle_guest_session_v1";
const SessionContext = createContext(null);

const GUEST_USER = {
  id: null,
  name: "Tamu (Akun Belum Tersambung)",
  email: null,
  role: "guest",
  organizationId: null,
  organization: "Mode Jelajah — Belum Terhubung Akun",
  position: null,
};

function readGuestFlag() {
  try {
    return window.sessionStorage.getItem(GUEST_SESSION_KEY) === "true";
  } catch {
    return false;
  }
}

function writeGuestFlag(enabled) {
  try {
    if (enabled) {
      window.sessionStorage.setItem(GUEST_SESSION_KEY, "true");
    } else {
      window.sessionStorage.removeItem(GUEST_SESSION_KEY);
    }
  } catch {
    // Abaikan jika sessionStorage tidak tersedia
  }
}

async function buildAuthenticatedSession(authUser) {
  let profile = null;
  let membership = null;

  try {
    const { data: profileData } = await supabase
      .from("profiles")
      .select("id, full_name, email, phone, avatar_url, role")
      .eq("id", authUser.id)
      .maybeSingle();
    profile = profileData || null;
  } catch {
    profile = null;
  }

  try {
    const { data: memberData } = await supabase
      .from("organization_members")
      .select("organization_id, position, organizations(id, name, status)")
      .eq("user_id", authUser.id)
      .limit(1)
      .maybeSingle();
    membership = memberData || null;
  } catch {
    membership = null;
  }

  const org = membership?.organizations;
  const orgActive = org?.status === "active";

  return {
    mode: "authenticated",
    user: {
      id: authUser.id,
      name:
        profile?.full_name ||
        authUser.user_metadata?.full_name ||
        authUser.email?.split("@")[0] ||
        "Pengguna",
      email: profile?.email || authUser.email,
      phone: profile?.phone || null,
      avatarUrl: profile?.avatar_url || null,
      role: profile?.role || "non_pengurus",
      organizationId: orgActive ? membership.organization_id : null,
      organization: orgActive ? org.name : "Akun Belum Terdaftar Ormawa",
      position: membership?.position || null,
    },
  };
}

export function SessionProvider({ children }) {
  const [session, setSession] = useState(() =>
    readGuestFlag() ? { mode: "guest", user: GUEST_USER } : null
  );
  const [loadingSession, setLoadingSession] = useState(true);

  useEffect(() => {
    let active = true;

    async function initSession() {
      try {
        const {
          data: { session: supaSession },
        } = await supabase.auth.getSession();

        if (!active) return;

        if (supaSession?.user) {
          writeGuestFlag(false);
          const formatted = await buildAuthenticatedSession(supaSession.user);
          if (active) setSession(formatted);
        } else if (readGuestFlag()) {
          setSession({ mode: "guest", user: GUEST_USER });
        } else {
          setSession(null);
        }
      } finally {
        if (active) setLoadingSession(false);
      }
    }

    initSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, supaSession) => {
      if (!active) return;

      if (supaSession?.user) {
        writeGuestFlag(false);
        const formatted = await buildAuthenticatedSession(supaSession.user);
        if (active) {
          setSession(formatted);
          setLoadingSession(false);
        }
      } else {
        if (readGuestFlag()) {
          setSession({ mode: "guest", user: GUEST_USER });
        } else {
          setSession(null);
        }
        setLoadingSession(false);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  function startGuestSession() {
    writeGuestFlag(true);
    setSession({ mode: "guest", user: GUEST_USER });
  }

  async function loginWithEmailPassword({ email, password }) {
    writeGuestFlag(false);
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      throw error;
    }

    const formatted = await buildAuthenticatedSession(data.user);
    setSession(formatted);
    return formatted;
  }

  async function clearSession() {
    writeGuestFlag(false);
    try {
      await supabase.auth.signOut();
    } catch {
      // Abaikan jika belum ada sesi auth aktif
    }
    setSession(null);
  }

  const isAuthenticated =
    session?.mode === "authenticated" && Boolean(session?.user?.id);
  const isGuest = session?.mode === "guest";
  const isOrganization =
    isAuthenticated && Boolean(session?.user?.organizationId);
  const canBorrow = isOrganization;
  const canLend = isOrganization;

  return (
    <SessionContext.Provider
      value={{
        session,
        user: session?.user || null,
        loadingSession,
        isAuthenticated,
        isGuest,
        isOrganization,
        canBorrow,
        canLend,
        startGuestSession,
        loginWithEmailPassword,
        clearSession,
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error("useSession harus digunakan di dalam SessionProvider");
  }
  return ctx;
}