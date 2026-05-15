import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Image,
} from 'react-native';
import { Audio } from 'expo-av';
import { useDropMusic } from '../hooks/useDropMusic';
import { useGeolocation } from '../hooks/useGeolocation';
import { useMusicSearch, MusicResult } from '../hooks/useMusicSearch';
import { useQuests } from '../hooks/useQuests';
import { useTheme } from '../contexts/ThemeContext';

type Props = {
  user: any;
};

export default function DropMusicScreen({ user }: Props) {
  const { dropMusic, loading, error } = useDropMusic();
  const { coords, loading: gpsLoading, error: gpsError } = useGeolocation();
  const { updateQuestProgress } = useQuests();
  const { colors } = useTheme();
  
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTrack, setSelectedTrack] = useState<MusicResult | null>(null);
  const [message, setMessage] = useState(''); // Music Capsule message

  const { results, loading: searchLoading, error: searchError } = useMusicSearch(searchQuery);

  // Audio state for previewing track before dropping
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);

  const [expireOption, setExpireOption] = useState<'never' | '1h' | '24h' | 'custom'>('never');
  const [customHours, setCustomHours] = useState('');

  // Clean up audio
  useEffect(() => {
    return sound
      ? () => {
          sound.unloadAsync();
        }
      : undefined;
  }, [sound]);

  const handleSelectTrack = async (track: MusicResult) => {
    if (sound) {
      await sound.unloadAsync();
      setSound(null);
      setIsPlaying(false);
    }
    setSelectedTrack(track);
    setSearchQuery('');
  };

  const clearSelection = async () => {
    if (sound) {
      await sound.unloadAsync();
      setSound(null);
      setIsPlaying(false);
    }
    setSelectedTrack(null);
    setMessage('');
    setExpireOption('never');
    setCustomHours('');
  };

  const togglePlay = async () => {
    if (!selectedTrack?.previewUrl) return;

    try {
      if (sound) {
        if (isPlaying) {
          await sound.pauseAsync();
          setIsPlaying(false);
        } else {
          await sound.playAsync();
          setIsPlaying(true);
        }
      } else {
        setIsBuffering(true);
        await Audio.setAudioModeAsync({ playsInSilentModeIOS: true });
        const { sound: newSound } = await Audio.Sound.createAsync(
          { uri: selectedTrack.previewUrl },
          { shouldPlay: true },
          (status) => {
            if (status.isLoaded) {
              setIsPlaying(status.isPlaying);
              setIsBuffering(status.isBuffering);
              if (status.didJustFinish) {
                setIsPlaying(false);
                newSound.setPositionAsync(0);
              }
            }
          }
        );
        setSound(newSound);
      }
    } catch (e) {
      console.log('Error playing audio', e);
    }
  };

  const handleDrop = async () => {
    if (!coords) {
      Alert.alert('Chưa có vị trí', 'Đang chờ lấy vị trí GPS của bạn...');
      return;
    }
    
    if (!selectedTrack) {
      Alert.alert('Thiếu thông tin', 'Vui lòng tìm và chọn một bài hát!');
      return;
    }

    if (sound) {
      await sound.unloadAsync();
      setSound(null);
      setIsPlaying(false);
    }

    let expireAt = null;
    if (expireOption === '1h') {
      expireAt = new Date(Date.now() + 60 * 60 * 1000);
    } else if (expireOption === '24h') {
      expireAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    } else if (expireOption === 'custom' && customHours.trim() !== '') {
      const hours = parseFloat(customHours);
      if (isNaN(hours) || hours <= 0) {
        Alert.alert('Lỗi', 'Vui lòng nhập số giờ hợp lệ');
        return;
      }
      expireAt = new Date(Date.now() + hours * 60 * 60 * 1000);
    }

    await dropMusic({ 
      userId: user.uid, 
      userEmail: user.email,
      trackName: selectedTrack.trackName,
      artistName: selectedTrack.artistName,
      artworkUrl: selectedTrack.artworkUrl100,
      previewUrl: selectedTrack.previewUrl,
      message: message.trim(), // Send the capsule message
      genre: selectedTrack.primaryGenreName,
      expireAt,
      coords 
    });
    
    // Update quest progress
    await updateQuestProgress(user.uid, 'drop');
    
    setSelectedTrack(null);
    setMessage('');
    setExpireOption('never');
    setCustomHours('');
    Alert.alert('🎵 Thành công!', 'Bạn đã drop nhạc tại vị trí hiện tại!');
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1 }}
    >
      <ScrollView contentContainerStyle={[styles.container, { backgroundColor: colors.background }]} keyboardShouldPersistTaps="handled">
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.topSection}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>🎵 Drop Nhạc Tại Đây</Text>
            <Text style={styles.subtitle}>Chia sẻ bài hát/playlist tại vị trí của bạn</Text>

            {/* GPS Status */}
            <View style={[styles.gpsStatus, coords ? styles.gpsOk : styles.gpsPending]}>
              <Text style={styles.gpsText}>
                {gpsLoading
                  ? '📡 Đang lấy vị trí GPS...'
                  : gpsError
                  ? `❌ ${gpsError}`
                  : `✅ Vị trí: ${coords!.lat.toFixed(4)}, ${coords!.lng.toFixed(4)}`}
              </Text>
            </View>
          </View>

          <View style={styles.middleSection}>
            {/* Search Input or Selected Track */}
            {selectedTrack ? (
              <View style={styles.selectedTrackContainer}>
                <Image 
                  source={{ uri: selectedTrack.artworkUrl100.replace('100x100bb', '600x600bb') }} 
                  style={styles.hugeArtwork} 
                />
                
                <View style={styles.hugeTrackInfo}>
                  <Text style={[styles.hugeTrackName, { color: colors.text }]} numberOfLines={2}>{selectedTrack.trackName}</Text>
                  <Text style={[styles.hugeArtistName, { color: colors.subText }]} numberOfLines={1}>{selectedTrack.artistName}</Text>
                  
                  {!!selectedTrack.previewUrl && (
                     <TouchableOpacity style={styles.hugePlayBtn} onPress={togglePlay}>
                       {isBuffering ? (
                          <ActivityIndicator size="small" color="#fff" />
                       ) : (
                          <Text style={styles.hugePlayBtnText}>
                            {isPlaying ? '⏸️ Dừng phát' : '▶️ Nghe thử 30s'}
                          </Text>
                       )}
                     </TouchableOpacity>
                  )}
                </View>

                <TouchableOpacity style={styles.closeHugeBtn} onPress={clearSelection}>
                  <Text style={styles.closeHugeBtnText}>✕ Hủy</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View>
                <View style={[styles.searchContainer, { backgroundColor: colors.card, borderColor: colors.primary }]}>
                  <Text style={styles.searchIcon}>🔍</Text>
                  <TextInput
                    style={[styles.searchInput, { color: colors.text }]}
                    placeholder="Tìm bài hát..."
                    placeholderTextColor={colors.subText}
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                  />
                  {searchLoading && <ActivityIndicator size="small" color="#D900FF" style={styles.searchLoader} />}
                </View>

                {/* Search Results */}
                {searchError ? (
                   <Text style={styles.errorTextSmall}>{searchError}</Text>
                ) : results.length > 0 ? (
                  <View style={[styles.resultsContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    {results.slice(0, 5).map((track) => (
                      <TouchableOpacity 
                        key={track.trackId} 
                        style={[styles.resultItem, { borderBottomColor: colors.border }]}
                        onPress={() => handleSelectTrack(track)}
                      >
                         <Image source={{ uri: track.artworkUrl100 }} style={styles.resultArtwork} />
                         <View style={styles.resultInfo}>
                           <Text style={[styles.resultTrackName, { color: colors.text }]} numberOfLines={1}>{track.trackName}</Text>
                           <Text style={[styles.resultArtistName, { color: colors.subText }]} numberOfLines={1}>{track.artistName}</Text>
                         </View>
                      </TouchableOpacity>
                    ))}
                  </View>
                ) : null}
              </View>
            )}
          </View>

          <View style={styles.bottomSection}>
            {selectedTrack && (
              <View>
                <TextInput
                  style={[styles.messageInput, { backgroundColor: colors.card, color: colors.text, borderColor: colors.border }]}
                  placeholder="✍️ Gửi gắm một lời nhắn... (Tùy chọn)"
                  placeholderTextColor={colors.subText}
                  multiline
                  numberOfLines={3}
                  value={message}
                  onChangeText={setMessage}
                />

                <View style={styles.expireRow}>
                  <Text style={styles.expireLabel}>⏳ Tồn tại trong:</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <TouchableOpacity 
                      style={[styles.expireBtn, expireOption === 'never' && styles.expireBtnActive]}
                      onPress={() => setExpireOption('never')}
                    >
                      <Text style={[styles.expireBtnText, expireOption === 'never' && styles.expireTextActive]}>Vĩnh viễn</Text>
                    </TouchableOpacity>
                    <TouchableOpacity 
                      style={[styles.expireBtn, expireOption === '1h' && styles.expireBtnActive]}
                      onPress={() => setExpireOption('1h')}
                    >
                      <Text style={[styles.expireBtnText, expireOption === '1h' && styles.expireTextActive]}>1 Giờ</Text>
                    </TouchableOpacity>
                    <TouchableOpacity 
                      style={[styles.expireBtn, expireOption === '24h' && styles.expireBtnActive]}
                      onPress={() => setExpireOption('24h')}
                    >
                      <Text style={[styles.expireBtnText, expireOption === '24h' && styles.expireTextActive]}>24 Giờ</Text>
                    </TouchableOpacity>
                    <TouchableOpacity 
                      style={[styles.expireBtn, expireOption === 'custom' && styles.expireBtnActive]}
                      onPress={() => setExpireOption('custom')}
                    >
                      <Text style={[styles.expireBtnText, expireOption === 'custom' && styles.expireTextActive]}>Tùy chỉnh</Text>
                    </TouchableOpacity>
                  </ScrollView>
                </View>

                {expireOption === 'custom' && (
                  <View style={styles.customHoursRow}>
                    <TextInput
                      style={styles.customHoursInput}
                      placeholder="Nhập số giờ (VD: 3)"
                      placeholderTextColor="#888"
                      keyboardType="numeric"
                      value={customHours}
                      onChangeText={setCustomHours}
                    />
                    <Text style={styles.customHoursLabel}>Giờ</Text>
                  </View>
                )}
              </View>
            )}

            {/* Error */}
            {!!error && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>⚠️ {error}</Text>
              </View>
            )}

            {/* Button */}
            {loading ? (
              <ActivityIndicator size="large" color="#D900FF" style={{ marginTop: 16 }} />
            ) : (
              <TouchableOpacity
                style={[styles.dropBtn, (!coords || !selectedTrack) && styles.dropBtnDisabled]}
                onPress={handleDrop}
                disabled={!coords || !selectedTrack}
                activeOpacity={0.8}
              >
                <Text style={styles.dropBtnText}>📍 Drop Ngay!</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    flexGrow: 1,
  },
  card: {
    backgroundColor: '#1E1E2E',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 13,
    color: '#A0A0B0',
    marginBottom: 16,
  },
  topSection: {
    alignItems: 'center',
    marginBottom: 10,
  },
  middleSection: {
    justifyContent: 'center',
    marginVertical: 10,
  },
  bottomSection: {
    justifyContent: 'flex-end',
    marginTop: 10,
  },
  gpsStatus: {
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
    width: '100%',
    alignItems: 'center',
  },
  gpsOk: {
    backgroundColor: '#1A3A2A',
  },
  gpsPending: {
    backgroundColor: '#2A2A1A',
  },
  gpsText: {
    color: '#CCCCCC',
    fontSize: 12,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2A2A3E',
    borderRadius: 20,
    paddingHorizontal: 16,
    marginBottom: 12,
    borderWidth: 1.5,
    borderColor: '#D900FF',
    shadowColor: '#D900FF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 4,
  },
  searchIcon: {
    fontSize: 22,
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 16,
    paddingVertical: 16,
  },
  searchLoader: {
    marginLeft: 8,
  },
  resultsContainer: {
    backgroundColor: '#2A2A3E',
    borderRadius: 12,
    marginBottom: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#3A3A5E',
  },
  resultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#3A3A5E',
  },
  resultArtwork: {
    width: 40,
    height: 40,
    borderRadius: 6,
    marginRight: 12,
    backgroundColor: '#1E1E2E',
  },
  resultInfo: {
    flex: 1,
  },
  resultTrackName: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 2,
  },
  resultArtistName: {
    color: '#888',
    fontSize: 12,
  },
  selectedTrackContainer: {
    alignItems: 'center',
    marginBottom: 10,
  },
  hugeArtwork: {
    width: 180,
    height: 180,
    borderRadius: 20,
    marginBottom: 16,
    shadowColor: '#D900FF',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.6,
    shadowRadius: 20,
    elevation: 10,
    borderWidth: 2,
    borderColor: '#D900FF',
  },
  hugeTrackInfo: {
    alignItems: 'center',
    width: '100%',
  },
  hugeTrackName: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 6,
  },
  hugeArtistName: {
    color: '#D900FF',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 16,
  },
  hugePlayBtn: {
    backgroundColor: '#D900FF',
    paddingVertical: 12,
    paddingHorizontal: 30,
    borderRadius: 25,
    shadowColor: '#D900FF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 6,
  },
  hugePlayBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  closeHugeBtn: {
    position: 'absolute',
    top: -10,
    right: 10,
    backgroundColor: '#2A2A3E',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#3A3A5E',
  },
  closeHugeBtnText: {
    color: '#888',
    fontSize: 12,
    fontWeight: '700',
  },
  errorBox: {
    backgroundColor: '#3A1A1A',
    borderRadius: 8,
    padding: 10,
    marginBottom: 10,
  },
  errorText: {
    color: '#FF6B6B',
    fontSize: 13,
  },
  errorTextSmall: {
    color: '#FF6B6B',
    fontSize: 12,
    marginBottom: 8,
    textAlign: 'center',
  },
  dropBtn: {
    backgroundColor: '#D900FF',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  dropBtnDisabled: {
    backgroundColor: '#2A4A35',
    opacity: 0.6,
  },
  dropBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 16,
  },
  messageInput: {
    backgroundColor: '#2A2A3E',
    borderRadius: 12,
    padding: 12,
    color: '#FFFFFF',
    fontSize: 14,
    minHeight: 80,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: '#3A3A5E',
    marginBottom: 16,
  },
  expireRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  expireLabel: {
    color: '#888',
    fontSize: 13,
    marginRight: 10,
    fontWeight: '600',
  },
  expireBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#2A2A3E',
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#3A3A5E',
  },
  expireBtnActive: {
    backgroundColor: '#D900FF22',
    borderColor: '#D900FF',
  },
  expireBtnText: {
    color: '#888',
    fontSize: 12,
  },
  expireTextActive: {
    color: '#D900FF',
    fontWeight: '700',
  },
  customHoursRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  customHoursInput: {
    flex: 1,
    backgroundColor: '#1E1E2E',
    color: '#fff',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#3A3A5E',
  },
  customHoursLabel: {
    color: '#888',
    fontSize: 13,
    marginLeft: 10,
    fontWeight: '600',
  },
});
