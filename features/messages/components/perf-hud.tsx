import { useEffect, useState } from "react";
import { Text, View } from "react-native";

type Stats = { fps: number; worst: number; dropped: number };

/** A frame later than this was dropped (two 60 Hz frames, with slack). */
const DROPPED_MS = 34;

/**
 * JS-thread frame statistics over the last two seconds, for judging a list
 * while scrolling it. Shown only when `EXPO_PUBLIC_PERF_HUD=1`.
 */
export const PerfHud = () => {
  const [stats, setStats] = useState<Stats>({ fps: 0, worst: 0, dropped: 0 });

  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    let windowStart = last;
    let frames = 0;
    let worst = 0;
    let dropped = 0;
    const tick = () => {
      const now = performance.now();
      const gap = now - last;
      last = now;
      frames++;
      worst = Math.max(worst, gap);
      if (gap > DROPPED_MS) dropped++;
      if (now - windowStart >= 2000) {
        setStats({
          fps: Math.round((frames * 1000) / (now - windowStart)),
          worst: Math.round(worst),
          dropped,
        });
        windowStart = now;
        frames = 0;
        worst = 0;
        dropped = 0;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        top: 60,
        right: 8,
        backgroundColor: "#000a",
        borderRadius: 6,
        padding: 6,
      }}
    >
      <Text
        style={{ color: "#fff", fontSize: 11, fontVariant: ["tabular-nums"] }}
      >
        JS {stats.fps} fps · worst {stats.worst} ms · dropped {stats.dropped}
      </Text>
    </View>
  );
};

export const PERF_HUD_ENABLED = process.env.EXPO_PUBLIC_PERF_HUD === "1";
