import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Modal,
  RefreshControl,
  ActivityIndicator,
  FlatList,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeInDown, FadeIn } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import Colors, { CATEGORY_COLORS, CATEGORY_ICONS } from "@/constants/colors";
import PieChart from "@/components/PieChart";
import BarChart from "@/components/BarChart";
import { apiRequest } from "@/lib/query-client";
import { parseNotification, DEMO_NOTIFICATIONS } from "@/lib/notificationParser";
import { useAuth } from "@/contexts/AuthContext";

const C = Colors.dark;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

interface InsightsData {
  categoryStats: { category: string; total: number }[];
  topMerchants: { merchant: string; total: number; count: number }[];
  insights: { message: string; type: string }[];
  monthlyTotal: number;
}

interface MonthlyStats {
  month: string;
  total: number;
}

function formatINR(amount: number): string {
  if (amount >= 100000) return `₹${(amount / 100000).toFixed(1)}L`;
  if (amount >= 1000) return `₹${(amount / 1000).toFixed(1)}K`;
  return `₹${amount.toFixed(0)}`;
}

function formatINRFull(amount: number): string {
  return `₹${amount.toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const { user } = useAuth();
  const [showSimulator, setShowSimulator] = useState(false);
  const [simResult, setSimResult] = useState<string | null>(null);

  const { data: insightsData, isLoading: insightsLoading, refetch: refetchInsights } = useQuery<InsightsData>({
    queryKey: ["/api/insights"],
  });

  const { data: monthlyData, isLoading: monthlyLoading, refetch: refetchMonthly } = useQuery<MonthlyStats[]>({
    queryKey: ["/api/transactions/monthly"],
  });

  const addTxMutation = useMutation({
    mutationFn: async (data: object) => {
      const res = await apiRequest("POST", "/api/transactions", data);
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/insights"] });
      qc.invalidateQueries({ queryKey: ["/api/transactions/monthly"] });
      qc.invalidateQueries({ queryKey: ["/api/transactions"] });
      qc.invalidateQueries({ queryKey: ["/api/budgets"] });
    },
  });

  const simulateNotification = async (text: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const parsed = parseNotification(text);
    if (!parsed) {
      setSimResult("Could not parse this notification");
      return;
    }
    try {
      await addTxMutation.mutateAsync(parsed);
      setSimResult(`Captured: ${formatINRFull(parsed.amount)} at ${parsed.merchant} (${parsed.category})`);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      setSimResult("Failed to save transaction");
    }
  };

  const onRefresh = useCallback(async () => {
    await Promise.all([refetchInsights(), refetchMonthly()]);
  }, []);

  const isLoading = insightsLoading || monthlyLoading;

  const categoryStats = insightsData?.categoryStats || [];
  const topMerchants = insightsData?.topMerchants || [];
  const monthlyTotal = insightsData?.monthlyTotal || 0;

  const pieData = categoryStats.map((s) => ({
    value: s.total,
    color: CATEGORY_COLORS[s.category] || C.textMuted,
    label: s.category,
  }));

  const barData = (monthlyData || []).map((m) => {
    const parts = m.month.split("-");
    const monthIdx = parseInt(parts[1], 10) - 1;
    return { label: MONTHS[monthIdx] || m.month, value: m.total };
  });

  const now = new Date();
  const monthName = MONTHS[now.getMonth()];

  const topInsight = (insightsData?.insights || []).find((i) => i.type === "warning");

  const topCategories = [...categoryStats].sort((a, b) => b.total - a.total).slice(0, 3);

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
          <RefreshControl
            refreshing={false}
            onRefresh={onRefresh}
            tintColor={C.accent}
          />
        }
      >
        <Animated.View entering={FadeIn.duration(400)} style={styles.topRow}>
          <View>
            <Text style={[styles.greeting, { color: C.textSecondary }]}>Good morning,</Text>
            <Text style={[styles.userName, { color: C.text }]}>{user?.name?.split(" ")[0] || "there"}</Text>
          </View>
          <Pressable
            style={({ pressed }) => [styles.simBtn, { opacity: pressed ? 0.7 : 1 }]}
            onPress={() => { setSimResult(null); setShowSimulator(true); }}
          >
            <LinearGradient
              colors={[C.accentBg, "transparent"]}
              style={styles.simBtnGrad}
            >
              <Ionicons name="notifications" size={18} color={C.accent} />
            </LinearGradient>
          </Pressable>
        </Animated.View>

        {topInsight && (
          <Animated.View entering={FadeInDown.duration(400).delay(50)}>
            <View style={[styles.alertBanner, { backgroundColor: "rgba(255,77,106,0.1)", borderColor: "rgba(255,77,106,0.2)" }]}>
              <Ionicons name="warning" size={16} color={C.red} />
              <Text style={[styles.alertText, { color: C.red }]} numberOfLines={1}>{topInsight.message}</Text>
            </View>
          </Animated.View>
        )}

        <Animated.View entering={FadeInDown.duration(400).delay(100)}>
          <LinearGradient
            colors={["#0D2A1F", "#0A1A14"]}
            style={[styles.totalCard, { borderColor: "rgba(0,229,160,0.15)" }]}
          >
            <Text style={[styles.totalLabel, { color: C.textSecondary }]}>{monthName} Total Spend</Text>
            {isLoading ? (
              <ActivityIndicator color={C.accent} style={{ marginVertical: 8 }} />
            ) : (
              <Text style={[styles.totalAmount, { color: C.accent }]}>
                {formatINRFull(monthlyTotal)}
              </Text>
            )}
            <Text style={[styles.totalSub, { color: C.textMuted }]}>{categoryStats.length} categories</Text>
          </LinearGradient>
        </Animated.View>

        <Animated.View entering={FadeInDown.duration(400).delay(150)} style={[styles.card, { backgroundColor: C.surface, borderColor: C.border }]}>
          <Text style={[styles.cardTitle, { color: C.text }]}>Category Breakdown</Text>
          {categoryStats.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="pie-chart-outline" size={36} color={C.textMuted} />
              <Text style={[styles.emptyText, { color: C.textMuted }]}>No transactions this month</Text>
              <Text style={[styles.emptySubtext, { color: C.textMuted }]}>Simulate a notification to get started</Text>
            </View>
          ) : (
            <View style={styles.pieRow}>
              <PieChart data={pieData} size={160} innerRadius={48} />
              <View style={styles.legend}>
                {categoryStats
                  .sort((a, b) => b.total - a.total)
                  .slice(0, 5)
                  .map((s) => (
                    <View key={s.category} style={styles.legendItem}>
                      <View style={[styles.legendDot, { backgroundColor: CATEGORY_COLORS[s.category] || C.textMuted }]} />
                      <View>
                        <Text style={[styles.legendLabel, { color: C.text }]}>{s.category}</Text>
                        <Text style={[styles.legendValue, { color: C.textSecondary }]}>{formatINR(s.total)}</Text>
                      </View>
                    </View>
                  ))}
              </View>
            </View>
          )}
        </Animated.View>

        <Animated.View entering={FadeInDown.duration(400).delay(200)} style={[styles.card, { backgroundColor: C.surface, borderColor: C.border }]}>
          <Text style={[styles.cardTitle, { color: C.text }]}>Monthly Trend</Text>
          {barData.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="bar-chart-outline" size={36} color={C.textMuted} />
              <Text style={[styles.emptyText, { color: C.textMuted }]}>No monthly data yet</Text>
            </View>
          ) : (
            <View style={{ alignItems: "center", marginTop: 8 }}>
              <BarChart data={barData} width={320} height={150} />
            </View>
          )}
        </Animated.View>

        {topMerchants.length > 0 && (
          <Animated.View entering={FadeInDown.duration(400).delay(250)} style={[styles.card, { backgroundColor: C.surface, borderColor: C.border }]}>
            <Text style={[styles.cardTitle, { color: C.text }]}>Top Merchants</Text>
            {topMerchants.map((m, i) => (
              <View key={m.merchant} style={[styles.merchantRow, i < topMerchants.length - 1 && { borderBottomWidth: 1, borderBottomColor: C.borderMuted }]}>
                <View style={[styles.merchantRank, { backgroundColor: i === 0 ? C.accentBg : C.surfaceElevated }]}>
                  <Text style={[styles.merchantRankText, { color: i === 0 ? C.accent : C.textSecondary }]}>#{i + 1}</Text>
                </View>
                <View style={styles.merchantInfo}>
                  <Text style={[styles.merchantName, { color: C.text }]}>{m.merchant}</Text>
                  <Text style={[styles.merchantCount, { color: C.textMuted }]}>{m.count} transaction{m.count !== 1 ? "s" : ""}</Text>
                </View>
                <Text style={[styles.merchantTotal, { color: C.text }]}>{formatINRFull(m.total)}</Text>
              </View>
            ))}
          </Animated.View>
        )}

        {topCategories.length > 0 && (
          <Animated.View entering={FadeInDown.duration(400).delay(300)}>
            <Text style={[styles.sectionLabel, { color: C.textSecondary }]}>Category Highlights</Text>
            <View style={styles.categoryRow}>
              {topCategories.map((cat) => (
                <View key={cat.category} style={[styles.catCard, { backgroundColor: C.surface, borderColor: C.border }]}>
                  <Ionicons
                    name={(CATEGORY_ICONS[cat.category] as any) || "ellipsis-horizontal-circle"}
                    size={24}
                    color={CATEGORY_COLORS[cat.category] || C.accent}
                  />
                  <Text style={[styles.catName, { color: C.text }]}>{cat.category}</Text>
                  <Text style={[styles.catAmount, { color: CATEGORY_COLORS[cat.category] || C.accent }]}>{formatINR(cat.total)}</Text>
                </View>
              ))}
            </View>
          </Animated.View>
        )}
      </ScrollView>

      <Modal
        visible={showSimulator}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowSimulator(false)}
      >
        <View style={[styles.modalRoot, { backgroundColor: C.surface }]}>
          <View style={[styles.modalHeader, { borderBottomColor: C.border }]}>
            <Text style={[styles.modalTitle, { color: C.text }]}>Simulate UPI Notification</Text>
            <Pressable onPress={() => setShowSimulator(false)}>
              <Ionicons name="close" size={24} color={C.textSecondary} />
            </Pressable>
          </View>
          <Text style={[styles.modalSub, { color: C.textSecondary }]}>
            Tap any notification to parse and categorize it
          </Text>
          {simResult && (
            <View style={[styles.simResultBox, { backgroundColor: C.accentBg, borderColor: "rgba(0,229,160,0.2)" }]}>
              <Ionicons name="checkmark-circle" size={16} color={C.accent} />
              <Text style={[styles.simResultText, { color: C.accent }]}>{simResult}</Text>
            </View>
          )}
          <FlatList
            data={DEMO_NOTIFICATIONS}
            keyExtractor={(_, i) => String(i)}
            contentContainerStyle={{ padding: 16, gap: 10 }}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => (
              <Pressable
                style={({ pressed }) => [styles.notifCard, { backgroundColor: C.surfaceElevated, borderColor: C.border, opacity: pressed ? 0.7 : 1 }]}
                onPress={() => simulateNotification(item)}
              >
                <Ionicons name="phone-portrait-outline" size={16} color={C.textMuted} style={{ marginRight: 10, marginTop: 2 }} />
                <Text style={[styles.notifText, { color: C.text }]} numberOfLines={2}>{item}</Text>
              </Pressable>
            )}
          />
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingHorizontal: 16, gap: 16 },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  greeting: { fontSize: 13, fontFamily: "DMSans_400Regular", marginBottom: 2 },
  userName: { fontSize: 24, fontFamily: "DMSans_700Bold", letterSpacing: -0.5 },
  simBtn: { borderRadius: 14 },
  simBtnGrad: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(0,229,160,0.2)",
  },
  alertBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  alertText: { flex: 1, fontSize: 13, fontFamily: "DMSans_500Medium" },
  totalCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 24,
    alignItems: "center",
  },
  totalLabel: { fontSize: 13, fontFamily: "DMSans_400Regular", marginBottom: 4 },
  totalAmount: { fontSize: 42, fontFamily: "DMSans_700Bold", letterSpacing: -1, marginBottom: 4 },
  totalSub: { fontSize: 12, fontFamily: "DMSans_400Regular" },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
  },
  cardTitle: { fontSize: 16, fontFamily: "DMSans_600SemiBold", marginBottom: 16, letterSpacing: -0.2 },
  emptyState: { alignItems: "center", gap: 8, paddingVertical: 24 },
  emptyText: { fontSize: 14, fontFamily: "DMSans_500Medium" },
  emptySubtext: { fontSize: 12, fontFamily: "DMSans_400Regular" },
  pieRow: { flexDirection: "row", alignItems: "center", gap: 16 },
  legend: { flex: 1, gap: 10 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 10 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendLabel: { fontSize: 13, fontFamily: "DMSans_500Medium" },
  legendValue: { fontSize: 12, fontFamily: "DMSans_400Regular" },
  merchantRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    gap: 12,
  },
  merchantRank: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  merchantRankText: { fontSize: 12, fontFamily: "DMSans_700Bold" },
  merchantInfo: { flex: 1 },
  merchantName: { fontSize: 14, fontFamily: "DMSans_500Medium" },
  merchantCount: { fontSize: 12, fontFamily: "DMSans_400Regular", marginTop: 1 },
  merchantTotal: { fontSize: 14, fontFamily: "DMSans_600SemiBold" },
  sectionLabel: { fontSize: 13, fontFamily: "DMSans_500Medium", marginBottom: 10 },
  categoryRow: { flexDirection: "row", gap: 10 },
  catCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    alignItems: "center",
    gap: 8,
  },
  catName: { fontSize: 12, fontFamily: "DMSans_500Medium", textAlign: "center" },
  catAmount: { fontSize: 14, fontFamily: "DMSans_700Bold" },
  modalRoot: { flex: 1, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  modalTitle: { fontSize: 18, fontFamily: "DMSans_700Bold" },
  modalSub: { paddingHorizontal: 20, paddingTop: 8, fontSize: 13, fontFamily: "DMSans_400Regular" },
  simResultBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    margin: 16,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  simResultText: { flex: 1, fontSize: 13, fontFamily: "DMSans_500Medium" },
  notifCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  notifText: { flex: 1, fontSize: 13, fontFamily: "DMSans_400Regular", lineHeight: 20 },
});
