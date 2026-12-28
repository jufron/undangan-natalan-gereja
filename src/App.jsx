import { useCallback, useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth } from "./lib/firebase";
import { fetchGuestRsvpByUid } from "./lib/rsvpService";
import { getGuestTierFromUrl } from "./utils/seats";
import {
  clearCachedOccupiedSeats,
  clearCheckedNoRsvp,
  clearGuestSession,
  loadGuestSession,
  saveGuestSession,
} from "./utils/storage";
import WelcomeGate from "./components/WelcomeGate";
import Hero from "./components/Hero";
import Greeting from "./components/Greeting";
import Countdown from "./components/Countdown";
import EventDetails from "./components/EventDetails";
import PhotoGallery from "./components/PhotoGallery";
import RsvpSummarySection from "./components/RsvpSummarySection";
import ReadOnlySeatMapSection from "./components/ReadOnlySeatMapSection";
import ShareSection from "./components/ShareSection";
import Footer from "./components/Footer";
import MusicPlayer from "./components/MusicPlayer";
import PanitiaPanel from "./components/PanitiaPanel";
import BackToTopButton from "./components/BackToTopButton";

const SERVER_SYNC_COOLDOWN_MS = 60 * 1000;
const lastServerSyncByUid = new Map();

function isLocalSessionValidForUser(localSession, uid) {
  if (!localSession?.unlocked || localSession.uid !== uid) return false;
  const hasRequiredSeats =
    localSession.kategoriTamu === "vip" ||
    localSession.kategoriTamu === "panitia" ||
    (Array.isArray(localSession.kursiIds) && localSession.kursiIds.length > 0);
  return (
    hasRequiredSeats &&
    Boolean(localSession.nomorHp) &&
    Boolean(localSession.alamat)
  );
}

function isPanitiaQueryActive() {
  if (typeof window === "undefined") return false;
  const params = new URLSearchParams(window.location.search);
  return params.get("panitia") === "1";
}

export default function App() {
  const [session, setSession] = useState(() => loadGuestSession());
  const [stage, setStage] = useState(() =>
    loadGuestSession()?.unlocked ? "unlocked" : "welcome"
  );
  const [kategoriTamu, setKategoriTamu] = useState(() => getGuestTierFromUrl());
  const [showPanitia, setShowPanitia] = useState(() => isPanitiaQueryActive());

  const [authUser, setAuthUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [checkingRsvp, setCheckingRsvp] = useState(false);

  const syncWithServer = useCallback(async (currentUser, isCancelled) => {
    if (!currentUser?.uid) return;

    const uid = currentUser.uid;
    lastServerSyncByUid.set(uid, Date.now());

    const localSession = loadGuestSession();
    const hasValidLocal = isLocalSessionValidForUser(localSession, uid);

    if (!hasValidLocal) {
      setCheckingRsvp(true);
    }

    try {
      const serverRecord = await fetchGuestRsvpByUid(uid, { fromServer: true });
      if (isCancelled?.()) return;

      if (serverRecord) {
        clearCheckedNoRsvp(uid);
        const synced = saveGuestSession({
          uid,
          googleEmail: serverRecord.googleEmail || currentUser.email || "",
          namaLengkap: serverRecord.namaLengkap,
          nomorHp: serverRecord.nomorHp,
          alamat: serverRecord.alamat,
          sumberUndangan: serverRecord.sumberUndangan,
          jumlahPeserta: serverRecord.jumlahPeserta,
          namaPendamping: serverRecord.namaPendamping,
          kategoriTamu: serverRecord.kategoriTamu,
          kursiIds: serverRecord.kursiIds,
          kursiLabels: serverRecord.kursiLabels,
          restoredFromAccount: hasValidLocal
            ? Boolean(localSession?.restoredFromAccount)
            : true,
          submittedAt: serverRecord.createdAt || localSession?.submittedAt || "",
        });
        setSession(synced);
        setStage("unlocked");
      } else {
        // Server memastikan data RSVP tidak ada / telah dihapus panitia:
        // bersihkan cache lokal agar pengguna bisa mengisi ulang otomatis.
        clearCheckedNoRsvp(uid);
        clearCachedOccupiedSeats();
        if (hasValidLocal || (localSession?.uid && localSession.uid !== uid)) {
          clearGuestSession();
          setSession(null);
          setStage((prev) => (prev === "unlocked" ? "welcome" : prev));
        }
      }
    } catch {
      // Saat offline atau kuota habis, pertahankan e-tiket lokal agar tetap bisa ditunjukkan.
    } finally {
      if (!isCancelled?.()) {
        setCheckingRsvp(false);
      }
    }
  }, []);

  useEffect(() => {
    function handlePopState() {
      setShowPanitia(isPanitiaQueryActive());
      setKategoriTamu(getGuestTierFromUrl());
    }
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (cancelled) return;
      setAuthUser(currentUser);
      setAuthReady(true);

      if (!currentUser || showPanitia) {
        setCheckingRsvp(false);
        return;
      }

      if (lastServerSyncByUid.has(currentUser.uid)) {
        setCheckingRsvp(false);
        return;
      }

      await syncWithServer(currentUser, () => cancelled);
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [showPanitia, syncWithServer]);

  useEffect(() => {
    if (!authUser?.uid || showPanitia) return;
    let cancelled = false;

    function handleVisibilityChange() {
      if (document.visibilityState !== "visible") return;
      const lastSyncedAt = lastServerSyncByUid.get(authUser.uid) || 0;
      if (Date.now() - lastSyncedAt < SERVER_SYNC_COOLDOWN_MS) {
        return;
      }
      void syncWithServer(authUser, () => cancelled);
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [authUser, showPanitia, syncWithServer]);

  function openPanitiaView() {
    const url = new URL(window.location.href);
    url.searchParams.set("panitia", "1");
    window.history.pushState({}, "", url.toString());
    setShowPanitia(true);
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function closePanitiaView() {
    const url = new URL(window.location.href);
    url.searchParams.delete("panitia");
    window.history.pushState({}, "", url.toString());
    setShowPanitia(false);
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function handleUnlock(payload) {
    const uid = payload.uid || authUser?.uid || "";
    if (uid) {
      lastServerSyncByUid.set(uid, Date.now());
    }
    clearCheckedNoRsvp(uid);
    const saved = saveGuestSession({
      uid,
      googleEmail: payload.googleEmail || authUser?.email || "",
      namaLengkap: payload.namaLengkap,
      nomorHp: payload.nomorHp || "",
      alamat: payload.alamat || "",
      sumberUndangan: payload.sumberUndangan || "",
      jumlahPeserta: payload.jumlahPeserta,
      namaPendamping: payload.namaPendamping || [],
      kategoriTamu: payload.kategoriTamu,
      kursiIds: payload.kursiIds || [],
      kursiLabels: payload.kursiLabels,
      restoredFromAccount: Boolean(payload.restoredFromAccount),
      submittedAt: payload.createdAt || "",
    });
    setSession(saved);
    setStage("unlocked");
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  async function handleSwitchGoogleAccount() {
    const uid = authUser?.uid || "";
    if (uid) {
      lastServerSyncByUid.delete(uid);
    }
    clearCheckedNoRsvp(uid);
    await signOut(auth);
    clearGuestSession();
    setSession(null);
    setStage("form");
  }

  async function handleGuestSignOut() {
    const uid = authUser?.uid || "";
    if (uid) {
      lastServerSyncByUid.delete(uid);
    }
    clearCheckedNoRsvp(uid);
    await signOut(auth);
    clearGuestSession();
    setSession(null);
    setStage("welcome");
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  if (showPanitia) {
    return <PanitiaPanel onBack={closePanitiaView} />;
  }

  return (
    <>
      {stage !== "unlocked" ? (
        <WelcomeGate
          stage={stage}
          kategoriTamu={kategoriTamu}
          authUser={authUser}
          authReady={authReady}
          checkingRsvp={checkingRsvp}
          onOpenForm={() => setStage("form")}
          onBackToWelcome={() => setStage("welcome")}
          onSwitchAccount={handleSwitchGoogleAccount}
          onUnlock={handleUnlock}
        />
      ) : (
        <div className="min-h-screen flex flex-col bg-[#FBF8FD] text-[#1A0B22]">
          <Hero guestName={session?.namaLengkap || ""} />
          <main className="flex-1">
            <Greeting />
            <Countdown />
            <EventDetails kategoriTamu={session?.kategoriTamu || kategoriTamu} />
            <PhotoGallery />
            <RsvpSummarySection
              session={session}
              onSignOut={handleGuestSignOut}
            />
            <ReadOnlySeatMapSection session={session} />
            <ShareSection />
          </main>
          <Footer onOpenPanitia={openPanitiaView} />
        </div>
      )}
      <MusicPlayer />
      <BackToTopButton />
    </>
  );
}
