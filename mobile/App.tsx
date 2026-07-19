import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { SQLiteDatabase } from 'expo-sqlite';
import { createItem, findItem, listEvents, listItems, openLifeLineDatabase } from './src/database';
import { categoryLabel, getDisplayName, hasUnknownTarget, isDueSoon, nearestTargetDate } from './src/lifecycle';
import type { ItemCategory, ItemEvent, ItemWithMilestones, NewItemInput } from './src/types';

type Screen = 'home' | 'new' | 'detail';

const categories: ItemCategory[] = ['food', 'cosmetic', 'household', 'consumable', 'maintenance', 'emergency', 'other'];
const emptyForm: NewItemInput = {
  name: '',
  category: 'food',
  purchaseDate: '',
  openedDate: '',
  startedDate: '',
  targetDate: '',
  memo: '',
};

export default function App() {
  const [db, setDb] = useState<SQLiteDatabase | null>(null);
  const [items, setItems] = useState<ItemWithMilestones[]>([]);
  const [events, setEvents] = useState<ItemEvent[]>([]);
  const [screen, setScreen] = useState<Screen>('home');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [selectedItem, setSelectedItem] = useState<ItemWithMilestones | null>(null);
  const [form, setForm] = useState<NewItemInput>(emptyForm);
  const [loading, setLoading] = useState(true);

  const refreshItems = useCallback(async (database: SQLiteDatabase) => {
    setItems(await listItems(database));
  }, []);

  useEffect(() => {
    let mounted = true;
    openLifeLineDatabase()
      .then(async (database) => {
        if (!mounted) return;
        setDb(database);
        await refreshItems(database);
      })
      .catch((error) => Alert.alert('初期化エラー', String(error)))
      .finally(() => mounted && setLoading(false));
    return () => {
      mounted = false;
    };
  }, [refreshItems]);

  useEffect(() => {
    if (!db || !selectedItemId) return;
    findItem(db, selectedItemId).then(setSelectedItem);
    listEvents(db, selectedItemId).then(setEvents);
  }, [db, selectedItemId, items]);

  const dueSoonItems = useMemo(() => items.filter((item) => isDueSoon(item)), [items]);
  const unknownItems = useMemo(() => items.filter((item) => hasUnknownTarget(item)), [items]);

  async function handleCreate() {
    if (!db) return;
    if (!form.name.trim() && !form.targetDate.trim()) {
      Alert.alert('確認', '名称または目標日のどちらかを入力してください。名称未設定でも保存できます。');
      return;
    }
    const id = await createItem(db, form);
    setForm(emptyForm);
    await refreshItems(db);
    setSelectedItemId(id);
    setScreen('detail');
  }

  function openDetail(itemId: string) {
    setSelectedItemId(itemId);
    setScreen('detail');
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.centered}>
        <ActivityIndicator />
        <Text style={styles.muted}>LifeLineを準備しています...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.title}>LifeLine</Text>
        <Text style={styles.subtitle}>目安日を断定せず、確認のために管理します。</Text>
      </View>

      <View style={styles.tabs}>
        <TabButton active={screen === 'home'} label="ホーム" onPress={() => setScreen('home')} />
        <TabButton active={screen === 'new'} label="新規登録" onPress={() => setScreen('new')} />
      </View>

      {screen === 'home' && (
        <HomeScreen
          dueSoonItems={dueSoonItems}
          unknownItems={unknownItems}
          items={items}
          onOpenDetail={openDetail}
        />
      )}
      {screen === 'new' && (
        <NewItemScreen form={form} setForm={setForm} onCreate={handleCreate} />
      )}
      {screen === 'detail' && selectedItem && (
        <DetailScreen item={selectedItem} events={events} onBack={() => setScreen('home')} />
      )}
    </SafeAreaView>
  );
}

function HomeScreen({
  dueSoonItems,
  unknownItems,
  items,
  onOpenDetail,
}: {
  dueSoonItems: ItemWithMilestones[];
  unknownItems: ItemWithMilestones[];
  items: ItemWithMilestones[];
  onOpenDetail: (itemId: string) => void;
}) {
  return (
    <FlatList
      style={styles.content}
      data={items}
      keyExtractor={(item) => item.id}
      ListHeaderComponent={(
        <View>
          <Section title="期限が近いアイテム" items={dueSoonItems} empty="近い目標日はありません。" onOpenDetail={onOpenDetail} />
          <Section title="期限不明のアイテム" items={unknownItems} empty="目標日未設定のアイテムはありません。" onOpenDetail={onOpenDetail} />
          <Text style={styles.sectionTitle}>登録済みアイテム一覧</Text>
        </View>
      )}
      renderItem={({ item }) => <ItemCard item={item} onPress={() => onOpenDetail(item.id)} />}
      ListEmptyComponent={<Text style={styles.empty}>登録済みアイテムはありません。</Text>}
    />
  );
}

function Section({ title, items, empty, onOpenDetail }: { title: string; items: ItemWithMilestones[]; empty: string; onOpenDetail: (itemId: string) => void }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {items.length === 0 ? <Text style={styles.empty}>{empty}</Text> : items.map((item) => <ItemCard key={item.id} item={item} onPress={() => onOpenDetail(item.id)} />)}
    </View>
  );
}

function ItemCard({ item, onPress }: { item: ItemWithMilestones; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" style={styles.card} onPress={onPress}>
      <Text style={styles.cardTitle}>{getDisplayName(item)}</Text>
      <Text style={styles.cardMeta}>{categoryLabel(item.category)} / 目標日: {nearestTargetDate(item) ?? '未設定'}</Text>
      {item.memo ? <Text style={styles.cardMemo}>{item.memo}</Text> : null}
    </Pressable>
  );
}

function NewItemScreen({ form, setForm, onCreate }: { form: NewItemInput; setForm: (value: NewItemInput) => void; onCreate: () => void }) {
  const update = (key: keyof NewItemInput, value: string) => setForm({ ...form, [key]: value });
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.content}>
      <ScrollView keyboardShouldPersistTaps="handled">
        <Text style={styles.sectionTitle}>新規登録</Text>
        <Field label="名前" value={form.name} onChangeText={(value) => update('name', value)} placeholder="名称未設定でも保存できます" />
        <Text style={styles.label}>カテゴリ</Text>
        <View style={styles.categoryGrid}>
          {categories.map((category) => (
            <Pressable key={category} style={[styles.categoryButton, form.category === category && styles.categoryButtonActive]} onPress={() => update('category', category)}>
              <Text style={[styles.categoryText, form.category === category && styles.categoryTextActive]}>{categoryLabel(category)}</Text>
            </Pressable>
          ))}
        </View>
        <Field label="購入日" value={form.purchaseDate} onChangeText={(value) => update('purchaseDate', value)} placeholder="YYYY-MM-DD" />
        <Field label="開封日" value={form.openedDate} onChangeText={(value) => update('openedDate', value)} placeholder="YYYY-MM-DD" />
        <Field label="使用開始日" value={form.startedDate} onChangeText={(value) => update('startedDate', value)} placeholder="YYYY-MM-DD" />
        <Field label="目標日" value={form.targetDate} onChangeText={(value) => update('targetDate', value)} placeholder="YYYY-MM-DD / 未入力可" />
        <Field label="メモ" value={form.memo} onChangeText={(value) => update('memo', value)} placeholder="保管場所、数量、確認事項など" multiline />
        <Pressable style={styles.primaryButton} onPress={onCreate}>
          <Text style={styles.primaryButtonText}>保存</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function DetailScreen({ item, events, onBack }: { item: ItemWithMilestones; events: ItemEvent[]; onBack: () => void }) {
  return (
    <ScrollView style={styles.content}>
      <Pressable onPress={onBack} style={styles.backButton}>
        <Text style={styles.backButtonText}>← ホームへ戻る</Text>
      </Pressable>
      <Text style={styles.sectionTitle}>{getDisplayName(item)}</Text>
      <View style={styles.card}>
        <Text>カテゴリ: {categoryLabel(item.category)}</Text>
        <Text>購入日: {item.purchaseDate ?? '未設定'}</Text>
        <Text>開封日: {item.openedDate ?? '未設定'}</Text>
        <Text>使用開始日: {item.startedDate ?? '未設定'}</Text>
        <Text>メモ: {item.memo ?? 'なし'}</Text>
      </View>
      <Text style={styles.sectionTitle}>複数の目標日</Text>
      {item.milestones.map((milestone) => (
        <View key={milestone.id} style={styles.card}>
          <Text style={styles.cardTitle}>{milestone.label}</Text>
          <Text>目標日: {milestone.targetDate ?? '未設定'}</Text>
          <Text>状態: {milestone.status}</Text>
          <Text>{milestone.note ?? 'この日付はユーザー入力またはサンプルによる目安です。'}</Text>
        </View>
      ))}
      <Text style={styles.sectionTitle}>イベント履歴</Text>
      {events.map((event) => (
        <View key={event.id} style={styles.card}>
          <Text style={styles.cardTitle}>{event.eventType}</Text>
          <Text>{event.eventDate}</Text>
          {event.note ? <Text>{event.note}</Text> : null}
        </View>
      ))}
    </ScrollView>
  );
}

function Field({ label, ...props }: { label: string; value: string; onChangeText: (value: string) => void; placeholder?: string; multiline?: boolean }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput style={[styles.input, props.multiline && styles.multiline]} autoCapitalize="none" {...props} />
    </View>
  );
}

function TabButton({ active, label, onPress }: { active: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable style={[styles.tabButton, active && styles.tabButtonActive]} onPress={onPress}>
      <Text style={[styles.tabText, active && styles.tabTextActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f7f7f2' },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f7f7f2', gap: 12 },
  header: { padding: 20, backgroundColor: '#1f4f46' },
  title: { color: '#fff', fontSize: 28, fontWeight: '700' },
  subtitle: { color: '#e5f2ed', marginTop: 6 },
  tabs: { flexDirection: 'row', padding: 12, gap: 8, backgroundColor: '#fff' },
  tabButton: { flex: 1, padding: 12, borderRadius: 999, backgroundColor: '#e8ede9', alignItems: 'center' },
  tabButtonActive: { backgroundColor: '#2f7d6d' },
  tabText: { color: '#1f4f46', fontWeight: '700' },
  tabTextActive: { color: '#fff' },
  content: { flex: 1, padding: 16 },
  section: { marginBottom: 20 },
  sectionTitle: { fontSize: 20, fontWeight: '700', marginBottom: 10, color: '#22332f' },
  card: { padding: 14, borderRadius: 14, backgroundColor: '#fff', marginBottom: 10, borderWidth: 1, borderColor: '#dde5df' },
  cardTitle: { fontSize: 17, fontWeight: '700', color: '#243b35', marginBottom: 4 },
  cardMeta: { color: '#4c615b' },
  cardMemo: { color: '#5f6f69', marginTop: 6 },
  empty: { color: '#65736f', paddingVertical: 8 },
  muted: { color: '#65736f' },
  field: { marginBottom: 14 },
  label: { fontWeight: '700', color: '#22332f', marginBottom: 6 },
  input: { borderWidth: 1, borderColor: '#c9d6d0', borderRadius: 10, padding: 12, backgroundColor: '#fff' },
  multiline: { minHeight: 88, textAlignVertical: 'top' },
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  categoryButton: { paddingVertical: 8, paddingHorizontal: 10, borderRadius: 999, borderWidth: 1, borderColor: '#9eb2aa', backgroundColor: '#fff' },
  categoryButtonActive: { backgroundColor: '#2f7d6d', borderColor: '#2f7d6d' },
  categoryText: { color: '#1f4f46', fontWeight: '600' },
  categoryTextActive: { color: '#fff' },
  primaryButton: { padding: 14, borderRadius: 12, backgroundColor: '#2f7d6d', alignItems: 'center', marginVertical: 20 },
  primaryButtonText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  backButton: { marginBottom: 12 },
  backButtonText: { color: '#2f7d6d', fontWeight: '700' },
});
