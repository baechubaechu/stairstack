import { useEffect, useRef } from "react";
import GuideArt from "@/components/game/GuideArt";
import { useLang } from "@/lib/i18n";

// How long a card stays up before a key can close it, in ms: a player mashing Space to jump
// shouldn't throw away a card they never saw.
const ARM_MS = 600;

// The cards (see guide.js for when each comes up). Each is a short line under its title and one
// or more worked examples side by side: a looping picture (GuideArt), where on screen it happens,
// what to do, and the keys for it.
const CARDS = {
  basics: {
    tag: "card.tag.guide",
    panels: [
      { art: "drop", where: "plan", text: "card.basics.drop", keys: ["card.key.click", "card.key.wheel"] },
      { art: "climb", where: "elevation", text: "card.basics.climb", keys: ["A", "D", "W", "Space"] },
      { art: "caught", where: "elevation", text: "card.basics.head", danger: true },
    ],
  },
  turn: {
    tag: "card.tag.guide",
    panels: [
      { art: "turn", where: "elevation", text: "card.turn.walk", keys: ["A", "D"] },
      { art: "turnBack", where: "elevation", text: "card.turn.back" },
    ],
  },
  slab: {
    tag: "card.tag.hint",
    panels: [{ art: "slabHint", where: "elevation", text: "card.slab.hint", strong: true }],
  },
};

const WIDTH = { 1: "max-w-[760px]", 2: "max-w-[1100px]", 3: "max-w-[1320px]" };
const COLS = { 1: "", 2: "md:grid-cols-2", 3: "md:grid-cols-3" };

function KeyCap({ children }) {
  return (
    <kbd className="inline-flex min-w-[36px] items-center justify-center rounded-[4px] border border-[#2a2f33]/50 bg-[#fbf8f2] px-2.5 py-1 font-mono text-[13px] font-bold text-[#2a2f33] shadow-[0_2px_0_rgba(42,47,51,0.45)]">
      {children}
    </kbd>
  );
}

// One worked example: the picture, then which view it happens in, what to do, and the keys.
function Panel({ panel, n, numbered }) {
  const { t } = useLang();
  return (
    <figure className="flex min-w-0 flex-col overflow-hidden rounded-[3px] border border-[#2a2f33]/25 bg-white/50">
      <div className="border-b border-black/50 bg-[#1d252b]">
        <GuideArt id={panel.art} />
      </div>
      <figcaption className="flex flex-1 flex-col gap-2 p-3.5">
        <div className="flex items-center gap-2">
          {numbered ? (
            <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full font-mono text-[12px] font-bold text-white ${panel.danger ? "bg-danger" : "bg-[#2a2f33]"}`}>
              {n}
            </span>
          ) : null}
          <span className="rounded-[2px] bg-[#2a2f33]/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#5b636b]">
            {t(`card.where.${panel.where}`)}
          </span>
        </div>
        <p
          className={`leading-snug ${
            panel.danger ? "text-[16px] font-semibold text-[#a3200f]" : panel.strong ? "text-[22px] font-bold text-[#8a4f05]" : "text-[16px] text-[#2a2f33]"
          }`}
        >
          {t(panel.text)}
        </p>
        {panel.keys ? (
          <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
            {panel.keys.map((k) => (
              <KeyCap key={k}>{k.startsWith("card.") ? t(k) : k}</KeyCap>
            ))}
          </div>
        ) : null}
      </figcaption>
    </figure>
  );
}

// A guide card over the whole screen while the run stands still: what it is, a title and one
// line, the worked examples, and a button to go on. Enter, Space or Esc closes it too, once it
// has been up long enough to be seen.
export default function GuideCard({ card, onClose, onSkip }) {
  const { t } = useLang();
  const opened = useRef(performance.now());
  const buttonRef = useRef(null);
  const def = CARDS[card.id];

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

  if (!def) return null;
  const n = def.panels.length;

  return (
    <div
      data-testid="guide-card"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-card-title"
      className="fixed inset-0 z-30 flex items-center justify-center bg-cab/80 p-3 backdrop-blur-[3px] sm:p-6"
    >
      <div className={`paper-sheet max-h-full w-full overflow-y-auto rounded-[4px] px-5 pb-5 pt-5 shadow-[0_18px_50px_rgba(0,0,0,0.55)] sm:px-7 sm:pt-6 ${WIDTH[n]}`}>
        <span className="dymo text-[12px]">{t(def.tag)}</span>
        <h2 id="guide-card-title" className="mt-3 font-sign text-[34px] leading-tight sm:text-[40px]">
          {t(`card.title.${card.id}`)}
        </h2>
        <p className="mt-1.5 text-[17px] leading-relaxed text-[#2a2f33] sm:text-[18px]">{t(`card.body.${card.id}`)}</p>

        <div className={`mt-5 grid gap-4 ${COLS[n]}`}>
          {def.panels.map((p, i) => (
            <Panel key={p.art} panel={p} n={i + 1} numbered={n > 1} />
          ))}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          {card.id !== "slab" ? (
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
  );
}
