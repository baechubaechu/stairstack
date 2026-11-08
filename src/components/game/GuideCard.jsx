import { useEffect, useRef } from "react";
import GuideArt from "@/components/game/GuideArt";
import NextBlockPreview from "@/components/game/NextBlockPreview";
import { useLang } from "@/lib/i18n";

// How long a card stays up before a key can close it, in ms: a player mashing Space to jump
// shouldn't throw away a card they never saw.
const ARM_MS = 600;

// The keys or buttons each step is about, shown as key caps under the text.
const KEYS = {
  drop: ["card.key.click", "card.key.wheel"],
  climb: ["A", "D", "W", "Space"],
  turn: ["A", "D"],
  edge: ["A", "D"],
};

// The cab in miniature — the drone monitor and the queue on the left, the cab window on the
// right, the console along the bottom — with the part the card is about lit in ochre, so the
// player knows where to look once the card is gone.
function ScreenMap({ target }) {
  const { t } = useLang();
  const lit = (on) => (on ? { fill: "rgba(227,154,44,0.28)", stroke: "#e39a2c", strokeWidth: 2.5 } : { fill: "#3a434b", stroke: "#1b2025", strokeWidth: 1 });
  return (
    <svg viewBox="0 0 220 128" className="h-auto w-[150px] shrink-0" role="img" aria-label={t(`card.where.${target}`)}>
      <rect x="1" y="1" width="218" height="126" rx="5" fill="#232a30" />
      <rect x="8" y="6" width="204" height="8" rx="2" fill="#2e363d" />
      <rect x="8" y="19" width="100" height="64" rx="3" {...lit(target === "elevation")} />
      <rect x="8" y="87" width="100" height="16" rx="2" fill="#2e363d" />
      <rect x="113" y="19" width="99" height="84" rx="3" {...lit(target === "plan")} />
      <rect x="8" y="108" width="204" height="14" rx="2" fill="#2e363d" />
    </svg>
  );
}

function KeyCap({ children }) {
  return (
    <kbd className="inline-flex min-w-[44px] items-center justify-center rounded-[4px] border border-[#2a2f33]/50 bg-[#fbf8f2] px-3 py-1.5 font-mono text-[15px] font-bold text-[#2a2f33] shadow-[0_3px_0_rgba(42,47,51,0.45)]">
      {children}
    </kbd>
  );
}

// A guide card over the whole screen while the run stands still. On the left, a worked example
// playing on a loop (GuideArt) and a line saying it in words; on the right, what the card is (a
// guide step, a tip, a new material, a warning), its title and the one or two lines that matter,
// the keys, where on screen it happens (or the material itself, turning), and a button to go on.
// Enter, Space or Esc closes it too, once it has been up long enough to be seen.
export default function GuideCard({ card, total, onClose, onSkip }) {
  const { t } = useLang();
  const opened = useRef(performance.now());
  const buttonRef = useRef(null);

  useEffect(() => {
    opened.current = performance.now();
    buttonRef.current?.focus({ preventScroll: true });
  }, [card.id]);

  // Caught before the game's own key handling: while the card is up no key walks, jumps or opens
  // the pause menu, and the closing keys close it.
  useEffect(() => {
    const down = (e) => {
      e.stopPropagation();
      if (e.code === "Space" || e.code === "Enter" || e.code === "Escape") {
        e.preventDefault();
        if (!e.repeat && performance.now() - opened.current >= ARM_MS) onClose();
      }
    };
    window.addEventListener("keydown", down, true);
    return () => window.removeEventListener("keydown", down, true);
  }, [onClose]);

  const tag =
    card.kind === "step"
      ? t("guide.stepOf", { n: card.index + 1, total })
      : card.kind === "caught"
        ? t("card.warning")
        : card.member
          ? t("card.newMaterial")
          : t("guide.tip");
  const body = t(card.id === "tip" ? "guide.tipArrow" : `guide.${card.id}`);
  const keys = KEYS[card.id];

  return (
    <div
      data-testid="guide-card"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-card-title"
      className="fixed inset-0 z-30 flex items-center justify-center bg-cab/80 p-3 backdrop-blur-[3px] sm:p-6 lg:p-10"
    >
      <div className="grid max-h-full w-full max-w-[1280px] overflow-y-auto rounded-[4px] shadow-[0_18px_50px_rgba(0,0,0,0.55)] lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        {/* the worked example */}
        <figure className="flex flex-col justify-center gap-3 bg-[#1d252b] p-4 sm:p-6">
          <div className="overflow-hidden rounded-[3px] border border-black/60 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)]">
            <GuideArt id={card.id} />
          </div>
          <figcaption className="flex items-start gap-3 text-[16px] leading-snug text-[#f1ece2] sm:text-[17px]">
            <span className="mt-0.5 shrink-0 rounded-[2px] bg-ochre px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#1a1d20]">
              {t("card.example")}
            </span>
            <span>{t(`card.example.${card.id}`)}</span>
          </figcaption>
        </figure>

        {/* what it is, and the way on */}
        <div className="paper-sheet flex flex-col px-6 pb-6 pt-6 sm:px-8 sm:pt-8">
          <span className={`dymo self-start text-[12px] ${card.kind === "caught" ? "bg-danger" : ""}`}>{tag}</span>
          <h2 id="guide-card-title" className="mt-4 font-sign text-[36px] leading-tight sm:text-[44px]">
            {t(`card.title.${card.id}`)}
          </h2>
          <p className="mt-3 text-[18px] leading-relaxed text-[#2a2f33] sm:text-[19px]">{body}</p>
          {keys ? (
            <div className="mt-5 flex flex-wrap items-center gap-2">
              {keys.map((k) => (
                <KeyCap key={k}>{k.startsWith("card.") ? t(k) : k}</KeyCap>
              ))}
            </div>
          ) : null}
          <div className="mt-6 flex items-center gap-4 rounded-[3px] border border-dashed border-[#2a2f33]/30 bg-white/40 p-3">
            {card.member ? (
              <>
                <NextBlockPreview typeId={card.member} className="h-[84px] w-[84px]" />
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#5b636b]">{t("card.newMaterial")}</p>
                  <p className="text-[20px] font-bold">{t(`member.${card.member}`)}</p>
                </div>
              </>
            ) : (
              <>
                <ScreenMap target={card.target} />
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#5b636b]">{t("card.where")}</p>
                  <p className="text-[20px] font-bold">{t(`card.where.${card.target}`)}</p>
                </div>
              </>
            )}
          </div>
          <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-7">
            {card.kind === "step" ? (
              <button
                type="button"
                data-testid="guide-card-skip"
                onClick={onSkip}
                className="font-mono text-[12px] text-[#5b636b] underline hover:text-[#2a2f33]"
              >
                {t("card.skip")}
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-3">
              <span className="hidden font-mono text-[11px] text-[#5b636b] sm:inline">{t("card.hint")}</span>
              <button
                ref={buttonRef}
                type="button"
                data-testid="guide-card-ok"
                onClick={onClose}
                className="rounded-[4px] border border-black/70 bg-ochre px-8 py-3 font-mono text-[15px] font-bold uppercase tracking-[0.12em] text-[#1a1d20] shadow-[0_3px_0_#11161a] hover:brightness-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2a2f33] active:translate-y-[3px] active:shadow-none"
              >
                {t("card.ok")}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
