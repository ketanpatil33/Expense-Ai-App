import React from "react";
import { View, Text, StyleSheet } from "react-native";
import Svg, { Rect, Line } from "react-native-svg";
import Colors from "@/constants/colors";

interface Bar {
  label: string;
  value: number;
  color?: string;
}

interface BarChartProps {
  data: Bar[];
  width?: number;
  height?: number;
  barColor?: string;
}

export default function BarChart({ data, width = 320, height = 140, barColor = Colors.dark.accent }: BarChartProps) {
  if (data.length === 0) return null;

  const maxVal = Math.max(...data.map((d) => d.value));
  const chartHeight = height - 30;
  const barWidth = Math.max(8, (width / data.length) * 0.45);
  const gap = width / data.length;

  return (
    <View>
      <Svg width={width} height={height}>
        <Line x1={0} y1={chartHeight} x2={width} y2={chartHeight} stroke={Colors.dark.border} strokeWidth={1} />
        {data.map((d, i) => {
          const barH = maxVal > 0 ? (d.value / maxVal) * chartHeight * 0.9 : 4;
          const x = gap * i + gap / 2 - barWidth / 2;
          const y = chartHeight - barH;
          return (
            <Rect
              key={i}
              x={x}
              y={y}
              width={barWidth}
              height={Math.max(barH, 4)}
              rx={4}
              fill={d.color || barColor}
              opacity={0.9}
            />
          );
        })}
      </Svg>
      <View style={[styles.labels, { width }]}>
        {data.map((d, i) => (
          <View key={i} style={[styles.labelItem, { width: gap }]}>
            <Text style={styles.labelText}>{d.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  labels: {
    flexDirection: "row",
    marginTop: 4,
  },
  labelItem: {
    alignItems: "center",
  },
  labelText: {
    fontSize: 10,
    color: Colors.dark.textMuted,
    fontFamily: "DMSans_400Regular",
  },
});
