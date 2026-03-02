import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  RefreshControl,
  ActivityIndicator,
  Platform,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import Animated, { FadeInDown, FadeOut, Layout } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import Colors, { CATEGORY_COLORS, CATEGORY_ICONS, CATEGORIES, Category } from "@/constants/colors";
import { apiRequest } from "@/lib/query-client";

const C = Colors.dark;

interface Transaction {
  id: string;
  amount: number;
  merchant: string;
  category: string;
  paymentMethod: string;
  date: string;
  rawNotificationText: string;
}

function formatINRFull(amount: number): string {
  return `₹${amount.toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  const days = Math.floor(diff / 86400000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function groupByDate(txs: Transaction[]): { date: string; items: Transaction[] }[] {
  const map = new Map<string, Transaction[]>();
  txs.forEach((tx) => {
    const label = formatDate(tx.date);
    const arr = map.get(label) || [];
    arr.push(tx);
    map.set(label, arr);
  });
  return Array.from(map.entries()).map(([date, items]) => ({ date, items }));
}

const ALL_FILTER = "All";

function FilterPill({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.pill,
        { backgroundColor: active ? C.accent : C.surfaceElevated, borderColor: active ? C.accent : C.border, opacity: pressed ? 0.7 : 1 },
      ]}
      onPress={onPress}
    >
      {label !== ALL_FILTER && (
        <Ionicons
          name={(CATEGORY_ICONS[label] as any) || "ellipsis-horizontal-circle"}
          size={12}
          color={active ? "#000" : CATEGORY_COLORS[label] || C.textMuted}
          style={{ marginRight: 4 }}
        />
      )}
      <Text style={[styles.pillText, { color: active ? "#000" : C.textSecondary }]}>{label}</Text>
    </Pressable>
  );
}

function TransactionItem({ item, onDelete }: { item: Transaction; onDelete: (id: string) => void }) {
  const color = CATEGORY_COLORS[item.category] || C.textMuted;
  const iconName = (CATEGORY_ICONS[item.category] as any) || "ellipsis-horizontal-circle";

  const handleDelete = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert(
      "Delete Transaction",
      `Remove ₹${item.amount} at ${item.merchant}?`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: () => onDelete(item.id) },
      ]
    );
  };

  return (
    <Animated.View
      entering={FadeInDown.duration(300)}
      exiting={FadeOut.duration(200)}
      layout={Layout.springify()}
      style={[styles.txRow, { backgroundColor: C.surface, borderColor: C.border }]}
    >
      <View style={[styles.txIcon, { backgroundColor: `${color}18` }]}>
        <Ionicons name={iconName} size={20} color={color} />
      </View>
      <View style={styles.txInfo}>
        <Text style={[styles.txMerchant, { color: C.text }]} numberOfLines={1}>{item.merchant}</Text>
        <View style={styles.txMeta}>
          <Text style={[styles.txCategory, { color: color }]}>{item.category}</Text>
          <Text style={[styles.txDot, { color: C.textMuted }]}> · </Text>
          <Text style={[styles.txMethod, { color: C.textMuted }]}>{item.paymentMethod}</Text>
        </View>
      </View>
      <View style={styles.txRight}>
        <Text style={[styles.txAmount, { color: C.text }]}>{formatINRFull(item.amount)}</Text>
        <Pressable onPress={handleDelete} style={styles.deleteBtn}>
          <Ionicons name="trash-outline" size={14} color={C.textMuted} />
        </Pressable>
      </View>
    </Animated.View>
  );
}

export default function TransactionsScreen() {
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const [filter, setFilter] = useState<string>(ALL_FILTER);
  const [refreshing, setRefreshing] = useState(false);

  const { data: transactions = [], isLoading, refetch } = useQuery<Transaction[]>({
    queryKey: ["/api/transactions"],
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/transactions/${id}`);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/transactions"] });
      qc.invalidateQueries({ queryKey: ["/api/insights"] });
      qc.invalidateQueries({ queryKey: ["/api/transactions/monthly"] });
      qc.invalidateQueries({ queryKey: ["/api/budgets"] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    },
  });

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

  const filtered = filter === ALL_FILTER ? transactions : transactions.filter((t) => t.category === filter);
  const groups = groupByDate(filtered);

  const renderItem = ({ item }: { item: { date: string; items: Transaction[] } }) => (
    <View>
      <Text style={[styles.dateLabel, { color: C.textMuted }]}>{item.date}</Text>
      {item.items.map((tx) => (
        <TransactionItem key={tx.id} item={tx} onDelete={(id) => deleteMutation.mutate(id)} />
      ))}
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor: C.bg }]}>
      <View
        style={[
          styles.header,
          {
            paddingTop: Platform.OS === "web" ? 67 + 16 : insets.top + 16,
            backgroundColor: C.bg,
            borderBottomColor: C.border,
          },
        ]}
      >
        <Text style={[styles.headerTitle, { color: C.text }]}>Transactions</Text>
        <Text style={[styles.headerCount, { color: C.textMuted }]}>{transactions.length} total</Text>
      </View>

      <View style={[styles.filterBar, { borderBottomColor: C.border }]}>
        <FlatList
          horizontal
          data={[ALL_FILTER, ...CATEGORIES]}
          keyExtractor={(item) => item}
          contentContainerStyle={styles.filterList}
          showsHorizontalScrollIndicator={false}
          renderItem={({ item }) => (
            <FilterPill
              label={item}
              active={filter === item}
              onPress={() => {
                Haptics.selectionAsync();
                setFilter(item);
              }}
            />
          )}
        />
      </View>

      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator color={C.accent} size="large" />
        </View>
      ) : filtered.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="receipt-outline" size={48} color={C.textMuted} />
          <Text style={[styles.emptyTitle, { color: C.text }]}>No transactions</Text>
          <Text style={[styles.emptySubtitle, { color: C.textMuted }]}>
            {filter === ALL_FILTER
              ? "Simulate a UPI notification from the Dashboard"
              : `No ${filter} transactions yet`}
          </Text>
        </View>
      ) : (
        <FlatList
          data={groups}
          keyExtractor={(item) => item.date}
          renderItem={renderItem}
          contentContainerStyle={[
            styles.list,
            { paddingBottom: Platform.OS === "web" ? 34 + 80 : 100 },
          ]}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.accent} />
          }
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: 0,
  },
  headerTitle: { fontSize: 28, fontFamily: "DMSans_700Bold", letterSpacing: -0.5 },
  headerCount: { fontSize: 13, fontFamily: "DMSans_400Regular", marginTop: 2 },
  filterBar: { borderBottomWidth: 1 },
  filterList: { paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
  },
  pillText: { fontSize: 12, fontFamily: "DMSans_500Medium" },
  loadingContainer: { flex: 1, alignItems: "center", justifyContent: "center" },
  emptyContainer: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8, padding: 24 },
  emptyTitle: { fontSize: 18, fontFamily: "DMSans_600SemiBold" },
  emptySubtitle: { fontSize: 14, fontFamily: "DMSans_400Regular", textAlign: "center", lineHeight: 20 },
  list: { padding: 16, gap: 2 },
  dateLabel: { fontSize: 11, fontFamily: "DMSans_500Medium", letterSpacing: 0.5, textTransform: "uppercase", marginBottom: 8, marginTop: 12 },
  txRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 8,
    gap: 12,
  },
  txIcon: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  txInfo: { flex: 1, gap: 3 },
  txMerchant: { fontSize: 15, fontFamily: "DMSans_500Medium" },
  txMeta: { flexDirection: "row", alignItems: "center" },
  txCategory: { fontSize: 12, fontFamily: "DMSans_400Regular" },
  txDot: { fontSize: 12 },
  txMethod: { fontSize: 12, fontFamily: "DMSans_400Regular" },
  txRight: { alignItems: "flex-end", gap: 4 },
  txAmount: { fontSize: 15, fontFamily: "DMSans_600SemiBold" },
  deleteBtn: { padding: 4 },
});
