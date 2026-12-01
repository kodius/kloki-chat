import { createContext, use, type ReactNode } from "react";
import Svg, {
  Circle,
  Defs,
  G,
  Mask,
  Path,
  Pattern,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";

import { AMBER, BLUE, PRIMARY } from "@/lib/tokens";

/**
 * The drawings on both sides of an empty state's circle, and the dotted grid
 * behind it, as the Kloki web app has them
 * (`apps/users/components/empty-state/empty-state-motifs.tsx`, shown on its
 * `/play/no-data` page). The shapes are that file's, on its 240×72 box whose
 * middle holds the circle; they come from the design canvas, so a new one is
 * taken from there, not drawn here. Nothing fits? `generic`.
 */
export type EmptyStateMotif =
  "generic" | "inboxzero" | "team" | "notifications" | "filters" | "loaderror";

/**
 * A motif is drawn twice: first its closed shapes in the card's colour, so
 * the dotted grid stops at their edges, then the shapes themselves.
 */
type Pass = { backing: boolean; tone: string; card: string };
const PassContext = createContext<Pass>({
  backing: false,
  tone: "#000",
  card: "#fff",
});

type Paint = {
  /** Opacity of the tone it is filled with. */
  fill?: number;
  /** Filled with the card's colour instead. */
  card?: boolean;
  /** Another colour than the tone (confetti). */
  color?: string;
  /** Opacity of its outline, when it has one. */
  stroke?: number;
  width?: number;
  dash?: string;
};

/** What a closed shape is painted with in the pass being drawn. */
const usePaint = (paint: Paint) => {
  const pass = use(PassContext);
  if (pass.backing) return { fill: pass.card, stroke: "none" };
  const outlined = paint.stroke !== undefined;
  return {
    fill: paint.card ? pass.card : (paint.color ?? pass.tone),
    // An outline with nothing in it gets a breath of its tone.
    fillOpacity: paint.card ? 1 : (paint.fill ?? (outlined ? 0.08 : 1)),
    stroke: outlined ? (paint.color ?? pass.tone) : "none",
    strokeOpacity: paint.stroke,
    strokeWidth: paint.width,
    strokeDasharray: paint.dash,
  };
};

type BoxProps = Paint & {
  x: number;
  y: number;
  w: number;
  h: number;
  r?: number;
  rotate?: string;
};
const Box = ({ x, y, w, h, r, rotate, ...paint }: BoxProps) => (
  <Rect
    x={x}
    y={y}
    width={w}
    height={h}
    rx={r}
    transform={rotate ? `rotate(${rotate})` : undefined}
    {...usePaint(paint)}
  />
);

type DotProps = Paint & { cx: number; cy: number; r: number };
const Dot = ({ cx, cy, r, ...paint }: DotProps) => (
  <Circle cx={cx} cy={cy} r={r} {...usePaint(paint)} />
);

/** A closed path. */
const Shape = ({ d, ...paint }: Paint & { d: string }) => (
  <Path d={d} {...usePaint(paint)} />
);

/** An open path: a line, drawn only in the tone's pass. */
const Line = (props: {
  d: string;
  opacity?: number;
  width: number;
  dash?: string;
  color?: string;
}) => {
  const pass = use(PassContext);
  if (pass.backing) return null;
  return (
    <Path
      d={props.d}
      fill="none"
      stroke={props.color ?? pass.tone}
      strokeOpacity={props.opacity}
      strokeWidth={props.width}
      strokeDasharray={props.dash}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
};

/** The team motif's figures: a large one at the edge, a small one nearer the icon. */
const FIGURES = {
  lg: {
    r: 12,
    ring: 0.16,
    head: 0.55,
    headDy: 3,
    headR: 4,
    bodyX: 7,
    bodyDy: 8,
    bodyH: 6,
  },
  sm: {
    r: 10,
    ring: 0.12,
    head: 0.4,
    headDy: 2.5,
    headR: 3.3,
    bodyX: 5.5,
    bodyDy: 6.5,
    bodyH: 5,
  },
};

const Person = (props: {
  cx: number;
  cy: number;
  size: keyof typeof FIGURES;
}) => {
  const f = FIGURES[props.size];
  const { cx, cy } = props;
  return (
    <>
      <Dot cx={cx} cy={cy} r={f.r} fill={f.ring} />
      <Dot cx={cx} cy={cy - f.headDy} r={f.headR} fill={f.head} />
      <Box
        x={cx - f.bodyX}
        y={cy + f.bodyDy - f.bodyH}
        w={f.bodyX * 2}
        h={f.bodyH}
        r={f.bodyH / 2}
        fill={f.head}
      />
    </>
  );
};

const MOTIFS: Record<EmptyStateMotif, () => ReactNode> = {
  generic: () => (
    <>
      <Box x={60} y={29} w={14} h={14} r={3} fill={0.52} />
      <Box x={42} y={12} w={10} h={10} r={3} rotate="12 47 17" fill={0.24} />
      <Box
        x={40}
        y={45}
        w={11}
        h={11}
        r={3}
        rotate="-8 45.5 50.5"
        fill={0.32}
      />
      <Box x={22} y={28} w={9} h={9} r={3} fill={0.16} />
      <Box x={8} y={12} w={7} h={7} r={2} fill={0.1} />
      <Box x={24} y={14} w={12} h={4} r={2} fill={0.14} />
      <Box x={4} y={34} w={12} h={4} r={2} fill={0.1} />
      <Box x={26} y={54} w={10} h={4} r={2} fill={0.16} />
      <Box x={57} y={52} w={15} h={4} r={2} fill={0.26} />
      <Box x={60} y={13} w={12} h={4} r={2} fill={0.2} />
      <Box x={166} y={29} w={14} h={14} r={3} fill={0.52} />
      <Box x={189} y={15} w={10} h={10} r={3} rotate="-10 194 20" fill={0.28} />
      <Box
        x={187}
        y={44}
        w={11}
        h={11}
        r={3}
        rotate="10 192.5 49.5"
        fill={0.22}
      />
      <Box x={210} y={30} w={9} h={9} r={3} fill={0.16} />
      <Box x={225} y={50} w={7} h={7} r={2} fill={0.1} />
      <Box x={168} y={13} w={15} h={4} r={2} fill={0.26} />
      <Box x={206} y={16} w={10} h={4} r={2} fill={0.14} />
      <Box x={224} y={34} w={12} h={4} r={2} fill={0.1} />
      <Box x={166} y={52} w={12} h={4} r={2} fill={0.2} />
      <Box x={204} y={56} w={12} h={4} r={2} fill={0.16} />
      <Box
        x={10.6}
        y={48.6}
        w={7.8}
        h={7.8}
        r={2.5}
        stroke={0.24}
        width={1.2}
        dash="2 2"
      />
      <Box
        x={220.6}
        y={12.6}
        w={7.8}
        h={7.8}
        r={2.5}
        stroke={0.24}
        width={1.2}
        dash="2 2"
      />
      <Line d="M30 39v6M27 42h6M203 37v6M200 40h6" opacity={0.34} width={1.6} />
    </>
  ),
  inboxzero: () => (
    <>
      <Box x={10} y={12} w={68} h={20} r={8} fill={0.08} />
      <Dot cx={21} cy={22} r={6} fill={0.22} />
      <Line d="M18.5 22l2 2 3.5-4" width={1.6} />
      <Box x={32} y={20} w={36} h={4} r={2} fill={0.2} />
      <Box x={18} y={40} w={60} h={20} r={8} fill={0.06} />
      <Dot cx={29} cy={50} r={6} fill={0.16} />
      <Line d="M26.5 50l2 2 3.5-4" opacity={0.7} width={1.6} />
      <Box x={40} y={48} w={30} h={4} r={2} fill={0.14} />
      {/* Confetti */}
      <Box
        x={166}
        y={12}
        w={7}
        h={12}
        r={2}
        rotate="-25 169.5 18"
        fill={0.45}
        color={PRIMARY[700]}
      />
      <Box
        x={196}
        y={8}
        w={6}
        h={11}
        r={2}
        rotate="30 199 13.5"
        fill={0.5}
        color={AMBER[500]}
      />
      <Box
        x={214}
        y={34}
        w={7}
        h={12}
        r={2}
        rotate="-40 217.5 40"
        fill={0.45}
      />
      <Box
        x={178}
        y={50}
        w={6}
        h={10}
        r={2}
        rotate="20 181 55"
        fill={0.4}
        color={BLUE[600]}
      />
      <Dot cx={186} cy={30} r={3} fill={0.4} />
      <Dot cx={226} cy={18} r={2.5} fill={0.35} color={PRIMARY[700]} />
      <Dot cx={204} cy={60} r={2.5} fill={0.4} color={AMBER[500]} />
      <Shape
        d="M206 24l2 4 4 2-4 2-2 4-2-4-4-2 4-2z"
        fill={0.45}
        color={AMBER[500]}
      />
      <Line
        d="M164 40q6-6 12 0t12 0"
        opacity={0.35}
        width={2}
        color={PRIMARY[700]}
      />
    </>
  ),
  team: () => (
    <>
      <Line
        d="M46 47Q66 51 86 42M72 27L86 31M154 42Q174 51 194 47M168 27L154 31"
        opacity={0.4}
        width={2}
        dash="4 5"
      />
      <Person cx={34} cy={44} size="lg" />
      <Person cx={62} cy={26} size="sm" />
      <Person cx={178} cy={26} size="sm" />
      <Person cx={206} cy={44} size="lg" />
    </>
  ),
  notifications: () => (
    <>
      <Box x={16} y={12} w={62} h={20} r={7} fill={0.1} />
      <Dot cx={26} cy={22} r={3.5} fill={0.55} />
      <Box x={34} y={20} w={34} h={4} r={2} fill={0.28} />
      <Box
        x={22}
        y={38}
        w={56}
        h={20}
        r={7}
        stroke={0.3}
        width={1.5}
        dash="3 3"
      />
      <Dot cx={32} cy={48} r={3.5} fill={0.22} />
      <Box x={40} y={46} w={28} h={4} r={2} fill={0.16} />
      <Line d="M164 20Q173 36 164 52" opacity={0.5} width={2.5} />
      <Line d="M178 12Q192 36 178 60" opacity={0.3} width={2.5} />
      <Line d="M192 5Q212 36 192 67" opacity={0.25} width={2} dash="4 5" />
    </>
  ),
  filters: () => (
    <>
      <Box x={18} y={14} w={52} h={12} r={6} fill={0.14} />
      <Box x={26} y={30} w={46} h={12} r={6} fill={0.4} />
      <Box x={18} y={46} w={58} h={12} r={6} fill={0.14} />
      {[14, 30, 46].map((y) => (
        <Box
          key={y}
          x={164}
          y={y}
          w={58}
          h={12}
          r={4}
          stroke={0.32}
          width={1.5}
          dash="4 4"
        />
      ))}
    </>
  ),
  loaderror: () => (
    <>
      {/* A plug pulled out of its socket */}
      <Line d="M12 54C30 56 44 40 64 37" opacity={0.35} width={3} />
      <Box x={62} y={29} w={14} h={16} r={4} fill={0.3} />
      <Line d="M76 33H82M76 41H82" opacity={0.45} width={2.5} />
      <Box
        x={160}
        y={28}
        w={16}
        h={18}
        r={4}
        fill={0.14}
        stroke={0.3}
        width={1.5}
      />
      <Dot cx={166} cy={33} r={1.6} fill={0.55} />
      <Dot cx={166} cy={41} r={1.6} fill={0.55} />
      <Line d="M176 37C196 40 210 56 228 54" opacity={0.22} width={3} />
      <Line d="M150 22l-4-5M156 18l1-6M144 30l-6-1" opacity={0.4} width={2} />
    </>
  ),
};

/** The drawing, scaled to `width` (its box is 240×72). */
export const MotifShape = (props: {
  motif: EmptyStateMotif;
  width: number;
  tone: string;
  card: string;
}) => {
  const draw = MOTIFS[props.motif];
  const pass = { tone: props.tone, card: props.card };
  return (
    <Svg
      width={props.width}
      height={(props.width * 72) / 240}
      viewBox="0 0 240 72"
      style={{ position: "absolute" }}
    >
      <PassContext value={{ ...pass, backing: true }}>
        <G>{draw()}</G>
      </PassContext>
      <PassContext value={{ ...pass, backing: false }}>
        <G>{draw()}</G>
      </PassContext>
    </Svg>
  );
};

/** A faint grid around the icon, fading to nothing at its edges. */
export const MotifDots = (props: {
  width: number;
  height: number;
  color: string;
  /** Fainter, for a state with no drawing. */
  plain: boolean;
}) => (
  <Svg
    width={props.width}
    height={props.height}
    style={{ position: "absolute" }}
  >
    <Defs>
      <Pattern id="dots" width={12} height={12} patternUnits="userSpaceOnUse">
        <Circle
          cx={6}
          cy={6}
          r={1.3}
          fill={props.color}
          fillOpacity={props.plain ? 0.06 : 0.08}
        />
      </Pattern>
      <RadialGradient id="fade" cx="50%" cy="50%" rx="50%" ry="50%">
        <Stop offset="0.45" stopColor="#fff" stopOpacity={1} />
        <Stop offset="1" stopColor="#fff" stopOpacity={0} />
      </RadialGradient>
      <Mask id="edges">
        <Rect width={props.width} height={props.height} fill="url(#fade)" />
      </Mask>
    </Defs>
    <Rect
      width={props.width}
      height={props.height}
      fill="url(#dots)"
      mask="url(#edges)"
    />
  </Svg>
);
