import GuideArt from "@/components/game/GuideArt";
import { useLang } from "@/lib/i18n";

// One guide prompt, laid over the top of the view it is about: the step count while the first
// steps run, what to do, and a way out. A step's bubble is the reminder after its card; the lava
// warning and the tips have no card, so theirs plays its worked example small beside the text.
export default function GuideBubble({ guide }) {
  const { t } = useLang();
  if (!guide.id) return null;
  const art = guide.index < 0 || guide.id === "lava";
  return (
    <div data-testid="guide-bubble" className="pointer-events-none absolute inset-x-0 top-3 z-10 flex justify-center px-3">
      <div
        className={`pointer-events-auto flex items-start gap-3 rounded-lg border border-ochre/60 bg-card/95 px-3.5 py-2.5 shadow-lg ${art ? "max-w-[540px]" : "max-w-[420px]"}`}
      >
        {art ? (
          <div className="w-[150px] shrink-0 overflow-hidden rounded-[3px] border border-black/50">
            <GuideArt id={guide.id} small />
          </div>
        ) : null}
        <div className="min-w-0 flex-1">
          <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.22em] text-ochre">
            {guide.index >= 0 ? t("guide.stepOf", { n: guide.index + 1, total: guide.total }) : t("guide.tip")}
          </p>
          <p className="mt-0.5 text-[13px] leading-snug text-foreground">{t(guide.id === "tip" ? "guide.tipArrow" : `guide.${guide.id}`)}</p>
        </div>
        <button
          type="button"
          data-testid="guide-skip"
          className="shrink-0 font-mono text-[10px] text-muted-foreground underline hover:text-foreground"
          onClick={guide.skip}
        >
          {t("guide.skip")}
        </button>
      </div>
    </div>
  );
}
