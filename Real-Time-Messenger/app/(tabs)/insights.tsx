import React, { useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  RefreshControl,
  ActivityIndicator,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeInDown } from "react-native-reanimated";
import Colors, { CATEGORY_COLORS, CATEGORY_ICONS } from "@/constants/colors";
import { useAuth } from "@/contexts/AuthContext";
import { router } from "expo-router";

const C = Colors.dark;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

interface InsightsData {
  categoryStats: { category: string; total: number }[];
  topMerchants: { merchant: string; total: number; count: number }[];
  insights: { message: string; type: "warning" | "info" | "success" }[];
  monthlyTotal: number;
}

function formatINRFull(amount: number): string {
  return `₹${amount.toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

function InsightCard({
  insight,
  index,
}: {
  insight: { message: string; type: "warning" | "info" | "success" };
  index: number;
}) {
  const iconMap = {
    warning: "warning" as const,
    info: "information-circle" as const,
    success: "checkmark-circle" as const,
  };
  const colorMap = {
    warning: C.red,
    info: C.blue,
    success: C.accent,
  };
  const bgMap = {
    warning: "rgba(255,77,106,0.08)",
    info: "rgba(77,159,255,0.08)",
    success: "rgba(0,229,160,0.08)",
  };

  const color = colorMap[insight.type];
  const bg = bgMap[insight.type];
  const icon = iconMap[insight.type];

  return (
    <Animated.View entering={FadeInDown.duration(400).delay(index * 60)}>
      <View style={[styles.insightCard, { backgroundColor: C.surface, borderColor: C.border }]}>
        <View style={[styles.insightIconWrap, { backgroundColor: bg }]}>
          <Ionicons name={icon} size={22} color={color} />
        </View>
        <Text style={[styles.insightText, { color: C.text }]}>{insight.message}</Text>
      </View>
    </Animated.View>
  );
}

export default function InsightsScreen() {
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const qc = useQueryClient();

  const { data: insightsData, isLoading, refetch } = useQuery<InsightsData>({
    queryKey: ["/api/insights"],
  });

  const onRefresh = useCallback(async () => {
    await refetch();
  }, [refetch]);

  const insights = insightsData?.insights || [];
  const categoryStats = insightsData?.categoryStats || [];
  const now = new Date();
  const monthLabel = `${MONTHS[now.getMonth()]} ${now.getFullYear()}`;

  const totalSpend = insightsData?.monthlyTotal || 0;
  const topCategory = categoryStats.sort((a, b) => b.total - a.total)[0];

  const handleLogout = async () => {
    await logout();
    router.replace("/(auth)/login");
  };

  return (
    <View style={[styles.root, { backgroundColor: C.bg }]}>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          {
            paddingTop: Platform.OS === "web" ? 67 + 16 : insets.top + 16,
            paddingBottom: Platform.OS === "web" ? 34 + 100 : 100,
          },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={false} onRefresh={onRefresh} tintColor={C.accent} />
        }
      >
        <View style={styles.topRow}>
          <View>
            <Text style={[styles.pageTitle, { color: C.text }]}>Insights</Text>
            <Text style={[styles.pageSub, { color: C.textSecondary }]}>{monthLabel} analysis</Text>
          </View>
          <Pressable
            style={({ pressed }) => [styles.profileBtn, { opacity: pressed ? 0.7 : 1, backgroundColor: C.surface, borderColor: C.border }]}
            onPress={handleLogout}
          >
            <View style={styles.profileInitial}>
              <Text style={[styles.profileInitialText, { color: C.accent }]}>
                {user?.name?.charAt(0).toUpperCase() || "?"}
              </Text>
            </View>
          </Pressable>
        </View>

        <Animated.View entering={FadeInDown.duration(400).delay(50)}>
          <LinearGradient
            colors={["#0D2A1F", "#0A1A14"]}
            style={[styles.heroCard, { borderColor: "rgba(0,229,160,0.15)" }]}
          >
            <View style={styles.heroRow}>
              <View style={styles.heroLeft}>
                <Text style={[styles.heroLabel, { color: C.textSecondary }]}>Total Spent</Text>
                <Text style={[styles.heroAmount, { color: C.accent }]}>{formatINRFull(totalSpend)}</Text>
              </View>
              <View style={styles.heroRight}>
                <Text style={[styles.heroLabel, { color: C.textSecondary }]}>Top Category</Text>
                {topCategory ? (
                  <View style={styles.topCatRow}>
                    <Ionicons
                      name={(CATEGORY_ICONS[topCategory.category] as any) || "ellipsis-horizontal-circle"}
                      size={16}
                      color={CATEGORY_COLORS[topCategory.category] || C.accent}
                    />
                    <Text style={[styles.topCatName, { color: C.text }]}>{topCategory.category}</Text>
                  </View>
                ) : (
                  <Text style={[styles.noData, { color: C.textMuted }]}>None yet</Text>
                )}
              </View>
            </View>
          </LinearGradient>
        </Animated.View>

        {isLoading ? (
          <View style={styles.loading}>
            <ActivityIndicator color={C.accent} size="large" />
            <Text style={[styles.loadingText, { color: C.textMuted }]}>Analyzing your spending...</Text>
          </View>
        ) : insights.length === 0 ? (
          <Animated.View entering={FadeInDown.duration(400).delay(100)} style={[styles.emptyCard, { backgroundColor: C.surface, borderColor: C.border }]}>
            <Ionicons name="sparkles-outline" size={44} color={C.textMuted} />
            <Text style={[styles.emptyTitle, { color: C.text }]}>No insights yet</Text>
            <Text style={[styles.emptySub, { color: C.textMuted }]}>
              Add some transactions to get personalized financial insights
            </Text>
            <Pressable
              style={({ pressed }) => [styles.goBtn, { opacity: pressed ? 0.8 : 1 }]}
              onPress={() => router.push("/(tabs)")}
            >
              <Text style={[styles.goBtnText, { color: C.accent }]}>Go to Dashboard</Text>
              <Ionicons name="arrow-forward" size={14} color={C.accent} />
            </Pressable>
          </Animated.View>
        ) : (
          <>
            <Text style={[styles.sectionLabel, { color: C.textSecondary }]}>
              {insights.length} insight{insights.length !== 1 ? "s" : ""} this month
            </Text>
            <View style={styles.insightsList}>
              {insights.map((insight, i) => (
                <InsightCard key={i} insight={insight} index={i} />
              ))}
            </View>
          </>
        )}

        {categoryStats.length > 0 && (
          <Animated.View entering={FadeInDown.duration(400).delay(300)} style={[styles.card, { backgroundColor: C.surface, borderColor: C.border }]}>
            <Text style={[styles.cardTitle, { color: C.text }]}>Spending Breakdown</Text>
            {categoryStats
              .sort((a, b) => b.total - a.total)
              .map((s, i) => {
                const pct = totalSpend > 0 ? (s.total / totalSpend) * 100 : 0;
                const color = CATEGORY_COLORS[s.category] || C.textMuted;
                return (
                  <View key={s.category} style={[styles.breakdownRow, i > 0 && { borderTopWidth: 1, borderTopColor: C.borderMuted }]}>
                    <View style={[styles.breakdownDot, { backgroundColor: color }]} />
                    <Text style={[styles.breakdownLabel, { color: C.text }]}>{s.category}</Text>
                    <View style={styles.breakdownBar}>
                      <View style={[styles.breakdownFill, { width: `${pct}%`, backgroundColor: color }]} />
                    </View>
                    <Text style={[styles.breakdownPct, { color: C.textSecondary }]}>{pct.toFixed(0)}%</Text>
                    <Text style={[styles.breakdownAmount, { color: C.text }]}>{formatINRFull(s.total)}</Text>
                  </View>
                );
              })}
          </Animated.View>
        )}

        <Animated.View entering={FadeInDown.duration(400).delay(350)} style={[styles.accountCard, { backgroundColor: C.surface, borderColor: C.border }]}>
          <View style={styles.accountRow}>
            <View style={[styles.avatarLarge, { backgroundColor: C.accentBg }]}>
              <Text style={[styles.avatarText, { color: C.accent }]}>{user?.name?.charAt(0).toUpperCase() || "?"}</Text>
            </View>
            <View style={styles.accountInfo}>
              <Text style={[styles.accountName, { color: C.text }]}>{user?.name}</Text>
              <Text style={[styles.accountEmail, { color: C.textMuted }]}>{user?.email}</Text>
            </View>
          </View>
          <Pressable
            style={({ pressed }) => [styles.logoutBtn, { opacity: pressed ? 0.7 : 1, borderColor: "rgba(255,77,106,0.3)", backgroundColor: "rgba(255,77,106,0.08)" }]}
            onPress={handleLogout}
          >
            <Ionicons name="log-out-outline" size={18} color={C.red} />
            <Text style={[styles.logoutText, { color: C.red }]}>Sign Out</Text>
          </Pressable>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingHorizontal: 16, gap: 16 },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  pageTitle: { fontSize: 28, fontFamily: "DMSans_700Bold", letterSpacing: -0.5 },
  pageSub: { fontSize: 13, fontFamily: "DMSans_400Regular", marginTop: 2 },
  profileBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  profileInitial: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  profileInitialText: { fontSize: 18, fontFamily: "DMSans_700Bold" },
  heroCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
  },
  heroRow: { flexDirection: "row", justifyContent: "space-between" },
  heroLeft: { gap: 4 },
  heroRight: { alignItems: "flex-end", gap: 4 },
  heroLabel: { fontSize: 12, fontFamily: "DMSans_400Regular" },
  heroAmount: { fontSize: 28, fontFamily: "DMSans_700Bold", letterSpacing: -0.5 },
  topCatRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 },
  topCatName: { fontSize: 16, fontFamily: "DMSans_600SemiBold" },
  noData: { fontSize: 14, fontFamily: "DMSans_400Regular", marginTop: 4 },
  loading: { alignItems: "center", padding: 40, gap: 12 },
  loadingText: { fontSize: 14, fontFamily: "DMSans_400Regular" },
  emptyCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 32,
    alignItems: "center",
    gap: 10,
  },
  emptyTitle: { fontSize: 18, fontFamily: "DMSans_600SemiBold" },
  emptySub: { fontSize: 13, fontFamily: "DMSans_400Regular", textAlign: "center", lineHeight: 20 },
  goBtn: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 8 },
  goBtnText: { fontSize: 14, fontFamily: "DMSans_600SemiBold" },
  sectionLabel: { fontSize: 13, fontFamily: "DMSans_500Medium" },
  insightsList: { gap: 10 },
  insightCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  insightIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  insightText: { flex: 1, fontSize: 14, fontFamily: "DMSans_500Medium", lineHeight: 20 },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
  },
  cardTitle: { fontSize: 16, fontFamily: "DMSans_600SemiBold", marginBottom: 16 },
  breakdownRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 12,
  },
  breakdownDot: { width: 8, height: 8, borderRadius: 4, flexShrink: 0 },
  breakdownLabel: { fontSize: 13, fontFamily: "DMSans_500Medium", width: 80 },
  breakdownBar: {
    flex: 1,
    height: 4,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderRadius: 2,
    overflow: "hidden",
  },
  breakdownFill: { height: "100%", borderRadius: 2 },
  breakdownPct: { fontSize: 11, fontFamily: "DMSans_400Regular", width: 30, textAlign: "right" },
  breakdownAmount: { fontSize: 13, fontFamily: "DMSans_600SemiBold", width: 70, textAlign: "right" },
  accountCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    gap: 16,
  },
  accountRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  avatarLarge: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 22, fontFamily: "DMSans_700Bold" },
  accountInfo: { flex: 1, gap: 2 },
  accountName: { fontSize: 16, fontFamily: "DMSans_600SemiBold" },
  accountEmail: { fontSize: 13, fontFamily: "DMSans_400Regular" },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  logoutText: { fontSize: 14, fontFamily: "DMSans_600SemiBold" },
});
