import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams, router } from 'expo-router';
import { format, formatDistanceToNowStrict } from 'date-fns';
import { ArrowLeft, CalendarDays, CheckCircle2, PencilLine, Sprout, Trash2 } from 'lucide-react-native';
import { useTheme } from '@/lib/theme';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { Seed, PlantingLog } from '@/types/database';
import { guestDataManager } from '@/utils/guestDataManager';
import {
  buildReminderPayload,
  recommendNextSeeds,
} from '@/lib/services/plantingIntelligence';
import { getSeedPacketInsight, getSeedQuantityLabel } from '@/lib/services/seedCabinetService';

type PlantingOutcome = 'planted' | 'germinated' | 'sprouted' | 'transplanted' | 'failed' | 'harvested';

const OUTCOMES: PlantingOutcome[] = ['planted', 'germinated', 'sprouted', 'transplanted', 'failed', 'harvested'];

function showMessage(title: string, message: string) {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.alert(`${title}\n\n${message}`);
  } else {
    Alert.alert(title, message);
  }
}

export default function SeedDetailScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const { session, isGuest, refreshGuestUsage } = useAuth();
  const { colors } = useTheme();
  const seedId = typeof params.id === 'string' ? params.id : '';

  const [seed, setSeed] = useState<Seed | null>(null);
  const [history, setHistory] = useState<PlantingLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const deletingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [result, setResult] = useState<PlantingOutcome>('planted');

  const recommendation = useMemo(() => {
    if (!seed) return null;
    return recommendNextSeeds([seed])[0] ?? null;
  }, [seed]);

  const loadSeedData = useCallback(async () => {
    if (!seedId) {
      setError('Missing seed ID.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      if (session?.user) {
        const [seedResponse, historyResponse] = await Promise.all([
          supabase
            .from('seeds')
            .select('*')
            .eq('id', seedId)
            .eq('user_id', session.user.id)
            .is('deleted_at', null)
            .maybeSingle(),
          supabase
            .from('planting_logs')
            .select('*')
            .eq('seed_id', seedId)
            .eq('user_id', session.user.id)
            .order('logged_at', { ascending: false }),
        ]);

        if (seedResponse.error) throw seedResponse.error;
        if (!seedResponse.data) {
          setError('Seed not found.');
          return;
        }

        const loadedSeed = seedResponse.data as Seed;
        if (loadedSeed.supplier_id) {
          const supplierResponse = await supabase
            .from('suppliers')
            .select('*')
            .eq('id', loadedSeed.supplier_id)
            .is('deleted_at', null)
            .maybeSingle();
          if (supplierResponse.error) throw supplierResponse.error;
          loadedSeed.suppliers = supplierResponse.data ?? undefined;
        }
        setSeed(loadedSeed);
        setHistory((historyResponse.data || []) as PlantingLog[]);
        return;
      }

      const allSeeds = await guestDataManager.getAllSeeds();
      const guestSeed = allSeeds.find((item) => item.id === seedId) || null;
      if (!guestSeed) {
        setError('Seed not found.');
        return;
      }

      if (guestSeed.supplier_id && !guestSeed.suppliers) {
        const suppliers = await guestDataManager.getAllSuppliers();
        guestSeed.suppliers = suppliers.find((supplier) => supplier.id === guestSeed.supplier_id);
      }
      setSeed(guestSeed);
      setHistory([]);
    } catch (loadError: any) {
      console.error('Error loading seed detail:', loadError);
      setError(loadError?.message || 'Failed to load seed details.');
    } finally {
      setLoading(false);
    }
  }, [seedId, session?.user]);

  useFocusEffect(useCallback(() => {
    void loadSeedData();
  }, [loadSeedData]));

  const handleEdit = () => {
    if (!seed) return;
    if (isGuest && seed.id.startsWith('sample-')) {
      showMessage('Demo Seed', 'Sample seeds cannot be edited. Add your own seeds to edit them.');
      return;
    }

    router.push({ pathname: '/add-seed', params: { id: seed.id, returnTo: '/(tabs)/' } });
  };

  const handleDelete = async () => {
    if (!seed || deletingRef.current) return;
    deletingRef.current = true;
    setDeleting(true);
    let deleted = false;
    try {
      if (isGuest) {
        deleted = await guestDataManager.deleteDemoSeed(seed.id);
        if (!deleted) throw new Error('Seed could not be found.');
        await refreshGuestUsage();
      } else {
        if (!session?.user) throw new Error('Sign in to delete this seed.');
        const { data: updatedSeed, error: updateError } = await supabase.from('seeds')
          .update({ deleted_at: new Date().toISOString() })
          .eq('id', seed.id)
          .eq('user_id', session.user.id)
          .is('deleted_at', null)
          .select('id')
          .maybeSingle();
        if (updateError) throw updateError;
        if (!updatedSeed) throw new Error('Seed could not be found.');
        deleted = true;
        showMessage('Success', 'Seed deleted successfully.');
      }
      router.back();
    } catch (deleteError) {
      console.error('Error deleting seed:', deleteError);
      if (deleted) {
        showMessage('Usage update failed', 'The seed was deleted, but the guest usage count could not be refreshed.');
        router.back();
      } else {
        const message = deleteError && typeof deleteError === 'object' && 'message' in deleteError
          && typeof deleteError.message === 'string' ? deleteError.message : 'Failed to delete seed. Please try again.';
        showMessage('Error', message);
      }
    } finally {
      deletingRef.current = false;
      setDeleting(false);
    }
  };

  const confirmDelete = () => {
    if (!seed || deletingRef.current) return;
    if (isGuest && seed.id.startsWith('sample-')) {
      showMessage('Demo Seed', 'Sample seeds cannot be deleted. Only seeds you added can be removed.');
      return;
    }

    const message = 'Are you sure you want to delete this seed? This action cannot be undone.';
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm(message)) void handleDelete();
      return;
    }
    Alert.alert('Delete Seed', message, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void handleDelete() },
    ]);
  };

  const handleSaveHistory = async () => {
    if (!seed || !session?.user) {
      Alert.alert('Sign in required', 'Planting history is saved to your account.');
      return;
    }

    setSaving(true);
    try {
      const { error: insertError } = await supabase.from('planting_logs').insert({
        seed_id: seed.id,
        user_id: session.user.id,
        logged_at: new Date().toISOString(),
        result,
        notes: notes.trim() || null,
      });

      if (insertError) throw insertError;

      setNotes('');
      setResult('planted');
      await loadSeedData();
    } catch (saveError: any) {
      console.error('Error saving planting history:', saveError);
      Alert.alert('Unable to save history', saveError?.message || 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const openCalendarReminder = () => {
    if (!seed || !recommendation) return;
    const reminder = buildReminderPayload(seed.seed_name, recommendation.reason);
    router.push({
      pathname: '/calendar',
      params: {
        openAddEvent: 'true',
        seedId: seed.id,
        seedName: seed.seed_name,
        category: recommendation.reminderCategory,
        notes: reminder.notes,
        suggestedDate: reminder.suggestedDateISO,
      },
    });
  };

  if (loading) {
    return (
      <View style={[styles.centered, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (error || !seed) {
    return (
      <View style={[styles.centered, { backgroundColor: colors.background }]}>
        <Text style={[styles.errorText, { color: colors.text }]}>{error || 'Seed not found.'}</Text>
        <Pressable style={[styles.primaryButton, { backgroundColor: colors.primary }]} onPress={() => router.back()}>
          <Text style={[styles.primaryButtonText, { color: colors.primaryText }]}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView style={[styles.screen, { backgroundColor: colors.background }]} contentContainerStyle={styles.content}>
      <View style={[styles.header, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Pressable onPress={() => router.back()} style={[styles.iconButton, { borderColor: colors.border }]}>
          <ArrowLeft size={18} color={colors.text} />
        </Pressable>
        <View style={styles.headerCopy}>
          <Text style={[styles.title, { color: colors.text }]}>{seed.seed_name}</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{seed.type}</Text>
        </View>
        <Pressable onPress={openCalendarReminder} style={[styles.iconButton, { borderColor: colors.border }]}>
          <CalendarDays size={18} color={colors.primary} />
        </Pressable>
      </View>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Seed details</Text>
        {seed.description ? <Text style={[styles.bodyText, { color: colors.text }]}>{seed.description}</Text> : null}
        <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
          Quantity: {getSeedQuantityLabel(seed.quantity, seed.quantity_unit)}
        </Text>
        <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
          Status: {getSeedPacketInsight(seed).label}
        </Text>
        {seed.source ? <Text style={[styles.bodyText, { color: colors.textSecondary }]}>Source: {seed.source}</Text> : null}
        {seed.suppliers?.supplier_name ? (
          <Text style={[styles.bodyText, { color: colors.textSecondary }]}>Supplier: {seed.suppliers.supplier_name}</Text>
        ) : null}
        {seed.date_purchased ? (
          <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
            Purchased: {new Date(seed.date_purchased).toLocaleDateString()}
          </Text>
        ) : null}
        {seed.planting_season ? <Text style={[styles.bodyText, { color: colors.textSecondary }]}>Plant: {seed.planting_season}</Text> : null}
        {seed.harvest_season ? <Text style={[styles.bodyText, { color: colors.textSecondary }]}>Harvest: {seed.harvest_season}</Text> : null}
        <View style={styles.actionRow}>
          <Pressable
            onPress={handleEdit}
            accessibilityRole="button"
            accessibilityLabel={`Edit ${seed.seed_name}`}
            style={[styles.actionButton, { borderColor: colors.border }]}
          >
            <PencilLine size={16} color={colors.primary} />
            <Text style={[styles.actionText, { color: colors.text }]}>Edit</Text>
          </Pressable>
          <Pressable
            onPress={confirmDelete}
            disabled={deleting}
            accessibilityRole="button"
            accessibilityLabel={`Delete ${seed.seed_name}`}
            accessibilityState={{ disabled: deleting, busy: deleting }}
            style={[styles.actionButton, { borderColor: colors.border, opacity: deleting ? 0.6 : 1 }]}
          >
            {deleting ? <ActivityIndicator size="small" color={colors.error} /> : <Trash2 size={16} color={colors.error} />}
            <Text style={[styles.actionText, { color: colors.text }]}>Delete</Text>
          </Pressable>
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.row}>
          <Sprout size={18} color={colors.primary} />
          <Text style={[styles.cardTitle, { color: colors.text }]}>Planting guidance</Text>
        </View>
        <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
          {recommendation
            ? `${recommendation.suggestedAction}. ${recommendation.reason}`
            : 'No planting guidance available for this seed yet.'}
        </Text>
      </View>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.row}>
          <CheckCircle2 size={18} color={colors.primary} />
          <Text style={[styles.cardTitle, { color: colors.text }]}>Log planting history</Text>
        </View>
        {!session?.user ? (
          <Text style={[styles.bodyText, { color: colors.textSecondary }]}>Sign in to save planting outcomes against this seed.</Text>
        ) : (
          <>
            <View style={styles.outcomeRow}>
              {OUTCOMES.map((outcome) => (
                <Pressable
                  key={outcome}
                  onPress={() => setResult(outcome)}
                  style={[
                    styles.outcomeChip,
                    {
                      backgroundColor: result === outcome ? colors.primary : colors.background,
                      borderColor: result === outcome ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.outcomeText, { color: result === outcome ? colors.primaryText : colors.text }]}>
                    {outcome}
                  </Text>
                </Pressable>
              ))}
            </View>
            <TextInput
              style={[styles.notesInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
              placeholder="Add notes about the result"
              placeholderTextColor={colors.textSecondary}
              value={notes}
              onChangeText={setNotes}
              multiline
            />
            <Pressable style={[styles.primaryButton, { backgroundColor: colors.primary }]} onPress={() => void handleSaveHistory()} disabled={saving}>
              <Text style={[styles.primaryButtonText, { color: colors.primaryText }]}>{saving ? 'Saving…' : 'Save planting history'}</Text>
            </Pressable>
          </>
        )}
      </View>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.row}>
          <PencilLine size={18} color={colors.primary} />
          <Text style={[styles.cardTitle, { color: colors.text }]}>History</Text>
        </View>
        {history.length === 0 ? (
          <Text style={[styles.bodyText, { color: colors.textSecondary }]}>No planting history yet.</Text>
        ) : (
          history.map((entry) => (
            <View key={entry.id} style={[styles.historyItem, { borderColor: colors.border }]}>
              <View style={styles.historyTopRow}>
                <Text style={[styles.historyResult, { color: colors.text }]}>{entry.result || 'planted'}</Text>
                <Text style={[styles.historyDate, { color: colors.textSecondary }]}>
                  {format(new Date(entry.logged_at), 'MMM d, yyyy')}
                </Text>
              </View>
              <Text style={[styles.historyMeta, { color: colors.textSecondary }]}>Logged {formatDistanceToNowStrict(new Date(entry.logged_at), { addSuffix: true })}</Text>
              {entry.notes ? <Text style={[styles.bodyText, { color: colors.textSecondary }]}>{entry.notes}</Text> : null}
            </View>
          ))
        )}
      </View>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.row}>
          <CalendarDays size={18} color={colors.primary} />
          <Text style={[styles.cardTitle, { color: colors.text }]}>Suggested next reminder</Text>
        </View>
        <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
          {recommendation ? `${recommendation.suggestedAction} on ${format(new Date(recommendation.reminderDateISO), 'MMM d, yyyy')}.` : 'No reminder suggestion available.'}
        </Text>
        <Pressable style={[styles.primaryButton, { backgroundColor: colors.primary }]} onPress={openCalendarReminder}>
          <Text style={[styles.primaryButtonText, { color: colors.primaryText }]}>Send to calendar</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: 16,
    gap: 12,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    gap: 16,
  },
  errorText: {
    fontSize: 16,
    textAlign: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 20,
    padding: 12,
  },
  headerCopy: {
    flex: 1,
    paddingHorizontal: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  iconButton: {
    padding: 10,
    borderRadius: 999,
    borderWidth: 1,
  },
  card: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 14,
    gap: 10,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    padding: 8,
  },
  actionText: {
    fontSize: 13,
    fontWeight: '700',
  },
  bodyText: {
    fontSize: 14,
    lineHeight: 20,
  },
  outcomeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  outcomeChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  outcomeText: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  notesInput: {
    minHeight: 90,
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    fontSize: 14,
    textAlignVertical: 'top',
  },
  primaryButton: {
    borderRadius: 999,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignSelf: 'flex-start',
  },
  primaryButtonText: {
    fontSize: 13,
    fontWeight: '700',
  },
  historyItem: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 4,
  },
  historyTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  historyResult: {
    fontSize: 14,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  historyDate: {
    fontSize: 12,
  },
  historyMeta: {
    fontSize: 12,
  },
});