import { useLang } from "@/lib/i18n";

// The pictures on the guide cards: one small worked example per card, drawn the way the game
// draws its own views — the plan from overhead, the elevation from the side with no depth — and
// looping, so the card shows the thing happening rather than describing it. Decoration only: the
// engine never reads any of it. With reduced motion the loops are left out and each scene stands
// at its telling moment.

const STILL = typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

// The scenes' colours: the members' own (see MEMBER_TYPES), the site's, and the card's marks.
const C = {
  plywood: "#d9ad6c",
  bricks: "#bf5b3f",
  glass: "#8fc3c9",
  pipes: "#9aa7ae",
  steel: "#5f6f7c",
  cement: "#c9bfa8",
  basalt: "#4b4542",
  slab: "#cfc8bc",
  ground: "#6f655a",
  plate: "#e9e4d8",
  ochre: "#e39a2c",
  ink: "#14191d",
  label: "#f1ece2",
  ok: "#7cc36a",
  bad: "#ef5b45",
};

const A = (p) => (STILL ? null : <animate repeatCount="indefinite" {...p} />);
const AT = (p) => (STILL ? null : <animateTransform attributeName="transform" repeatCount="indefinite" {...p} />);
const AM = (p) => (STILL ? null : <animateMotion repeatCount="indefinite" {...p} />);

function Box({ x, y, w, h, fill, dashed = false, opacity = 1, children }) {
  return (
    <g opacity={opacity}>
      <rect x={x} y={y} width={w} height={h} rx="1.5" fill={fill} stroke={C.ink} strokeWidth="1.5" strokeDasharray={dashed ? "6 4" : undefined} />
      <rect x={x + 1} y={y + 1} width={w - 2} height={Math.min(4, h / 3)} fill="#fff" opacity="0.25" />
      {children}
    </g>
  );
}

// The worker from the side, feet at the origin: boots, hi-vis vest, face and hard hat.
function Worker({ x = 0, y = 0 }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="-6" y="-13" width="5" height="13" rx="1" fill="#2f3a44" />
      <rect x="1" y="-13" width="5" height="13" rx="1" fill="#2f3a44" />
      <rect x="-8" y="-32" width="16" height="20" rx="3" fill="#e8762c" stroke={C.ink} strokeWidth="1" />
      <rect x="-8" y="-24" width="16" height="3" fill="#f3e06a" />
      <circle cx="0" cy="-38" r="6.5" fill="#f0c9a0" stroke={C.ink} strokeWidth="1" />
      <path d="M-9 -40 a9 8 0 0 1 18 0 z" fill="#f2c230" stroke={C.ink} strokeWidth="1" />
    </g>
  );
}

// The worker from overhead: the hard hat, ringed so it reads on any floor.
function WorkerTop({ x = 0, y = 0 }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r="11" fill="none" stroke={C.ochre} strokeWidth="2" opacity="0.6" />
      <circle r="7" fill="#f2c230" stroke={C.ink} strokeWidth="1.5" />
    </g>
  );
}

function Label({ x, y, children, anchor = "middle", color = C.label, size = 15 }) {
  return (
    <text
      x={x}
      y={y}
      textAnchor={anchor}
      fontSize={size}
      fontWeight="700"
      fill={color}
      stroke="#1d252b"
      strokeWidth="4"
      paintOrder="stroke"
      strokeLinejoin="round"
    >
      {children}
    </text>
  );
}

// A round check (it works) or cross (it doesn't).
function Mark({ x, y, ok }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r="15" fill={ok ? C.ok : C.bad} stroke={C.ink} strokeWidth="1.5" />
      {ok ? (
        <path d="M-7 0 l5 5 l9 -10" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <path d="M-6 -6 l12 12 M6 -6 l-12 12" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" />
      )}
    </g>
  );
}

// The elevation's backdrop: a dusk sky and the ground line at `ground`.
function Sky({ x = 0, w = 480, ground = 250 }) {
  return (
    <g>
      <rect x={x} y="0" width={w} height={ground} fill="url(#ga-sky)" />
      <rect x={x} y={ground} width={w} height={300 - ground} fill={C.ground} />
      <line x1={x} x2={x + w} y1={ground} y2={ground} stroke={C.ink} strokeWidth="1.5" />
    </g>
  );
}

// The plan's backdrop: the site plate with its grid.
function Plate({ x, y, w, h }) {
  return <rect x={x} y={y} width={w} height={h} fill="url(#ga-grid)" stroke="#8a8274" strokeWidth="2" />;
}

function Defs() {
  return (
    <defs>
      <linearGradient id="ga-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#2c3a4b" />
        <stop offset="0.65" stopColor="#7a6476" />
        <stop offset="1" stopColor="#d79a6a" />
      </linearGradient>
      <linearGradient id="ga-lava" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ffd25a" />
        <stop offset="0.25" stopColor="#ff7a1f" />
        <stop offset="1" stopColor="#a8250f" />
      </linearGradient>
      <pattern id="ga-grid" width="20" height="20" patternUnits="userSpaceOnUse">
        <rect width="20" height="20" fill={C.plate} />
        <path d="M20 0 V20 H0" fill="none" stroke="#cfc7b8" strokeWidth="1" />
      </pattern>
      <marker id="ga-head" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
        <path d="M0 0 L10 5 L0 10 z" fill={C.ochre} />
      </marker>
    </defs>
  );
}

// Aim on the plan, click, and it drops; the wheel turns it.
function DropScene({ t }) {
  return (
    <>
      <Plate x={30} y={20} w={330} h={240} />
      <Box x={70} y={160} w={60} h={60} fill={C.bricks} />
      <Box x={230} y={170} w={100} h={60} fill={C.plywood} />
      <g>
        <AT type="translate" values="0 0;120 0;120 0;120 0;0 0" keyTimes="0;0.45;0.55;0.9;1" dur="4s" />
        <rect x="60" y="50" width="100" height="60" fill={C.plywood} fillOpacity="0.45" stroke={C.ochre} strokeWidth="2.5" strokeDasharray="7 4">
          <A attributeName="fill-opacity" values="0.45;0.45;1;1;0.45" keyTimes="0;0.5;0.56;0.9;1" dur="4s" />
        </rect>
        <circle cx="110" cy="80" r="0" fill="none" stroke={C.ochre} strokeWidth="3">
          <A attributeName="r" values="0;0;36;36" keyTimes="0;0.5;0.64;1" dur="4s" />
          <A attributeName="opacity" values="0;1;0;0" keyTimes="0;0.5;0.64;1" dur="4s" />
        </circle>
        <path d="M110 80 l0 22 l6 -6 l5 11 l4 -2 l-5 -11 l8 0 z" fill="#fff" stroke={C.ink} strokeWidth="1.5" strokeLinejoin="round" />
      </g>
      <g transform="translate(420 120)">
        <path d="M-22 6 a22 22 0 1 1 8 15" fill="none" stroke={C.ochre} strokeWidth="4" markerEnd="url(#ga-head)" />
        <rect x="-8" y="-14" width="16" height="26" rx="8" fill="#e8e4dc" stroke={C.ink} strokeWidth="1.5" />
        <line x1="0" y1="-10" x2="0" y2="-3" stroke={C.ink} strokeWidth="2.5" strokeLinecap="round" />
      </g>
      <Label x={420} y={175}>{t("art.drop.wheel")}</Label>
      <Label x={195} y={288}>{t("art.drop.aim")}</Label>
    </>
  );
}

// Walk, step up onto a slab, jump onto a block.
function ClimbScene({ t }) {
  const path = "M60 250 L140 250 L150 238 L240 238 Q 290 130 325 190";
  return (
    <>
      <Sky />
      <Box x={150} y={238} w={100} h={12} fill={C.plywood} />
      <Box x={290} y={190} w={70} h={60} fill={C.bricks} />
      <path d={path} fill="none" stroke={C.label} strokeWidth="2" strokeDasharray="3 6" opacity="0.6" />
      <g transform={STILL ? "translate(325 190)" : undefined}>
        <AM path={path} dur="4s" keyPoints="0;1;1" keyTimes="0;0.75;1" calcMode="linear" />
        <Worker />
      </g>
      <Label x={95} y={285}>{t("art.climb.walk")}</Label>
      <Label x={285} y={120}>{t("art.climb.jump")}</Label>
    </>
  );
}

// Walk off the end of a face and the drone swings round to the next one.
function TurnScene({ t }) {
  const path = "M200 196 L316 196 L316 90";
  return (
    <>
      <rect x="0" y="0" width="480" height="300" fill="#2a3238" />
      <rect x="180" y="60" width="120" height="120" fill="#4a535b" stroke={C.ink} strokeWidth="2" />
      <Box x={192} y={72} w={50} h={36} fill={C.plywood} />
      <Box x={250} y={120} w={38} h={46} fill={C.bricks} />
      <Box x={196} y={130} w={40} h={38} fill={C.cement} />
      <text x="240" y="196" dy="18" textAnchor="middle" fontSize="12" fill="#aeb7c0">{t("face.front")}</text>
      <text x="332" y="62" textAnchor="start" fontSize="12" fill="#aeb7c0">{t("face.right")}</text>
      <path d={path} fill="none" stroke={C.ochre} strokeWidth="2.5" strokeDasharray="4 6" markerEnd="url(#ga-head)" opacity="0.8" />
      <g>
        <AT type="rotate" values="0 240 120;0 240 120;-90 240 120;-90 240 120" keyTimes="0;0.5;0.68;1" dur="5s" />
        <g transform="translate(240 262)">
          <path d="M0 -10 L-62 -66 L62 -66 Z" fill={C.ochre} opacity="0.16" />
          <rect x="-16" y="-9" width="32" height="18" rx="4" fill="#2e363d" stroke={C.ochre} strokeWidth="2" />
          <circle r="5" fill="#9fe08a" />
          <line x1="-22" y1="-12" x2="-12" y2="-12" stroke="#aeb7c0" strokeWidth="2" />
          <line x1="12" y1="-12" x2="22" y2="-12" stroke="#aeb7c0" strokeWidth="2" />
        </g>
      </g>
      <g transform={STILL ? "translate(316 196)" : undefined}>
        <AM path={path} dur="5s" keyPoints="0;0.52;0.52;1;1" keyTimes="0;0.5;0.68;0.95;1" calcMode="linear" />
        <WorkerTop />
      </g>
      <Label x={16} y={30} anchor="start">{t("art.turn.walk")}</Label>
      <Label x={16} y={54} anchor="start">{t("art.turn.drone")}</Label>
    </>
  );
}

// The lava climbs, and gains; what it closes over sets into stone underfoot.
function LavaScene({ t }) {
  return (
    <>
      <Sky ground={300} />
      <Box x={120} y={232} w={240} h={40} fill={C.basalt} />
      <Box x={160} y={196} w={110} h={36} fill={C.basalt} />
      <Box x={290} y={196} w={50} h={36} fill={C.bricks} />
      <Box x={190} y={150} w={60} h={46} fill={C.bricks} />
      <Box x={170} y={138} w={110} h={12} fill={C.plywood} />
      <Worker x={225} y={138} />
      <g>
        <AT type="translate" values="0 34;0 -6;0 34" dur="6s" />
        <path d="M0 240 q20 -8 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 V320 H0 Z" fill="url(#ga-lava)" opacity="0.95" />
        <circle cx="90" cy="232" r="3" fill="#ffd25a">
          <A attributeName="cy" values="236;200" dur="1.6s" />
          <A attributeName="opacity" values="1;0" dur="1.6s" />
        </circle>
        <circle cx="400" cy="232" r="2.5" fill="#ffd25a">
          <A attributeName="cy" values="236;196" dur="2.1s" />
          <A attributeName="opacity" values="1;0" dur="2.1s" />
        </circle>
      </g>
      {[0, 1, 2].map((i) => (
        <path key={i} d={`M400 ${150 - i * 22} l14 -12 l14 12`} fill="none" stroke={C.ochre} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
          <A attributeName="opacity" values="0.2;1;0.2" dur="1.2s" begin={`${i * 0.2}s`} />
        </path>
      ))}
      <Label x={240} y={30}>{t("art.lava.rise")}</Label>
      <Label x={240} y={54} size={13}>{t("art.lava.stone")}</Label>
    </>
  );
}

// Far off in the plan, right overhead on the drone: the drone has no near or far.
function CaughtScene({ t }) {
  return (
    <>
      <rect x="0" y="0" width="480" height="300" fill="#2a3238" />
      <Plate x={15} y={34} w={210} h={226} />
      <Box x={90} y={56} w={70} h={34} fill={C.plywood} />
      <line x1="125" y1="96" x2="125" y2="222" stroke={C.ochre} strokeWidth="2.5" strokeDasharray="5 5" />
      <WorkerTop x={125} y={238} />
      <Label x={120} y={24} size={13}>{t("card.where.plan")}</Label>
      <Sky x={255} w={210} ground={250} />
      <rect x="255" y="34" width="210" height="226" fill="none" stroke="#8a8274" strokeWidth="2" />
      <Worker x={360} y={250} />
      <g>
        <AT type="translate" values="0 -140;0 0;0 0" keyTimes="0;0.5;1" dur="3s" />
        <Box x={325} y={190} w={70} h={14} fill={C.plywood} />
      </g>
      <circle cx="360" cy="200" r="0" fill="none" stroke={C.bad} strokeWidth="4">
        <A attributeName="r" values="0;0;26;26" keyTimes="0;0.5;0.62;1" dur="3s" />
        <A attributeName="opacity" values="0;1;0;0" keyTimes="0;0.5;0.62;1" dur="3s" />
      </circle>
      <Label x={360} y={24} size={13}>{t("card.where.elevation")}</Label>
      <Label x={120} y={288}>{t("art.caught.plan")}</Label>
      <Label x={360} y={288} color="#ffb4a6">{t("art.caught.drone")}</Label>
    </>
  );
}

// Turning back: the drone swings round to the next face, but a member already stands where the
// worker would come in there, so it swings straight back and the worker stays put.
function TurnBackScene({ t }) {
  return (
    <>
      <rect x="0" y="0" width="480" height="300" fill="#2a3238" />
      <rect x="180" y="60" width="120" height="120" fill="#4a535b" stroke={C.ink} strokeWidth="2" />
      <Box x={192} y={72} w={50} h={36} fill={C.plywood} />
      <Box x={196} y={130} w={40} h={38} fill={C.cement} />
      {/* the member standing where the worker would arrive on the right face */}
      <Box x={302} y={128} w={30} h={48} fill={C.bricks} />
      <Mark x={346} y={118} ok={false} />
      <text x="240" y="196" dy="18" textAnchor="middle" fontSize="12" fill="#aeb7c0">{t("face.front")}</text>
      <path d="M316 190 Q 340 150 316 140" fill="none" stroke={C.bad} strokeWidth="2.5" strokeDasharray="4 5" opacity="0.8" />
      <g>
        <AT type="rotate" values="0 240 120;0 240 120;-90 240 120;-90 240 120;0 240 120;0 240 120" keyTimes="0;0.2;0.4;0.5;0.7;1" dur="4s" />
        <g transform="translate(240 262)">
          <path d="M0 -10 L-62 -66 L62 -66 Z" fill={C.ochre} opacity="0.16" />
          <rect x="-16" y="-9" width="32" height="18" rx="4" fill="#2e363d" stroke={C.ochre} strokeWidth="2" />
          <circle r="5" fill="#9fe08a" />
        </g>
      </g>
      <WorkerTop x={316} y={196} />
      <Label x={16} y={30} anchor="start">{t("art.turnBack.blocked")}</Label>
      <Label x={16} y={54} anchor="start" color="#ffb4a6">{t("art.turnBack.back")}</Label>
    </>
  );
}

// A pencilled floor slab overhead: the worker jumps and bumps their hard hat on it. The way past
// is somewhere else — the card only hints at it.
function SlabHintScene({ t }) {
  return (
    <>
      <Sky />
      <Box x={0} y={104} w={480} h={16} fill={C.slab} dashed opacity={0.8} />
      <Box x={170} y={180} w={140} h={70} fill={C.bricks} />
      <g>
        <AT type="translate" values="0 0;0 -14;0 0;0 0;0 -14;0 0;0 0" keyTimes="0;0.12;0.24;0.4;0.52;0.64;1" dur="3s" />
        <Worker x={240} y={180} />
      </g>
      {[0, 0.4].map((b) => (
        <g key={b} opacity="0">
          <A attributeName="opacity" values="0;0;1;0;0" keyTimes={`0;${b + 0.1};${b + 0.12};${b + 0.24};1`} dur="3s" />
          <path
            d="M0 -14 L4 -5 L13 -6 L7 1 L12 9 L3 6 L0 14 L-3 6 L-12 9 L-7 1 L-13 -6 L-4 -5 Z"
            transform="translate(240 124)"
            fill="#ffd25a"
            stroke={C.ink}
            strokeWidth="1"
          />
        </g>
      ))}
      <text x="240" y="76" textAnchor="middle" fontSize="54" fontWeight="800" fill={C.ochre} stroke="#1d252b" strokeWidth="5" paintOrder="stroke">
        ?
        <A attributeName="opacity" values="0.5;1;0.5" dur="1.5s" />
      </text>
      <path d="M330 220 C 420 220 440 170 440 140" fill="none" stroke={C.ochre} strokeWidth="4" strokeDasharray="6 6" markerEnd="url(#ga-head)">
        <A attributeName="stroke-dashoffset" values="24;0" dur="1s" />
      </path>
      <Label x={240} y={285}>{t("art.slabHint.bump")}</Label>
    </>
  );
}

// Cement settles level wherever it lands — where a slab hanging past its support tips over.
function CementScene({ t }) {
  return (
    <>
      <Sky />
      <line x1="240" y1="0" x2="240" y2="300" stroke="#1d252b" strokeWidth="4" />
      <Box x={50} y={190} w={60} h={60} fill={C.bricks} />
      <g>
        <AT type="rotate" values="0 110 190;0 110 190;26 110 190;26 110 190" keyTimes="0;0.3;0.6;1" dur="3.5s" />
        <Box x={70} y={178} w={140} h={12} fill={C.plywood} />
      </g>
      <Mark x={210} y={110} ok={false} />
      <Box x={270} y={190} w={60} h={60} fill={C.bricks} />
      <Box x={300} y={150} w={80} h={40} fill={C.cement} />
      <Mark x={440} y={110} ok />
      <Label x={120} y={285}>{t("art.cement.other")}</Label>
      <Label x={360} y={285}>{t("art.cement.self")}</Label>
    </>
  );
}

// Glass on two piers: a heavy beam comes down and goes straight through it.
function GlassScene({ t }) {
  return (
    <>
      <Sky />
      <Box x={110} y={190} w={40} h={60} fill={C.bricks} />
      <Box x={330} y={190} w={40} h={60} fill={C.bricks} />
      <g>
        <A attributeName="opacity" values="1;1;0;0" keyTimes="0;0.4;0.42;1" dur="4s" />
        <Box x={110} y={178} w={260} h={12} fill={C.glass} />
      </g>
      <g opacity="0">
        <A attributeName="opacity" values="0;0;1;0;0" keyTimes="0;0.4;0.42;0.85;1" dur="4s" />
        <AT type="translate" values="0 0;0 0;0 56" keyTimes="0;0.42;1" dur="4s" />
        {[
          "M170 180 l14 -4 l-4 12 z",
          "M206 176 l18 6 l-12 8 z",
          "M246 180 l10 -6 l6 12 z",
          "M282 178 l16 2 l-8 10 z",
          "M318 182 l12 -8 l2 12 z",
        ].map((d) => (
          <path key={d} d={d} fill={C.glass} stroke="#e8f6f8" strokeWidth="1" />
        ))}
      </g>
      <g>
        <AT type="translate" values="0 -150;0 0;0 72;0 72" keyTimes="0;0.4;0.55;1" dur="4s" />
        <Box x={190} y={154} w={100} h={24} fill={C.steel} />
      </g>
      <Label x={240} y={30}>{t("art.glass.break")}</Label>
      <Label x={240} y={285}>{t("art.glass.slip")}</Label>
    </>
  );
}

// A strapped pipe bundle: a heavy member lands on it and it bursts open, low and wide.
function PipesScene({ t }) {
  const bundle = [];
  for (const cy of [239, 217]) for (const cx of [218, 240, 262]) bundle.push([cx, cy]);
  return (
    <>
      <Sky />
      <g>
        <A attributeName="opacity" values="1;1;0;0" keyTimes="0;0.4;0.44;1" dur="4s" />
        {bundle.map(([cx, cy]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="11" fill={C.pipes} stroke={C.ink} strokeWidth="1.5" />
        ))}
        <rect x="205" y="204" width="70" height="46" fill="none" stroke={C.ochre} strokeWidth="3" />
      </g>
      <g opacity="0">
        <A attributeName="opacity" values="0;0;1;1" keyTimes="0;0.4;0.44;1" dur="4s" />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <circle key={i} cx={185 + i * 22} cy="239" r="11" fill={C.pipes} stroke={C.ink} strokeWidth="1.5" />
        ))}
      </g>
      <g>
        <AT type="translate" values="0 -150;0 0;0 22;0 22" keyTimes="0;0.4;0.47;1" dur="4s" />
        <Box x={210} y={156} w={60} h={50} fill={C.bricks} />
      </g>
      <Label x={240} y={30}>{t("art.pipes.spread")}</Label>
    </>
  );
}

// Two members let go together: the heavy one is down well before the light one.
function HeavyScene({ t }) {
  return (
    <>
      <Sky />
      <line x1="240" y1="0" x2="240" y2="250" stroke="#1d252b" strokeWidth="2" strokeDasharray="4 6" />
      <g>
        <AT type="translate" values="0 -170;0 0;0 0" keyTimes="0;0.85;1" dur="3.5s" />
        <Box x={70} y={238} w={100} h={12} fill={C.plywood} />
      </g>
      <g>
        <AT type="translate" values="0 -170;0 0;0 0" keyTimes="0;0.4;1" dur="3.5s" />
        <Box x={300} y={226} w={120} h={24} fill={C.steel} />
      </g>
      <Label x={120} y={30}>{t("art.heavy.light")}</Label>
      <Label x={360} y={30}>{t("art.heavy.heavy")}</Label>
      <Label x={240} y={285}>{t("art.heavy.warn")}</Label>
    </>
  );
}

const SCENES = {
  drop: DropScene,
  climb: ClimbScene,
  turn: TurnScene,
  edge: TurnScene,
  lava: LavaScene,
  caught: CaughtScene,
  turnBack: TurnBackScene,
  slabHint: SlabHintScene,
  matGlass: GlassScene,
  matPipes: PipesScene,
  matCement: CementScene,
  matHeavy: HeavyScene,
};

// The text drawn inside a scene is sized for the card; at the bubble's thumbnail size (`small`)
// it would be specks, so it is left out and the bubble's own text says it.
const NO_TEXT = () => "";

// (Decorative: the card's or bubble's text beside it says the same thing in words.)
export default function GuideArt({ id, small = false }) {
  const { t } = useLang();
  const Scene = SCENES[id];
  if (!Scene) return null;
  return (
    <svg viewBox="0 0 480 300" className="block h-auto w-full" aria-hidden="true" style={{ fontFamily: "inherit" }}>
      <Defs />
      <Scene t={small ? NO_TEXT : t} />
    </svg>
  );
}
