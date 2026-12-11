import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useLanguage } from '../context/LanguageContext';
import { Place } from '../types/Place';
import { decidePriceReport, fetchPriceReports, parsePrice, priceDate, PriceReport, submitPriceReport } from '../api/priceReports';

export function PriceReportModal({ place, onClose }: { place: Place | null; onClose: () => void }) {
  const { t, errorMessage } = useLanguage();
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  useEffect(() => { setValue(''); }, [place?.id]);
  const close = () => { if (!sending.current) onClose(); };
  const submit = async () => {
    if (!place || sending.current) return;
    const price = parsePrice(value);
    if (price === null) { Alert.alert(t('Erreur'), t('Saisissez un prix entre 0,01 et 999,99 €, avec deux décimales maximum.')); return; }
    if (price === place.price) { Alert.alert(t('Erreur'), t('Le nouveau prix doit être différent du prix affiché.')); return; }
    sending.current = true;
    setBusy(true);
    try {
      await submitPriceReport(place.id, price);
      onClose();
      Alert.alert(t('Merci !'), t('Votre correction de prix est en attente de validation par un administrateur.'));
    } catch (error) {
      Alert.alert(t('Erreur'), errorMessage(error, 'Impossible d’envoyer le signalement. Réessayez.'));
    } finally { sending.current = false; setBusy(false); }
  };
  return <Modal visible={!!place} transparent animationType="fade" onRequestClose={close}>
    <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View style={styles.card} accessibilityViewIsModal>
        <ScrollView keyboardShouldPersistTaps="handled">
          <Text accessibilityRole="header" style={styles.title}>{t('Signaler un prix incorrect')}</Text>
          <Text style={styles.text}>{place?.name}</Text>
          <Text style={styles.text}>{t('Le prix publié sera modifié uniquement après validation par un administrateur.')}</Text>
          <Text style={styles.text}>{t('Nouveau prix constaté (€)')}</Text>
          <TextInput accessibilityLabel={t('Nouveau prix constaté (€)')} style={styles.input} value={value} onChangeText={setValue} keyboardType="decimal-pad" maxLength={6} editable={!busy} />
          <TouchableOpacity accessibilityRole="button" style={styles.button} disabled={busy} onPress={submit}>
            {busy ? <ActivityIndicator color="white" /> : <Text style={styles.buttonText}>{t('Envoyer')}</Text>}
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" disabled={busy} style={styles.close} onPress={close}><Text>{t('Annuler')}</Text></TouchableOpacity>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}

export function PriceReportQueue({ onApproved }: { onApproved: () => Promise<void> }) {
  const { t, language, errorMessage } = useLanguage();
  const [reports, setReports] = useState<PriceReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const processing = useRef(false);
  const mounted = useRef(true);
  const refresh = async () => {
    setLoading(true); setError(null);
    try { const rows = await fetchPriceReports(); if (mounted.current) setReports(rows); }
    catch (e) { if (mounted.current) setError(e); }
    finally { if (mounted.current) setLoading(false); }
  };
  useEffect(() => { mounted.current = true; void refresh(); return () => { mounted.current = false; }; }, []);
  const decide = async (report: PriceReport, approve: boolean) => {
    if (processing.current) return;
    processing.current = true; setBusy(true);
    let saved = false;
    try {
      await decidePriceReport(report.id, approve);
      saved = true;
      if (mounted.current) setReports(rows => rows.filter(row => row.id !== report.id));
      if (approve) await onApproved();
    } catch (e) {
      Alert.alert(t('Erreur'), saved
        ? t('La décision est enregistrée, mais le rafraîchissement a échoué. Rouvrez la carte pour réessayer.')
        : errorMessage(e, 'Impossible de traiter ce signalement. Actualisez la liste et réessayez.'));
    } finally {
      processing.current = false;
      if (mounted.current) { setBusy(false); await refresh(); }
    }
  };
  const money = (price: number) => new Intl.NumberFormat(language, { style: 'currency', currency: 'EUR' }).format(price);
  return <View style={{ flex: 1 }}>
    {error != null && <View style={styles.notice}><Text accessibilityRole="alert">{errorMessage(error, 'Impossible de charger les signalements. Réessayez.')}</Text></View>}
    <TouchableOpacity accessibilityRole="button" style={styles.close} disabled={busy || loading} onPress={refresh}><Text>{t('Actualiser')}</Text></TouchableOpacity>
    {loading && <ActivityIndicator color="#ff8c00" />}
    <FlatList data={reports} keyExtractor={item => String(item.id)} contentContainerStyle={{ padding: 20 }} renderItem={({ item }) => <View style={styles.report}>
      <Text style={styles.title}>{item.placeName}</Text>
      <Text style={styles.text}>{item.city}</Text>
      <Text style={styles.text}>{t('Prix affiché : {price}', { price: item.previousPrice == null ? '—' : money(item.previousPrice) })}</Text>
      <Text style={styles.text}>{t('Prix proposé : {price}', { price: money(item.proposedPrice) })}</Text>
      <Text style={styles.text}>{t('Signalé le {date}', { date: priceDate(item.createdAt) || '—' })}</Text>
      <View style={styles.actions}>
        <TouchableOpacity accessibilityRole="button" disabled={busy} style={[styles.button, { flex: 1, opacity: busy ? 0.5 : 1 }]} onPress={() => decide(item, true)}><Text style={styles.buttonText}>{t('Valider')}</Text></TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" disabled={busy} style={[styles.button, { flex: 1, backgroundColor: '#666', opacity: busy ? 0.5 : 1 }]} onPress={() => decide(item, false)}><Text style={styles.buttonText}>{t('Refuser')}</Text></TouchableOpacity>
      </View>
    </View>} ListEmptyComponent={!loading && !error ? <Text style={styles.text}>{t('Aucun prix à vérifier.')}</Text> : null} />
  </View>;
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: 'rgba(0,0,0,0.5)' },
  card: { width: '100%', maxWidth: 440, maxHeight: '90%', padding: 24, borderRadius: 20, backgroundColor: 'white' },
  title: { fontWeight: 'bold', fontSize: 18, color: '#994c00', marginBottom: 12 },
  text: { color: '#333', fontSize: 14, lineHeight: 21, marginBottom: 10 },
  input: { borderWidth: 1, borderColor: '#999', borderRadius: 8, padding: 12, marginBottom: 16, fontSize: 18, color: '#333' },
  button: { backgroundColor: '#a65300', borderRadius: 8, padding: 14, alignItems: 'center' },
  buttonText: { color: 'white', fontWeight: 'bold', textAlign: 'center' },
  close: { padding: 16, alignItems: 'center' },
  actions: { flexDirection: 'row', gap: 12 },
  report: { padding: 16, backgroundColor: '#f9f9f9', borderRadius: 10, marginBottom: 16 },
  notice: { padding: 16, backgroundColor: '#fff4e5' },
});
