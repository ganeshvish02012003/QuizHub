import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Pause,
  Play,
  Square,
  Volume2,
  X,
} from "lucide-react";

function isSecureImageUrl(value) {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      (!url.port || url.port === "443")
    );
  } catch {
    return false;
  }
}

function splitSpeechText(text, maxLength = 1800) {
  const chunks = [];
  let remaining = text;

  while (remaining.length > maxLength) {
    let splitAt = remaining.lastIndexOf(" ", maxLength);
    if (splitAt < maxLength / 2) splitAt = maxLength;
    chunks.push(remaining.slice(0, splitAt).trim());
    remaining = remaining.slice(splitAt).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}

function TheoryReaderDialog({ theory, relatedQuizzes, onClose, onStartQuiz }) {
  const [speechState, setSpeechState] = useState("idle");
  const [speechError, setSpeechError] = useState("");
  const speechRunRef = useRef(0);
  const speechStartTimeoutRef = useRef(null);
  const speechSupported =
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined";

  useEffect(() => {
    return () => {
      speechRunRef.current += 1;
      window.clearTimeout(speechStartTimeoutRef.current);
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  if (!theory) return null;

  const contentBlocks = theory.contentBlocks?.length
    ? theory.contentBlocks
    : [{ type: "text", text: theory.content }];
  const textContent = contentBlocks
    .filter((block) => block.type === "text")
    .map((block) => {
      if (block.text?.trim()) return block.text;
      if (!block.html) return "";
      return new DOMParser().parseFromString(block.html, "text/html").body
        .textContent;
    })
    .join(" ");
  const wordCount = textContent.trim().split(/\s+/).filter(Boolean).length;
  const hasVideo = /^[A-Za-z0-9_-]{11}$/.test(theory.videoId || "");

  function speakChunks(chunks, runId, voice, language, chunkIndex = 0) {
    if (runId !== speechRunRef.current) return;
    if (chunkIndex >= chunks.length) {
      setSpeechState("idle");
      return;
    }

    const utterance = new SpeechSynthesisUtterance(chunks[chunkIndex]);
    utterance.lang = voice?.lang || language;
    if (voice) utterance.voice = voice;
    utterance.onstart = () => {
      if (runId !== speechRunRef.current) return;
      window.clearTimeout(speechStartTimeoutRef.current);
      setSpeechState("speaking");
    };
    utterance.onend = () =>
      speakChunks(chunks, runId, voice, language, chunkIndex + 1);
    utterance.onerror = (event) => {
      if (runId !== speechRunRef.current) return;
      window.clearTimeout(speechStartTimeoutRef.current);
      setSpeechState("idle");
      if (event.error !== "canceled" && event.error !== "interrupted") {
        setSpeechError(
          `Speech failed (${event.error}). Check that your browser or device has a text-to-speech voice installed.`
        );
      }
    };
    window.speechSynthesis.speak(utterance);
  }

  async function startReading() {
    if (!speechSupported) {
      setSpeechError("Read aloud is not supported by this browser.");
      return;
    }

    const text = textContent.trim();
    if (!text) {
      setSpeechError("There is no lesson text to read aloud.");
      return;
    }

    const runId = speechRunRef.current + 1;
    speechRunRef.current = runId;
    const language = /[\u0900-\u097f]/.test(text)
      ? "hi-IN"
      : navigator.language || "en-US";
    setSpeechError("");
    setSpeechState("starting");

    let voices = window.speechSynthesis.getVoices();
    if (voices.length === 0) {
      voices = await new Promise((resolve) => {
        const timeout = window.setTimeout(() => {
          window.speechSynthesis.removeEventListener("voiceschanged", onVoices);
          resolve(window.speechSynthesis.getVoices());
        }, 1500);
        const onVoices = () => {
          window.clearTimeout(timeout);
          window.speechSynthesis.removeEventListener(
            "voiceschanged",
            onVoices
          );
          resolve(window.speechSynthesis.getVoices());
        };
        window.speechSynthesis.addEventListener("voiceschanged", onVoices, {
          once: true,
        });
      });
    }

    if (runId !== speechRunRef.current) return;

    const preferredLanguage = language.split("-")[0].toLowerCase();
    const voice =
      voices.find(
        (candidate) =>
          candidate.lang.toLowerCase() === language.toLowerCase()
      ) ||
      voices.find(
        (candidate) =>
          candidate.lang.split("-")[0].toLowerCase() === preferredLanguage
      ) ||
      voices.find((candidate) => candidate.default) ||
      voices[0];
    const speechLanguage = voice?.lang || language;
    const chunks = splitSpeechText(text);
    speakChunks(chunks, runId, voice, speechLanguage);
    speechStartTimeoutRef.current = window.setTimeout(() => {
      if (runId !== speechRunRef.current) return;
      window.speechSynthesis.cancel();
      setSpeechState("idle");
      setSpeechError(
        "Speech did not start. Check your device's text-to-speech settings and try again."
      );
    }, 10000);
  }

  function toggleReading() {
    if (!speechSupported) return;

    if (speechState === "paused") {
      window.speechSynthesis.resume();
      setSpeechState("speaking");
    } else if (speechState === "speaking" || speechState === "starting") {
      if (speechState === "starting") return;
      window.speechSynthesis.pause();
      setSpeechState("paused");
    } else {
      startReading();
    }
  }

  function stopReading() {
    speechRunRef.current += 1;
    window.clearTimeout(speechStartTimeoutRef.current);
    if (speechSupported) window.speechSynthesis.cancel();
    setSpeechState("idle");
  }

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-white">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="theory-title"
        className="min-h-full w-full"
      >
        <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
            <p className="flex items-center gap-2 text-sm font-semibold text-violet-600">
              <BookOpen size={17} />
              {theory.subject} · {theory.topic}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="shrink-0 rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              aria-label="Close lesson"
            >
              <X />
            </button>
          </div>
        </header>

        <main className="mx-auto max-w-5xl px-5 py-8 sm:px-8 sm:py-12">
          <h2 id="theory-title" className="text-3xl font-extrabold sm:text-4xl">
            {theory.title}
          </h2>
          <p className="mt-3 max-w-3xl text-slate-600">{theory.description}</p>

          <div className="mt-6 flex flex-wrap items-center gap-3 text-sm">
            <span className="rounded-full bg-violet-50 px-3 py-1 font-semibold text-violet-700">
              {theory.level}
            </span>
            <span className="text-slate-500">{wordCount} words</span>
            <button
              type="button"
              onClick={toggleReading}
              disabled={!speechSupported || !textContent.trim()}
              aria-pressed={speechState === "speaking"}
              className="inline-flex items-center gap-2 rounded-lg border border-violet-200 px-3 py-2 font-semibold text-violet-700 hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {speechState === "speaking" ? (
                <>
                  <Pause size={16} /> Pause
                </>
              ) : speechState === "paused" ? (
                <>
                  <Play size={16} /> Resume
                </>
              ) : speechState === "starting" ? (
                <>Starting...</>
              ) : (
                <>
                  <Volume2 size={16} /> Read aloud
                </>
              )}
            </button>
            {speechState !== "idle" && (
              <button
                type="button"
                onClick={stopReading}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 font-semibold text-slate-600 hover:bg-slate-100"
              >
                <Square size={15} /> Stop
              </button>
            )}
          </div>
          {!speechSupported && (
            <p className="mt-2 text-sm text-slate-500">
              Read aloud is not available in this browser.
            </p>
          )}
          {speechError && (
            <p role="alert" className="mt-2 text-sm text-rose-700">
              {speechError}
            </p>
          )}

          <article className="mt-6 space-y-4 break-words rounded-2xl bg-slate-50 p-5 text-base leading-8 text-slate-700 sm:p-7">
            {contentBlocks.map((block, index) => {
              const isLegacyImage =
                typeof block.image === "string" &&
                /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(
                  block.image
                );
              const imageSource = isSecureImageUrl(block.imageUrl)
                ? block.imageUrl
                : isLegacyImage
                  ? block.image
                  : "";

              if (block.type === "image" && imageSource) {
                return (
                  <figure key={index}>
                    <img
                      src={imageSource}
                      alt={block.alt || "Theory diagram"}
                      className="mx-auto max-h-[34rem] max-w-full rounded-xl object-contain"
                    />
                    {block.alt && (
                      <figcaption className="mt-2 text-center text-sm text-slate-500">
                        {block.alt}
                      </figcaption>
                    )}
                  </figure>
                );
              }
              if (
                block.type === "video" &&
                /^[A-Za-z0-9_-]{11}$/.test(block.videoId || "")
              ) {
                return (
                  <section key={index}>
                    <h3 className="mb-3 text-xl font-bold">Watch the class</h3>
                    <div className="aspect-video overflow-hidden rounded-2xl bg-slate-950">
                      <iframe
                        src={`https://www.youtube-nocookie.com/embed/${block.videoId}`}
                        title={`${theory.title} video lesson`}
                        className="h-full w-full"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        referrerPolicy="strict-origin-when-cross-origin"
                        allowFullScreen
                        loading="lazy"
                      />
                    </div>
                  </section>
                );
              }
              if (block.type === "text") {
                if (block.html) {
                  return (
                    <div
                      key={index}
                      className="theory-rich-content whitespace-pre-wrap [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:mb-3 [&_p:last-child]:mb-0 [&_ul]:list-disc [&_ul]:pl-6"
                      dangerouslySetInnerHTML={{ __html: block.html }}
                    />
                  );
                }
                return (
                  <p key={index} className="whitespace-pre-wrap">
                    {block.text}
                  </p>
                );
              }
              return null;
            })}
          </article>

          {hasVideo && (
            <section className="mt-8">
              <h3 className="mb-3 text-xl font-bold">Watch the class</h3>
              <div className="aspect-video overflow-hidden rounded-2xl bg-slate-950">
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${theory.videoId}`}
                  title={`${theory.title} video lesson`}
                  className="h-full w-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                  loading="lazy"
                />
              </div>
            </section>
          )}

          <section className="mt-8 border-t border-slate-100 pt-6">
            <h3 className="text-xl font-bold">Keep learning with a quiz</h3>
            <p className="mt-1 text-sm text-slate-500">
              Practice what you learned in {theory.subject}.
            </p>
            {relatedQuizzes.length > 0 ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {relatedQuizzes.map((quiz) => (
                  <button
                    key={quiz._id}
                    type="button"
                    onClick={() => onStartQuiz(quiz)}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 text-left transition hover:border-violet-300 hover:bg-violet-50"
                  >
                    <span>
                      <span className="block font-semibold">{quiz.title}</span>
                      <span className="mt-1 block text-sm text-slate-500">
                        {quiz.questionCount} questions · {quiz.level}
                      </span>
                    </span>
                    <ArrowRight
                      className="shrink-0 text-violet-600"
                      size={18}
                    />
                  </button>
                ))}
              </div>
            ) : (
              <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                No quizzes for this subject yet. Explore other quizzes to keep
                learning.
              </p>
            )}
          </section>
        </main>
      </section>
    </div>
  );
}

export default TheoryReaderDialog;
