import React, { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { captureRef, releaseCapture } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { useLanguage } from '../context/LanguageContext';
import { FACEBOOK_PAGE_URL } from '../config';

export default function PhotoSharePreview({ uri, name }: { uri: string; name?: string }) {
  const { t } = useLanguage();
  const [festive, setFestive] = useState(false);
  const [photoLoaded, setPhotoLoaded] = useState(false);
  const [logoLoaded, setLogoLoaded] = useState(false);
  const [ratio, setRatio] = useState(1);
  const [busy, setBusy] = useState(false);
  const inProgress = useRef(false);
  const card = useRef<View>(null);
  const share = async () => {
    if (inProgress.current || !photoLoaded || !logoLoaded) return;
    inProgress.current = true;
    setBusy(true);
    let file: string | undefined;
    try {
      if (!await Sharing.isAvailableAsync()) throw new Error('Sharing unavailable');
      file = await captureRef(card, { format: 'jpg', quality: 0.95, result: 'tmpfile', width: 1440 });
      await Sharing.shareAsync(file, { mimeType: 'image/jpeg', UTI: 'public.jpeg', dialogTitle: t('Partager sur notre page') });
    } catch {
      Alert.alert(t('Erreur'), t('Impossible de partager la photo. Réessayez.'));
    } finally {
      if (file) releaseCapture(file);
      inProgress.current = false;
      setBusy(false);
    }
  };
  return <View style={styles.container}>
    <View style={styles.choices}>
      {[false, true].map(value => <TouchableOpacity key={String(value)} accessibilityRole="radio"
        accessibilityState={{ checked: festive === value }} disabled={busy}
        style={[styles.choice, festive === value && styles.selected]} onPress={() => setFestive(value)}>
        <Text>{value ? t('Style festif') : t('Logo discret')}</Text>
      </TouchableOpacity>)}
    </View>
    <View ref={card} collapsable={false} style={[styles.card, { aspectRatio: ratio }]}>
      <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="contain"
        onLoad={event => {
          const { width, height } = event.nativeEvent.source;
          if (width > 0 && height > 0) setRatio(width / height);
          setPhotoLoaded(true);
        }} onError={() => { setPhotoLoaded(false); Alert.alert(t('Erreur'), t('Impossible de charger la photo.')); }} />
      {festive && <View pointerEvents="none" style={styles.frame}>
        <View style={styles.stamp}><Text style={styles.stampText}>{t('Un Orval ici !')}</Text><Text style={styles.brand}>★ ORVALMAPS ★</Text></View>
        {!!name?.trim() && <Text numberOfLines={2} style={styles.place}>{name.trim()}</Text>}
      </View>}
      <Image source={require('../../assets/icon.png')} style={styles.logo} onLoad={() => setLogoLoaded(true)} />
    </View>
    <Text style={styles.hint}>{t('La photo originale reste utilisée pour le lieu.')}</Text>
    <TouchableOpacity accessibilityRole="button" disabled={busy || !photoLoaded || !logoLoaded}
      style={[styles.share, (!photoLoaded || !logoLoaded || busy) && { opacity: 0.5 }]}
      onPress={() => Alert.alert(t('Partager sur notre page'), t('Partagez la photo ou ouvrez notre page Facebook. La publication se termine dans Facebook.'), [
        { text: t('Annuler'), style: 'cancel' },
        ...(FACEBOOK_PAGE_URL ? [{ text: t('Ouvrir notre page Facebook'), onPress: () => {
          Linking.openURL(FACEBOOK_PAGE_URL).catch(() => Alert.alert(t('Erreur'), t("Impossible d'ouvrir le lien.")));
        } }] : []),
        { text: t('Partager la photo'), onPress: share },
      ])}>
      {busy ? <ActivityIndicator color="white" /> : <Text style={styles.shareText}>{t('Partager sur notre page')}</Text>}
    </TouchableOpacity>
  </View>;
}

const styles = StyleSheet.create({
  container: { marginBottom: 16 }, choices: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  choice: { flex: 1, padding: 12, borderWidth: 1, borderColor: '#ccc', borderRadius: 10, alignItems: 'center' },
  selected: { backgroundColor: '#fff0d9', borderColor: '#ff8c00' },
  card: { width: '100%', backgroundColor: '#fff', overflow: 'hidden' },
  logo: { position: 'absolute', right: '3%', bottom: '3%', width: '16%', aspectRatio: 1, borderRadius: 8 },
  frame: { ...StyleSheet.absoluteFillObject, borderWidth: 7, borderColor: '#ffb52e', padding: 10, justifyContent: 'space-between' },
  stamp: { alignSelf: 'flex-start', backgroundColor: '#183d27', borderRadius: 12, padding: 10, maxWidth: '85%' },
  stampText: { fontSize: 22, fontWeight: '900', color: '#ffcf58' },
  brand: { color: '#fff', fontSize: 11, fontWeight: 'bold', marginTop: 4, letterSpacing: 2 },
  place: { maxWidth: '76%', color: '#fff', backgroundColor: '#183d27', padding: 8, borderRadius: 8, fontSize: 16, fontWeight: 'bold' },
  hint: { color: '#666', fontSize: 12, marginVertical: 10 },
  share: { padding: 14, borderRadius: 10, backgroundColor: '#24543a', alignItems: 'center' },
  shareText: { color: '#fff', fontWeight: 'bold', textAlign: 'center' },
});
