import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  Modal,
  ActivityIndicator,
  Platform,
  KeyboardAvoidingView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeInDown } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import Colors, { CATEGORY_COLORS, CATEGORY_ICONS, CATEGORIES } from "@/constants/colors";
import { apiRequest } from "@/lib/query-client";

const C = Colors.dark;

interface Budget {
  id: string;
  category: string;
  limit: number;
  spent: number;
}

function formatINRFull(amount: number): string {
  return `₹${amount.toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

function BudgetBar({ spent, limit }: { spent: number; limit: number }) {
  const pct = limit > 0 ? Math.min(spent / limit, 1) : 0;
  const exceeded = spent > limit;
  const nearLimit = pct >= 0.8 && !exceeded;
  const barColor = exceeded ? C.red : nearLimit ? C.yellow : C.accent;

  return (
    <View style={styles.barTrack}>
      <View style={[styles.barFill, { width: `${pct * 100}%`, backgroundColor: barColor }]} />
    </View>
  );
}

export default function BudgetScreen() {
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>("Food");
  const [limitInput, setLimitInput] = useState("");
  const [saving, setSaving] = useState(false);

  const { data: budgets = [], isLoading, refetch } = useQuery<Budget[]>({
    queryKey: ["/api/budgets"],
  });

  const setBudgetMutation = useMutation({
    mutationFn: async (data: { category: string; limit: number }) => {
      const res = await apiRequest("POST", "/api/budgets", data);
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/budgets"] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    },
  });

  const handleSave = async () => {
    const val = parseFloat(limitInput);
    if (!limitInput || isNaN(val) || val <= 0) return;
    setSaving(true);
    try {
      await setBudgetMutation.mutateAsync({ category: selectedCategory, limit: val });
      setShowModal(false);
      setLimitInput("");
    } finally {
      setSaving(false);
    }
  };

  const openModal = (category: string, existing?: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedCategory(category);
    setLimitInput(existing ? String(existing) : "");
    setShowModal(true);
  };

  const budgetMap = new Map(budgets.map((b) => [b.category, b]));
  const totalBudget = budgets.reduce((s, b) => s + b.limit, 0);
  const totalSpent = budgets.reduce((s, b) => s + b.spent, 0);
  const overCount = budgets.filter((b) => b.spent > b.limit).length;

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
      >
        <Text style={[styles.pageTitle, { color: C.text }]}>Budget</Text>
        <Text style={[styles.pageSub, { color: C.textSecondary }]}>Set monthly limits per category</Text>

        {budgets.length > 0 && (
          <Animated.View entering={FadeInDown.duration(400)}>
            <LinearGradient
              colors={overCount > 0 ? ["#2A1010", "#1A0A0A"] : ["#0D2A1F", "#0A1A14"]}
              style={[styles.summaryCard, { borderColor: overCount > 0 ? "rgba(255,77,106,0.2)" : "rgba(0,229,160,0.15)" }]}
            >
              <View style={styles.summaryRow}>
                <View>
                  <Text style={[styles.summaryLabel, { color: C.textSecondary }]}>Total Budget</Text>
                  <Text style={[styles.summaryAmount, { color: C.text }]}>{formatINRFull(totalBudget)}</Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={[styles.summaryLabel, { color: C.textSecondary }]}>Spent</Text>
                  <Text style={[styles.summaryAmount, { color: totalSpent > totalBudget ? C.red : C.accent }]}>
                    {formatINRFull(totalSpent)}
                  </Text>
                </View>
              </View>
              {overCount > 0 && (
                <View style={[styles.overAlert, { backgroundColor: "rgba(255,77,106,0.12)" }]}>
                  <Ionicons name="warning" size={14} color={C.red} />
                  <Text style={[styles.overAlertText, { color: C.red }]}>
                    {overCount} categor{overCount === 1 ? "y" : "ies"} over budget
                  </Text>
                </View>
              )}
            </LinearGradient>
          </Animated.View>
        )}

        {isLoading ? (
          <View style={styles.loading}>
            <ActivityIndicator color={C.accent} />
          </View>
        ) : (
          <View style={styles.categoryGrid}>
            {CATEGORIES.map((cat, i) => {
              const budget = budgetMap.get(cat);
              const spent = budget?.spent || 0;
              const limit = budget?.limit || 0;
              const exceeded = budget && spent > limit;
              const nearLimit = budget && !exceeded && spent / limit >= 0.8;
              const catColor = CATEGORY_COLORS[cat];
              const iconName = (CATEGORY_ICONS[cat] as any) || "ellipsis-horizontal-circle";

              return (
                <Animated.View key={cat} entering={FadeInDown.duration(400).delay(i * 50)}>
                  <Pressable
                    style={({ pressed }) => [
                      styles.budgetCard,
                      {
                        backgroundColor: C.surface,
                        borderColor: exceeded ? C.red : nearLimit ? C.yellow : C.border,
                        opacity: pressed ? 0.85 : 1,
                        borderWidth: exceeded || nearLimit ? 1.5 : 1,
                      },
                    ]}
                    onPress={() => openModal(cat, budget?.limit)}
                  >
                    <View style={styles.budgetCardTop}>
                      <View style={[styles.catIconWrap, { backgroundColor: `${catColor}18` }]}>
                        <Ionicons name={iconName} size={20} color={catColor} />
                      </View>
                      <View style={styles.catInfo}>
                        <Text style={[styles.catName, { color: C.text }]}>{cat}</Text>
                        {budget ? (
                          <Text style={[styles.catSpent, { color: C.textSecondary }]}>
                            {formatINRFull(spent)} / {formatINRFull(limit)}
                          </Text>
                        ) : (
                          <Text style={[styles.noBudget, { color: C.textMuted }]}>No limit set</Text>
                        )}
                      </View>
                      {exceeded ? (
                        <Ionicons name="warning" size={18} color={C.red} />
                      ) : nearLimit ? (
                        <Ionicons name="alert-circle" size={18} color={C.yellow} />
                      ) : (
                        <Ionicons name="pencil" size={16} color={C.textMuted} />
                      )}
                    </View>

                    {budget ? (
                      <>
                        <BudgetBar spent={spent} limit={limit} />
                        <View style={styles.budgetFooter}>
                          <Text style={[styles.budgetPct, { color: exceeded ? C.red : nearLimit ? C.yellow : C.textMuted }]}>
                            {limit > 0 ? `${Math.round((spent / limit) * 100)}%` : "0%"} used
                          </Text>
                          {exceeded && (
                            <Text style={[styles.overText, { color: C.red }]}>
                              {formatINRFull(spent - limit)} over
                            </Text>
                          )}
                        </View>
                      </>
                    ) : (
                      <View style={[styles.setLimitHint, { backgroundColor: `${catColor}10` }]}>
                        <Text style={[styles.setLimitText, { color: catColor }]}>Tap to set limit</Text>
                      </View>
                    )}
                  </Pressable>
                </Animated.View>
              );
            })}
          </View>
        )}
      </ScrollView>

      <Modal
        visible={showModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowModal(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowModal(false)} />
          <View style={[styles.modalCard, { backgroundColor: C.surface, borderColor: C.border }]}>
            <View style={styles.modalHeader}>
              <View style={[styles.modalIcon, { backgroundColor: `${CATEGORY_COLORS[selectedCategory]}18` }]}>
                <Ionicons
                  name={(CATEGORY_ICONS[selectedCategory] as any) || "ellipsis-horizontal-circle"}
                  size={22}
                  color={CATEGORY_COLORS[selectedCategory]}
                />
              </View>
              <Text style={[styles.modalTitle, { color: C.text }]}>{selectedCategory} Budget</Text>
              <Pressable onPress={() => setShowModal(false)}>
                <Ionicons name="close" size={22} color={C.textMuted} />
              </Pressable>
            </View>

            <Text style={[styles.modalSub, { color: C.textSecondary }]}>Monthly spending limit</Text>

            <View style={[styles.amountInputWrap, { backgroundColor: C.surfaceElevated, borderColor: C.border }]}>
              <Text style={[styles.rupeeSign, { color: C.accent }]}>₹</Text>
              <TextInput
                style={[styles.amountInput, { color: C.text }]}
                placeholder="0"
                placeholderTextColor={C.textMuted}
                keyboardType="numeric"
                value={limitInput}
                onChangeText={setLimitInput}
                autoFocus
              />
            </View>

            <Pressable
              style={({ pressed }) => [styles.saveBtn, { opacity: pressed ? 0.85 : 1 }]}
              onPress={handleSave}
              disabled={saving}
            >
              <LinearGradient colors={[C.accent, C.accentDim]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.saveBtnGrad}>
                {saving ? (
                  <ActivityIndicator color="#000" />
                ) : (
                  <Text style={styles.saveBtnText}>Set Limit</Text>
                )}
              </LinearGradient>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingHorizontal: 16, gap: 16 },
  pageTitle: { fontSize: 28, fontFamily: "DMSans_700Bold", letterSpacing: -0.5 },
  pageSub: { fontSize: 14, fontFamily: "DMSans_400Regular", marginTop: 2 },
  summaryCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    gap: 12,
  },
  summaryRow: { flexDirection: "row", justifyContent: "space-between" },
  summaryLabel: { fontSize: 12, fontFamily: "DMSans_400Regular", marginBottom: 2 },
  summaryAmount: { fontSize: 22, fontFamily: "DMSans_700Bold", letterSpacing: -0.3 },
  overAlert: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    padding: 10,
    borderRadius: 10,
  },
  overAlertText: { fontSize: 13, fontFamily: "DMSans_500Medium" },
  loading: { alignItems: "center", padding: 40 },
  categoryGrid: { gap: 10 },
  budgetCard: {
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  budgetCardTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  catIconWrap: { width: 40, height: 40, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  catInfo: { flex: 1 },
  catName: { fontSize: 15, fontFamily: "DMSans_600SemiBold" },
  catSpent: { fontSize: 12, fontFamily: "DMSans_400Regular", marginTop: 2 },
  noBudget: { fontSize: 12, fontFamily: "DMSans_400Regular", marginTop: 2 },
  barTrack: { height: 6, backgroundColor: "rgba(255,255,255,0.06)", borderRadius: 3, overflow: "hidden" },
  barFill: { height: "100%", borderRadius: 3 },
  budgetFooter: { flexDirection: "row", justifyContent: "space-between" },
  budgetPct: { fontSize: 12, fontFamily: "DMSans_400Regular" },
  overText: { fontSize: 12, fontFamily: "DMSans_600SemiBold" },
  setLimitHint: { padding: 8, borderRadius: 8, alignItems: "center" },
  setLimitText: { fontSize: 12, fontFamily: "DMSans_500Medium" },
  modalOverlay: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "rgba(0,0,0,0.6)", padding: 24 },
  modalCard: {
    width: "100%",
    maxWidth: 360,
    borderRadius: 20,
    borderWidth: 1,
    padding: 24,
    gap: 12,
  },
  modalHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  modalIcon: { width: 40, height: 40, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  modalTitle: { flex: 1, fontSize: 18, fontFamily: "DMSans_700Bold" },
  modalSub: { fontSize: 13, fontFamily: "DMSans_400Regular" },
  amountInputWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 16,
    height: 60,
    gap: 8,
  },
  rupeeSign: { fontSize: 24, fontFamily: "DMSans_700Bold" },
  amountInput: { flex: 1, fontSize: 28, fontFamily: "DMSans_700Bold", letterSpacing: -0.5 },
  saveBtn: { borderRadius: 14, overflow: "hidden", marginTop: 4 },
  saveBtnGrad: { height: 52, alignItems: "center", justifyContent: "center" },
  saveBtnText: { fontSize: 16, fontFamily: "DMSans_600SemiBold", color: "#000" },
});
