import React, { useEffect, useState, useRef, useCallback, Component } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  Alert,
  Platform,
} from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { Audio } from 'expo-av';
import { useDropMusic, Drop } from '../hooks/useDropMusic';
import { useGeolocation } from '../hooks/useGeolocation';
import { useAuth } from '../hooks/useAuth';
import { useQuests } from '../hooks/useQuests';
import { useFriends } from '../hooks/useFriends';
import { useToast } from '../contexts/ToastContext';
import { useTheme } from '../contexts/ThemeContext';

const REVEAL_METERS = 50;

function haversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const p1 = (lat1 * Math.PI) / 180;
  const p2 = (lat2 * Math.PI) / 180;
  const dp = ((lat2 - lat1) * Math.PI) / 180;
  const dl = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dp / 2) * Math.sin(dp / 2) +
    Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) * Math.sin(dl / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Error boundary để tránh crash toàn app khi MapView lỗi
class MapErrorBoundary extends Component<
  { children: React.ReactNode; fallback: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() { return { hasError: true }; }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

export default function ExploreScreen() {
  const { getNearbyDrops, collectDrop, addReaction, loading: dropLoading } = useDropMusic();
  const { coords, loading: gpsLoading, error: gpsError } = useGeolocation();
  const { user, userProfile } = useAuth();
  const { updateQuestProgress } = useQuests();
  const { sendFriendRequest, loading: friendLoading } = useFriends();
  const { showToast } = useToast();
  const { colors, isDark } = useTheme();

  const [drops, setDrops] = useState<Drop[]>([]);
  const [fetching, setFetching] = useState(false);
  const [selectedDrop, setSelectedDrop] = useState<Drop | null>(null);
  const mapRef = useRef<MapView>(null);

  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [notifiedUnlocks, setNotifiedUnlocks] = useState<Set<string>>(new Set());

  const fetchDrops = useCallback(async () => {
    if (!coords) return;
    setFetching(true);
    const data = await getNearbyDrops({ lat: coords.lat, lng: coords.lng, radius: 0.5 });
    setDrops(data);
    setFetching(false);
  }, [coords]);

  useEffect(() => {
    fetchDrops();
  }, [fetchDrops]);

  useEffect(() => {
    if (!coords || drops.length === 0 || !user) return;
    let newUnlocks = false;
    const currentNotified = new Set(notifiedUnlocks);
    drops.forEach((drop) => {
      const dist = haversineDistance(coords.lat, coords.lng, drop.coords.lat, drop.coords.lng);
      const isMine = drop.userId === user.uid;
      const isCollected = drop.collectedBy?.includes(user.uid);
      if (dist <= REVEAL_METERS && !currentNotified.has(drop.id) && !isMine && !isCollected) {
        currentNotified.add(drop.id);
        newUnlocks = true;
        setTimeout(() => {
          showToast({ message: 'Đã tìm thấy bài hát ở gần bạn! 📍', type: 'info', duration: 4000 });
        }, 500);
      }
    });
    if (newUnlocks) setNotifiedUnlocks(currentNotified);
  }, [coords, drops, user]);

  useEffect(() => {
    return sound ? () => { sound.unloadAsync(); } : undefined;
  }, [sound]);

  const distanceTo = (drop: Drop) => {
    if (!coords) return Infinity;
    return haversineDistance(coords.lat, coords.lng, drop.coords.lat, drop.coords.lng);
  };

  const isRevealed = (drop: Drop) => distanceTo(drop) <= REVEAL_METERS;

  const getPinColor = (drop: Drop) => {
    if (!user) return '#888888';
    if (drop.userId === user.uid) return '#D900FF';
    if (drop.collectedBy?.includes(user.uid)) return '#FFD700';
    if (isRevealed(drop)) return '#3498DB';
    return '#888888';
  };

  const updateLocation = () => {
    if (!coords) return;
    mapRef.current?.animateToRegion(
      { latitude: coords.lat, longitude: coords.lng, latitudeDelta: 0.01, longitudeDelta: 0.01 },
      500
    );
    fetchDrops();
  };

  const closePanel = async () => {
    if (sound) { await sound.unloadAsync(); setSound(null); setIsPlaying(false); }
    setSelectedDrop(null);
  };

  const togglePlay = async (previewUrl: string) => {
    if (!previewUrl) return;
    try {
      if (sound) {
        if (isPlaying) { await sound.pauseAsync(); setIsPlaying(false); }
        else { await sound.playAsync(); setIsPlaying(true); }
      } else {
        setIsBuffering(true);
        await Audio.setAudioModeAsync({ playsInSilentModeIOS: true });
        const { sound: newSound } = await Audio.Sound.createAsync(
          { uri: previewUrl },
          { shouldPlay: true },
          (status) => {
            if (status.isLoaded) {
              setIsPlaying(status.isPlaying);
              setIsBuffering(status.isBuffering);
              if (status.didJustFinish) { setIsPlaying(false); newSound.setPositionAsync(0); }
            }
          }
        );
        setSound(newSound);
      }
    } catch (e) { console.log('Error playing audio', e); }
  };

  const handleCollect = async () => {
    if (!selectedDrop || !user) return;
    await collectDrop(selectedDrop, user.uid);
    await updateQuestProgress(user.uid, 'collect');
    setSelectedDrop(prev => prev ? { ...prev, collectedBy: [...(prev.collectedBy || []), user.uid] } : null);
    showToast({ message: 'Đã lưu nhạc vào Bộ Sưu Tập! (+20 EXP)', type: 'success' });
    Alert.alert(
      'Thả cảm xúc',
      'Bạn muốn thả cảm xúc cho người drop không?',
      [
        { text: 'Bỏ qua', style: 'cancel', onPress: () => fetchDrops() },
        { text: '❤️', onPress: () => handleReaction('❤️') },
        { text: '🔥', onPress: () => handleReaction('🔥') },
        { text: '👍', onPress: () => handleReaction('👍') },
      ]
    );
  };

  const handleReaction = async (emoji: string) => {
    if (!selectedDrop) return;
    await addReaction(selectedDrop.id, emoji);
    showToast({ message: `Đã thả ${emoji}`, type: 'success', duration: 2000 });
    fetchDrops();
  };

  const handleAddFriend = async (targetId: string) => {
    if (!user) return;
    await sendFriendRequest(user.uid, targetId);
    showToast({ message: 'Đã gửi lời mời kết bạn!', type: 'success' });
  };

  if (gpsLoading || !user) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color="#D900FF" />
        <Text style={[styles.loadingText, { color: colors.subText }]}>📡 Đang lấy vị trí GPS...</Text>
      </View>
    );
  }

  // Hiển thị lỗi GPS thay vì crash
  if (gpsError && !coords) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={{ fontSize: 40, marginBottom: 12 }}>📍</Text>
        <Text style={[styles.loadingText, { color: colors.text, fontWeight: '700', fontSize: 16 }]}>Không có quyền GPS</Text>
        <Text style={[styles.loadingText, { color: colors.subText, textAlign: 'center', marginTop: 8 }]}>
          Hãy vào Cài đặt → Ứng dụng → BeatDrop → Quyền và bật "Vị trí"
        </Text>
      </View>
    );
  }

  const initialRegion = coords
    ? { latitude: coords.lat, longitude: coords.lng, latitudeDelta: 0.01, longitudeDelta: 0.01 }
    : { latitude: 10.776, longitude: 106.701, latitudeDelta: 0.05, longitudeDelta: 0.05 };

  // Selected drop variables (computed outside JSX to avoid IIFE)
  const sel = selectedDrop;
  const isMine = sel ? sel.userId === user.uid : false;
  const isCollected = sel ? sel.collectedBy?.includes(user.uid) ?? false : false;
  const canSeeDetails = isMine || isCollected;
  const revealedDrop = sel ? isRevealed(sel) : false;
  const dist = sel ? distanceTo(sel) : 0;
  const hasPreview = sel ? !!sel.previewUrl : false;
  const dropper = sel ? (sel.userEmail || (sel.userId.slice(0, 10) + '...')) : '';

  const mapFallback = (
    <View style={[styles.center, { backgroundColor: colors.background, flex: 1 }]}>
      <Text style={{ fontSize: 48, marginBottom: 12 }}>🗺️</Text>
      <Text style={[styles.loadingText, { color: colors.text, fontWeight: '700', fontSize: 16 }]}>Bản đồ không khả dụng</Text>
      <Text style={[styles.loadingText, { color: colors.subText, textAlign: 'center' }]}>Thiết bị không hỗ trợ bản đồ hoặc thiếu Google Maps</Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <MapErrorBoundary fallback={mapFallback}>
        <MapView
          ref={mapRef}
          style={styles.map}
          initialRegion={initialRegion}
          showsUserLocation
          showsMyLocationButton
          userInterfaceStyle={isDark ? 'dark' : 'light'}
          onPress={closePanel}
        >
          {drops.map((drop) => (
            <Marker
              key={drop.id}
              coordinate={{ latitude: drop.coords.lat, longitude: drop.coords.lng }}
              pinColor={getPinColor(drop)}
              onPress={() => {
                setSelectedDrop(drop);
                setIsPlaying(false);
                setSound(null);
              }}
            />
          ))}
        </MapView>
      </MapErrorBoundary>

      {/* Floating Header */}
      <View style={[styles.header, { backgroundColor: colors.card }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>🌍 Khám Phá</Text>
        <Text style={[styles.headerSub, { color: colors.subText }]}>{drops.length} drops quanh bạn</Text>
      </View>

      {/* Update Location Button */}
      <TouchableOpacity style={styles.updateBtn} onPress={updateLocation} activeOpacity={0.85}>
        {fetching
          ? <ActivityIndicator size="small" color="#fff" />
          : <Text style={styles.updateBtnText}>📍 Cập nhật</Text>
        }
      </TouchableOpacity>

      {/* Legend */}
      <View style={[styles.legend, { backgroundColor: isDark ? 'rgba(15,15,26,0.88)' : 'rgba(255,255,255,0.92)' }]}>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: '#D900FF' }]} />
          <Text style={[styles.legendText, { color: colors.text }]}>Của tôi</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: '#FFD700' }]} />
          <Text style={[styles.legendText, { color: colors.text }]}>Đã nhặt</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: '#3498DB' }]} />
          <Text style={[styles.legendText, { color: colors.text }]}>Gần đây</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: '#888' }]} />
          <Text style={[styles.legendText, { color: colors.text }]}>Bí ẩn</Text>
        </View>
      </View>

      {/* Bottom Panel */}
      {sel && (
        <View style={[styles.panel, { backgroundColor: colors.card }]}>
          <View style={styles.panelHandle} />

          <View style={styles.panelContent}>
            {/* Artwork */}
            {canSeeDetails && sel.artworkUrl ? (
              <Image source={{ uri: sel.artworkUrl }} style={styles.artwork} />
            ) : (
              <View style={[styles.artworkBox, { backgroundColor: revealedDrop ? '#1A2A4A' : colors.border }]}>
                <Text style={styles.artworkEmoji}>{revealedDrop ? '🎁' : '🔒'}</Text>
              </View>
            )}

            {/* Info */}
            <View style={styles.panelInfo}>
              {canSeeDetails ? (
                <>
                  <Text style={[styles.trackName, { color: colors.text }]} numberOfLines={2}>
                    {sel.trackName || sel.playlist || 'Không rõ'}
                  </Text>
                  {!!sel.artistName && (
                    <Text style={[styles.artistName, { color: colors.subText }]} numberOfLines={1}>
                      {sel.artistName}
                    </Text>
                  )}
                  {!!sel.genre && <Text style={styles.genreText}>{sel.genre}</Text>}
                  <Text style={[styles.distanceText, { color: colors.primary }]}>
                    📍 {dist.toFixed(0)}m cách đây
                  </Text>

                  <View style={styles.actionRow}>
                    <View style={styles.badge}>
                      <Text style={styles.badgeGreen}>{isMine ? '🌟 Drop của tôi' : '✅ Đã nhặt'}</Text>
                    </View>
                    {hasPreview ? (
                      <TouchableOpacity style={styles.playBtn} onPress={() => togglePlay(sel.previewUrl!)}>
                        {isBuffering ? (
                          <ActivityIndicator size="small" color="#fff" />
                        ) : (
                          <Text style={styles.playBtnText}>{isPlaying ? '⏸️ Dừng' : '▶️ Nghe thử'}</Text>
                        )}
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity
                        style={[styles.playBtn, { backgroundColor: '#3A3A5E' }]}
                        onPress={() => Alert.alert('Rất tiếc!', 'Bài hát này không có bản nghe thử.')}
                      >
                        <Text style={[styles.playBtnText, { color: '#888' }]}>🚫 Không Preview</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                  {!!sel.reactionCount && (
                    <Text style={styles.reactionCountText}>🔥 {sel.reactionCount} người đã thả cảm xúc</Text>
                  )}
                </>
              ) : revealedDrop ? (
                <View>
                  <Text style={[styles.mysteryTitle, { color: colors.text }]}>🎁 Có nhạc ở đây!</Text>
                  <Text style={[styles.mysteryDist, { color: colors.subText }]}>
                    Bạn đã ở rất gần. Hãy nhặt để xem là bài gì!
                  </Text>
                  <TouchableOpacity style={styles.collectBtn} onPress={handleCollect} disabled={dropLoading}>
                    {dropLoading
                      ? <ActivityIndicator size="small" color="#fff" />
                      : <Text style={styles.collectBtnText}>📥 Nhặt bài hát (+20 EXP)</Text>
                    }
                  </TouchableOpacity>
                </View>
              ) : (
                <View>
                  <Text style={[styles.mysteryTitle, { color: colors.text }]}>🎵 Bí ẩn...</Text>
                  <Text style={[styles.mysteryDist, { color: colors.subText }]}>
                    Còn {Math.round(dist)}m nữa để mở khóa!
                  </Text>
                  <View style={styles.badge}>
                    <Text style={styles.badgeRed}>🔒 Chưa đến nơi</Text>
                  </View>
                </View>
              )}
            </View>
          </View>

          {/* Capsule Message */}
          {canSeeDetails && sel.message ? (
            <View style={[styles.capsuleBox, { borderLeftColor: isMine ? colors.primary : '#3498DB' }]}>
              <Text style={styles.capsuleLabel}>✉️ Lời nhắn từ người thả:</Text>
              <Text style={[styles.capsuleText, { color: colors.text }]}>"{sel.message}"</Text>
            </View>
          ) : null}

          {/* Dropper Row */}
          <View style={[styles.dropperRow, { borderTopColor: colors.border }]}>
            <View style={[styles.avatarCircle, { backgroundColor: colors.border }]}>
              <Text style={styles.avatarText}>{sel.userEmail ? sel.userEmail[0].toUpperCase() : '?'}</Text>
            </View>
            <Text style={[styles.dropperValue, { color: colors.text }]}>{dropper}</Text>
            {!isMine && !userProfile?.friends?.includes(sel.userId) && (
              <TouchableOpacity
                style={styles.addFriendBtn}
                onPress={() => handleAddFriend(sel.userId)}
                disabled={friendLoading}
              >
                <Text style={styles.addFriendBtnText}>+ Thêm bạn</Text>
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity onPress={closePanel} style={styles.closeBtn}>
            <Text style={[styles.closeBtnText, { color: colors.subText }]}>Đóng ✕</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 12, fontSize: 14 },
  header: {
    position: 'absolute', top: 48, left: 16,
    borderRadius: 12, paddingVertical: 8, paddingHorizontal: 14,
    elevation: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2, shadowRadius: 4,
  },
  headerTitle: { fontWeight: '800', fontSize: 18 },
  headerSub: { fontSize: 11, marginTop: 2 },
  updateBtn: {
    position: 'absolute', top: 48, right: 16,
    backgroundColor: '#D900FF', borderRadius: 12,
    paddingVertical: 10, paddingHorizontal: 14, elevation: 4,
  },
  updateBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  legend: {
    position: 'absolute', bottom: 16, left: 16,
    borderRadius: 10, padding: 10, gap: 6,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontSize: 11 },
  panel: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    borderTopLeftRadius: 20, borderTopRightRadius: 20,
    padding: 20, paddingBottom: 36,
    elevation: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.4, shadowRadius: 12,
  },
  panelHandle: {
    width: 40, height: 4, backgroundColor: '#3A3A5E',
    borderRadius: 2, alignSelf: 'center', marginBottom: 16,
  },
  panelContent: { flexDirection: 'row', gap: 14, marginBottom: 14 },
  artwork: { width: 72, height: 72, borderRadius: 10 },
  artworkBox: { width: 72, height: 72, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  artworkEmoji: { fontSize: 32 },
  panelInfo: { flex: 1 },
  trackName: { fontSize: 16, fontWeight: '700', marginBottom: 4 },
  artistName: { fontSize: 13, marginBottom: 6 },
  distanceText: { fontSize: 12, marginBottom: 6 },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  badge: { borderRadius: 6, paddingVertical: 3, paddingHorizontal: 8, backgroundColor: 'rgba(0,0,0,0.2)' },
  badgeGreen: { color: '#D900FF', fontSize: 11, fontWeight: '600' },
  badgeRed: { color: '#FF6B6B', fontSize: 11, fontWeight: '600' },
  playBtn: { backgroundColor: '#D900FF', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, flexDirection: 'row', alignItems: 'center', minWidth: 80 },
  playBtnText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  collectBtn: { backgroundColor: '#3498DB', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8, marginTop: 6, alignItems: 'center' },
  collectBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  mysteryTitle: { fontSize: 16, fontWeight: '700', marginBottom: 4 },
  mysteryDist: { fontSize: 12, marginBottom: 6 },
  capsuleBox: { borderRadius: 10, padding: 12, marginBottom: 12, borderLeftWidth: 3, backgroundColor: 'rgba(52,152,219,0.1)' },
  capsuleLabel: { color: '#3498DB', fontSize: 12, fontWeight: '700', marginBottom: 4 },
  capsuleText: { fontSize: 14, fontStyle: 'italic' },
  dropperRow: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, paddingTop: 10, marginBottom: 12 },
  avatarCircle: { width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center', marginRight: 10 },
  avatarText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  dropperValue: { fontSize: 13, fontWeight: '600', flex: 1 },
  addFriendBtn: { backgroundColor: '#FFD70022', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, borderWidth: 1, borderColor: '#FFD700' },
  addFriendBtnText: { color: '#FFD700', fontSize: 11, fontWeight: '700' },
  closeBtn: { alignItems: 'center', paddingVertical: 6 },
  closeBtnText: { fontSize: 13 },
  genreText: { color: '#FFD700', fontSize: 11, marginBottom: 6, fontWeight: '600' },
  reactionCountText: { color: '#FF4444', fontSize: 11, marginTop: 8, fontStyle: 'italic' },
});
