import { useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth } from "./lib/firebase";
import { fetchGuestRsvpByUid } from "./lib/rsvpService";
import { getGuestTierFromUrl } from "./utils/seats";
import {
  clearCheckedNoRsvp,
  clearGuestSession,
  hasCheckedNoRsvp,
  loadGuestSession,
  markCheckedNoRsvp,
  saveGuestSession,
} from "./utils/storage";
import WelcomeGate from "./components/WelcomeGate";
import Hero from "./components/Hero";
import Greeting from "./components/Greeting";
import Countdown from "./components/Countdown";
import EventDetails from "./components/EventDetails";
import RsvpSummarySection from "./components/RsvpSummarySection";
import ShareSection from "./components/ShareSection";
import Footer from "./components/Footer";
import MusicPlayer from "./components/MusicPlayer";
import PanitiaPanel from "./components/PanitiaPanel";
import BackToTopButton from "./components/BackToTopButton";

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

      const localSession = loadGuestSession();
      if (
        localSession?.unlocked &&
        localSession.uid === currentUser.uid &&
        Array.isArray(localSession.kursiIds) &&
        localSession.kursiIds.length > 0 &&
        Boolean(localSession.nomorHp) &&
        Boolean(localSession.alamat)
      ) {
        setCheckingRsvp(false);
        return;
      }

      if (hasCheckedNoRsvp(currentUser.uid)) {
        setCheckingRsvp(false);
        return;
      }

      // Cek apakah akun Google ini sudah terdaftar di Firestore untuk pemulihan otomatis
      setCheckingRsvp(true);
      try {
        const existingRecord = await fetchGuestRsvpByUid(currentUser.uid);
        if (cancelled) return;

        if (existingRecord) {
          clearCheckedNoRsvp(currentUser.uid);
          const restored = saveGuestSession({
            uid: currentUser.uid,
            googleEmail: existingRecord.googleEmail || currentUser.email || "",
            namaLengkap: existingRecord.namaLengkap,
            nomorHp: existingRecord.nomorHp,
            alamat: existingRecord.alamat,
            sumberUndangan: existingRecord.sumberUndangan,
            jumlahPeserta: existingRecord.jumlahPeserta,
            namaPendamping: existingRecord.namaPendamping,
            kategoriTamu: existingRecord.kategoriTamu,
            kursiIds: existingRecord.kursiIds,
            kursiLabels: existingRecord.kursiLabels,
            restoredFromAccount: true,
            submittedAt: existingRecord.createdAt,
          });
          setSession(restored);
          setStage("unlocked");
        } else {
          markCheckedNoRsvp(currentUser.uid);
          if (localSession?.uid && localSession.uid !== currentUser.uid) {
            clearGuestSession();
            setSession(null);
          }
        }
      } catch {
        // Biarkan pengguna tetap dapat melihat halaman atau mencoba ulang
      } finally {
        if (!cancelled) {
          setCheckingRsvp(false);
        }
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [showPanitia]);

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
    clearCheckedNoRsvp(authUser?.uid || "");
    await signOut(auth);
    clearGuestSession();
    setSession(null);
    setStage("form");
  }

  async function handleGuestSignOut() {
    clearCheckedNoRsvp(authUser?.uid || "");
    await signOut(auth);
    clearGuestSession();
    setSession(null);
    setStage("welcome");
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  if (showPanitia) {
    return <PanitiaPanel onBack={closePanitiaView} />;
  }

  if (stage !== "unlocked") {
    return (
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
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF8FD] text-[#1A0B22]">
      <Hero guestName={session?.namaLengkap || ""} />
      <main className="flex-1">
        <Greeting />
        <Countdown />
        <EventDetails />
        <RsvpSummarySection
          session={session}
          onSignOut={handleGuestSignOut}
        />
        <ShareSection />
      </main>
      <Footer onOpenPanitia={openPanitiaView} />
      <BackToTopButton />
      <MusicPlayer />
    </div>
  );
}
