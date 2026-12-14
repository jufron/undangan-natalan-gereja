import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { ENABLE_MUSIC, MUSIC_SRC } from "../config/event";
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
      window.removeEventListener("pointerdown", handleFirstInteraction);
      window.removeEventListener("keydown", handleFirstInteraction);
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
          window.addEventListener("pointerdown", handleFirstInteraction, {
            passive: true,
          });
          window.addEventListener("keydown", handleFirstInteraction);
        }
      }
    };

    function handleFirstInteraction(event) {
      if (
        event.type === "pointerdown" &&
        buttonRef.current &&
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
    <div className="fixed bottom-5 right-5 z-40">
      <audio
        ref={audioRef}
        src={MUSIC_SRC}
        loop
        preload="auto"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onError={() => setIsAvailable(false)}
      />
      <button
        ref={buttonRef}
        type="button"
        onClick={togglePlay}
        aria-label={
          isPlaying ? CONTENT.music.pauseLabel : CONTENT.music.playLabel
        }
        aria-pressed={isPlaying}
        className="w-12 h-12 rounded-full bg-white text-[#8A00B8] border border-[#E9E6EC] shadow-md hover:border-[#8A00B8] flex items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A00B8] cursor-pointer"
      >
        {isPlaying ? (
          <Pause className="w-5 h-5" aria-hidden="true" />
        ) : (
          <Play className="w-5 h-5 translate-x-0.5" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
