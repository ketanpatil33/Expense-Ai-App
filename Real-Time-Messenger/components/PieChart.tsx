import React from "react";
import { View, Text, StyleSheet } from "react-native";
import Svg, { Path, Circle } from "react-native-svg";

interface Slice {
  value: number;
  color: string;
  label: string;
}

interface PieChartProps {
  data: Slice[];
  size?: number;
  innerRadius?: number;
}

function polarToCartesian(cx: number, cy: number, r: number, deg: number) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeArc(cx: number, cy: number, r: number, start: number, end: number) {
  const s = polarToCartesian(cx, cy, r, end);
  const e = polarToCartesian(cx, cy, r, start);
  const large = end - start <= 180 ? "0" : "1";
  return `M ${s.x} ${s.y} A ${r} ${r} 0 ${large} 0 ${e.x} ${e.y} L ${cx} ${cy} Z`;
}

export default function PieChart({ data, size = 200, innerRadius = 60 }: PieChartProps) {
  const total = data.reduce((s, d) => s + d.value, 0);
  if (total === 0) {
    return (
      <View style={[styles.container, { width: size, height: size }]}>
        <Svg width={size} height={size}>
          <Circle cx={size / 2} cy={size / 2} r={size / 2 - 4} fill="#1C1C26" />
          <Circle cx={size / 2} cy={size / 2} r={innerRadius} fill="#0A0A0F" />
        </Svg>
      </View>
    );
  }

  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - 4;

  let current = 0;
  const slices = data.map((d) => {
    const start = current;
    const end = current + (d.value / total) * 360;
    current = end;
    return { ...d, start, end };
  });

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        {slices.map((s, i) => {
          const span = s.end - s.start;
          if (span < 0.5) return null;
          if (span >= 359.9) {
            return (
              <Circle key={i} cx={cx} cy={cy} r={r} fill={s.color} />
            );
          }
          return <Path key={i} d={describeArc(cx, cy, r, s.start, s.end)} fill={s.color} />;
        })}
        <Circle cx={cx} cy={cy} r={innerRadius} fill="#0A0A0F" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
  },
});
