import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import {
  ENABLE_MUSIC,
  MUSIC_ARTIST,
  MUSIC_SRC,
  MUSIC_TITLE,
} from "../config/event";
import { CONTENT } from "../config/content";

export default function MusicPlayer() {
  if (!ENABLE_MUSIC) {
    return null;
  }

  return <MusicPlayerInner />;
}

function MusicPlayerInner() {
  const audioRef = useRef(null);
  const buttonRef = useRef(null);
  const manualPauseRef = useRef(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isAvailable, setIsAvailable] = useState(true);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return undefined;
    audio.volume = 0.45;

    let interactionListenerAttached = false;

    const detachInteractionListeners = () => {
      if (!interactionListenerAttached) return;
      interactionListenerAttached = false;
      window.removeEventListener("click", handleFirstInteraction, true);
      window.removeEventListener("touchend", handleFirstInteraction, true);
      window.removeEventListener("keydown", handleFirstInteraction, true);
    };

    const tryAutoPlay = async () => {
      if (manualPauseRef.current) {
        detachInteractionListeners();
        return;
      }
      try {
        await audio.play();
        setIsPlaying(true);
        detachInteractionListeners();
      } catch {
        if (!interactionListenerAttached && !manualPauseRef.current) {
          interactionListenerAttached = true;
          window.addEventListener("click", handleFirstInteraction, {
            capture: true,
            passive: true,
          });
          window.addEventListener("touchend", handleFirstInteraction, {
            capture: true,
            passive: true,
          });
          window.addEventListener("keydown", handleFirstInteraction, true);
        }
      }
    };

    function handleFirstInteraction(event) {
      if (
        buttonRef.current &&
        event.target instanceof Node &&
        buttonRef.current.contains(event.target)
      ) {
        return;
      }
      void tryAutoPlay();
    }

    void tryAutoPlay();

    return () => {
      detachInteractionListeners();
      audio.pause();
    };
  }, []);

  if (!isAvailable) {
    return null;
  }

  async function togglePlay() {
    const audio = audioRef.current;
    if (!audio) return;

    if (!audio.paused) {
      manualPauseRef.current = true;
      audio.pause();
      setIsPlaying(false);
      return;
    }

    manualPauseRef.current = false;
    try {
      await audio.play();
      setIsPlaying(true);
    } catch {
      setIsPlaying(false);
    }
  }

  return (
    <div className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 sm:bottom-5 sm:left-5 z-40">
      <audio
        ref={audioRef}
        src={MUSIC_SRC}
        loop
        autoPlay
        preload="auto"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onError={() => setIsAvailable(false)}
      />

      <div className="h-12 max-w-[calc(100vw-6.25rem)] sm:max-w-[330px] p-1 pr-4 rounded-full bg-white/72 backdrop-blur-2xl backdrop-saturate-150 text-[#1A0B22] border border-white/75 ring-1 ring-[#1A0B22]/8 shadow-[0_12px_32px_rgba(10,0,16,0.18),0_2px_6px_rgba(10,0,16,0.08),inset_0_1px_1px_rgba(255,255,255,0.9)] flex items-center gap-2.5">
        <button
          ref={buttonRef}
          type="button"
          onClick={togglePlay}
          aria-label={
            isPlaying ? CONTENT.music.pauseLabel : CONTENT.music.playLabel
          }
          title={
            isPlaying ? CONTENT.music.pauseLabel : CONTENT.music.playLabel
          }
          aria-pressed={isPlaying}
          className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-full bg-[#1A0B22]/90 hover:bg-[#8A00B8] active:scale-95 text-white shadow-[0_2px_8px_rgba(10,0,16,0.22),inset_0_1px_0_rgba(255,255,255,0.25)] flex items-center justify-center transition-all duration-200 shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A00B8] cursor-pointer"
        >
          {isPlaying ? (
            <Pause className="w-4 h-4 fill-current" aria-hidden="true" />
          ) : (
            <Play
              className="w-4 h-4 fill-current translate-x-0.5"
              aria-hidden="true"
            />
          )}
        </button>

        <div className="min-w-0 flex flex-col justify-center">
          <p className="text-xs font-semibold text-[#1A0B22] truncate leading-tight">
            {MUSIC_TITLE}
          </p>
          <p className="text-[10px] font-medium text-[#6B5B75] truncate leading-tight">
            {MUSIC_ARTIST}
          </p>
        </div>
      </div>
    </div>
  );
}
