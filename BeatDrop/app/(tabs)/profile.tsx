import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  SafeAreaView,
  FlatList,
  ActivityIndicator,
  Image,
  ScrollView,
  TextInput,
} from 'react-native';
import { useAuth, UserProfile } from '../../hooks/useAuth';
import { useDropMusic } from '../../hooks/useDropMusic';
import { useFriends } from '../../hooks/useFriends';
import { useQuests, Quest } from '../../hooks/useQuests';
import AuthScreen from '../../components/AuthScreen';
import * as ImagePicker from 'expo-image-picker';

import { Audio } from 'expo-av';
import { useRouter } from 'expo-router';
import { useToast } from '../../contexts/ToastContext';
import { useTheme } from '../../contexts/ThemeContext';

export default function ProfileScreen() {
  const router = useRouter();
  const themeData = useTheme();
  const { theme, toggleTheme, colors } = themeData;
  const { user, userProfile, logout, updateAvatar, initializing } = useAuth();
  const { getMyDrops, getCollectedDrops, loading: dropLoading } = useDropMusic();
  const { getFriendsList, removeFriend, searchUserByEmail, sendFriendRequest, acceptFriendRequest, rejectFriendRequest, loading: friendLoading } = useFriends();
  // Pass userId to useQuests to enable onSnapshot listener
  const { quests: questsList, claimReward, loading: questLoading } = useQuests(user?.uid);
  const { showToast } = useToast();

  const [myDrops, setMyDrops] = useState<any[]>([]);
  const [collectedDrops, setCollectedDrops] = useState<any[]>([]);
  const [friendsList, setFriendsList] = useState<UserProfile[]>([]);
  const [requestsList, setRequestsList] = useState<UserProfile[]>([]);
  
  const [activeTab, setActiveTab] = useState<'myDrops' | 'collected' | 'friends' | 'quests'>('myDrops');

  // Search Friend State
  const [searchFriendEmail, setSearchFriendEmail] = useState('');
  const [searchFriendResult, setSearchFriendResult] = useState<UserProfile | null>(null);
  const [searchFriendLoading, setSearchFriendLoading] = useState(false);

  const handleSearchFriend = async () => {
    if (!searchFriendEmail.trim()) return;
    setSearchFriendLoading(true);
    const result = await searchUserByEmail(searchFriendEmail);
    setSearchFriendResult(result);
    setSearchFriendLoading(false);
  };

  const handleAddSearchedFriend = async () => {
    if (!user || !searchFriendResult) return;
    await sendFriendRequest(user.uid, searchFriendResult.uid);
    showToast({ message: 'Đã gửi lời mời kết bạn!', type: 'success' });
    setSearchFriendResult(null);
    setSearchFriendEmail('');
  };

  const handleAcceptRequest = async (targetId: string) => {
    if (!user) return;
    await acceptFriendRequest(user.uid, targetId);
    showToast({ message: 'Đã chấp nhận kết bạn!', type: 'success' });
  };

  const handleRejectRequest = async (targetId: string) => {
    if (!user) return;
    await rejectFriendRequest(user.uid, targetId);
  };

  // Audio state
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);
  const [isBuffering, setIsBuffering] = useState(false);

  const fetchData = useCallback(async () => {
    if (!user || !userProfile) return;
    
    // Fetch Drops
    const [mine, collected] = await Promise.all([
      getMyDrops(user.uid),
      getCollectedDrops(user.uid)
    ]);
    setMyDrops(mine);
    setCollectedDrops(collected);

    // Fetch Friends & Requests
    if (userProfile.friends && userProfile.friends.length > 0) {
      const friendsData = await getFriendsList(userProfile.friends);
      setFriendsList(friendsData);
    } else {
      setFriendsList([]);
    }

    if (userProfile.friendRequests && userProfile.friendRequests.length > 0) {
      const requestsData = await getFriendsList(userProfile.friendRequests);
      setRequestsList(requestsData);
    } else {
      setRequestsList([]);
    }
  }, [user, userProfile]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Clean up audio
  useEffect(() => {
    return sound ? () => { sound.unloadAsync(); } : undefined;
  }, [sound]);

  const togglePlay = async (trackId: string, previewUrl: string) => {
    if (!previewUrl) return;
    try {
      if (sound) {
        if (playingTrackId === trackId) {
          // Pause current
          await sound.pauseAsync();
          setPlayingTrackId(null);
          return;
        } else {
          // Unload previous and play new
          await sound.unloadAsync();
          setSound(null);
        }
      }
      
      setIsBuffering(true);
      setPlayingTrackId(trackId);
      await Audio.setAudioModeAsync({ playsInSilentModeIOS: true });
      const { sound: newSound } = await Audio.Sound.createAsync(
        { uri: previewUrl },
        { shouldPlay: true },
        (status) => {
          if (status.isLoaded) {
            setIsBuffering(status.isBuffering);
            if (status.didJustFinish) {
              setPlayingTrackId(null);
              newSound.setPositionAsync(0);
            }
          }
        }
      );
      setSound(newSound);
    } catch (e) {
      console.log('Error playing audio', e);
      setPlayingTrackId(null);
    }
  };

  const handleLogout = () => {
    Alert.alert('Đăng xuất', 'Bạn có chắc muốn đăng xuất?', [
      { text: 'Hủy', style: 'cancel' },
      { 
        text: 'Đăng xuất', 
        style: 'destructive', 
        onPress: async () => {
          await logout();
          router.replace('/');
        } 
      },
    ]);
  };

  const handlePickAvatar = async () => {
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    
    if (permissionResult.granted === false) {
      showToast({ message: 'Cần cấp quyền truy cập ảnh để đổi Avatar!', type: 'error' });
      return;
    }

    const pickerResult = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
      base64: true,
    });

    if (!pickerResult.canceled && pickerResult.assets && pickerResult.assets.length > 0) {
      const base64Image = `data:image/jpeg;base64,${pickerResult.assets[0].base64}`;
      await updateAvatar(base64Image);
      showToast({ message: 'Đã cập nhật Avatar!', type: 'success' });
    }
  };

  const handleClaim = async (questId: string) => {
    if (!user) return;
    const exp = await claimReward(user.uid, questId);
    if (exp > 0) {
      Alert.alert('Thành công', `Bạn nhận được +${exp} EXP!`);
    }
  };

  const handleRemoveFriend = async (friendId: string) => {
    if (!user) return;
    Alert.alert('Hủy kết bạn', 'Bạn có chắc chắn?', [
      { text: 'Không' },
      { text: 'Có', onPress: async () => {
        await removeFriend(user.uid, friendId);
      }}
    ]);
  };

  if (initializing) {
    return <View style={styles.center}><ActivityIndicator size="large" color="#D900FF" /></View>;
  }

  if (!user) {
    return <AuthScreen />;
  }

  const renderDrop = ({ item }: { item: any }) => {
    const isCollected = activeTab === 'collected';
    const title = item.trackName || item.playlist;
    const isPlaying = playingTrackId === item.id;
    
    return (
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        {item.artworkUrl ? (
          <Image source={{ uri: item.artworkUrl }} style={styles.artwork} />
        ) : (
          <View style={styles.artworkPlaceholder}><Text>🎵</Text></View>
        )}
        <View style={styles.info}>
          <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>{title}</Text>
          {!!item.artistName && <Text style={[styles.subtitle, { color: colors.subText }]} numberOfLines={1}>{item.artistName}</Text>}
          {!!item.genre && <Text style={styles.genreText}>{item.genre}</Text>}
          
          {isCollected ? (
            <Text style={[styles.meta, { color: colors.primary }]} numberOfLines={1}>📍 Nhặt từ: {item.dropperEmail || item.userEmail || 'Ẩn danh'}</Text>
          ) : (
            <Text style={[styles.meta, { color: colors.primary }]} numberOfLines={1}>
              📍 Tọa độ: {item.coords?.lat?.toFixed(4)}, {item.coords?.lng?.toFixed(4)}
            </Text>
          )}
          {!!item.message && <Text style={styles.messageText} numberOfLines={1}>"{item.message}"</Text>}
        </View>

        {!!item.previewUrl && (
          <TouchableOpacity 
            style={styles.profilePlayBtn}
            onPress={() => togglePlay(item.id, item.previewUrl)}
          >
            {isBuffering && isPlaying ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={styles.profilePlayText}>{isPlaying ? '⏸' : '▶️'}</Text>
            )}
          </TouchableOpacity>
        )}
      </View>
    );
  };

  const renderFriend = ({ item }: { item: UserProfile }) => (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.avatarCircleSmall}>
        <Text style={styles.avatarTextSmall}>{item.email ? item.email[0].toUpperCase() : '?'}</Text>
      </View>
      <View style={styles.info}>
        <Text style={[styles.title, { color: colors.text }]}>{item.email || 'Ẩn danh'}</Text>
        <Text style={[styles.subtitle, { color: colors.subText }]}>Lv.{item.level} • {item.exp} EXP</Text>
      </View>
      <TouchableOpacity style={styles.dangerBtn} onPress={() => handleRemoveFriend(item.uid)}>
        <Text style={styles.dangerBtnText}>Xóa</Text>
      </TouchableOpacity>
    </View>
  );

  const renderFriendRequest = (item: UserProfile) => (
    <View key={item.uid} style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={[styles.avatarCircleSmall, { backgroundColor: '#3498DB' }]}>
        <Text style={styles.avatarTextSmall}>{item.email ? item.email[0].toUpperCase() : '?'}</Text>
      </View>
      <View style={styles.info}>
        <Text style={[styles.title, { color: colors.text }]}>{item.email}</Text>
        <Text style={[styles.subtitle, { color: colors.subText }]}>Lv.{item.level} • Muốn kết bạn</Text>
      </View>
      <View style={{ flexDirection: 'row' }}>
        <TouchableOpacity style={[styles.claimBtn, { backgroundColor: '#D900FF', marginRight: 8, paddingHorizontal: 12 }]} onPress={() => handleAcceptRequest(item.uid)}>
          <Text style={[styles.claimBtnText, { color: '#fff' }]}>V</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.dangerBtn, { paddingHorizontal: 12 }]} onPress={() => handleRejectRequest(item.uid)}>
          <Text style={styles.dangerBtnText}>X</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderQuest = ({ item }: { item: Quest }) => {
    const progressPercent = Math.min((item.progress / item.target) * 100, 100);
    const isDone = item.progress >= item.target;
    
    return (
      <View style={[styles.questCard, { backgroundColor: colors.card }, item.claimed && styles.questClaimed]}>
        <View style={styles.questInfo}>
          <Text style={[styles.questTitle, { color: colors.text }]}>{item.title}</Text>
          <Text style={styles.questReward}>🎁 +{item.rewardExp} EXP</Text>
          <View style={[styles.questProgressBg, { backgroundColor: colors.border }]}>
            <View style={[styles.questProgressFill, { width: `${progressPercent}%` }]} />
          </View>
          <Text style={[styles.questProgressText, { color: colors.subText }]}>{item.progress}/{item.target}</Text>
        </View>
        
        {isDone && !item.claimed && (
          <TouchableOpacity style={styles.claimBtn} onPress={() => handleClaim(item.id)}>
            <Text style={styles.claimBtnText}>Nhận thưởng</Text>
          </TouchableOpacity>
        )}
        {item.claimed && (
          <Text style={styles.claimedText}>✅ Đã nhận</Text>
        )}
      </View>
    );
  };

  const loadingData = dropLoading || friendLoading || questLoading;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={styles.profileHeader}>
        <View style={styles.avatarRow}>
          <TouchableOpacity onPress={handlePickAvatar}>
            {userProfile?.avatarUrl ? (
              <Image source={{ uri: userProfile.avatarUrl }} style={styles.avatarCircle} />
            ) : (
              <View style={styles.avatarCircle}>
                <Text style={styles.avatarText}>{user.email ? user.email[0].toUpperCase() : '?'}</Text>
              </View>
            )}
            <View style={styles.editAvatarBadge}>
              <Text style={{ fontSize: 10 }}>📷</Text>
            </View>
          </TouchableOpacity>
          <View style={styles.userInfo}>
            <Text style={[styles.emailText, { color: colors.text }]} numberOfLines={1}>{user.email}</Text>
            
            {userProfile && (
                <View style={styles.levelContainer}>
                  <View style={[styles.levelBadge, { backgroundColor: colors.border }]}>
                    <Text style={styles.levelText}>Lv.{userProfile.level}</Text>
                    <Text style={styles.expText}>{userProfile.exp} EXP</Text>
                  </View>
                  <View style={styles.progressBarBg}>
                    <View style={[styles.progressBarFill, { width: `${userProfile.exp % 100}%` }]} />
                  </View>
                  <Text style={[styles.progressText, { color: colors.subText }]}>{userProfile.exp % 100}/100 tới cấp tiếp theo</Text>
                </View>
            )}
            <Text style={[styles.uidText, { color: colors.subText }]}>UID: {user.uid.slice(0, 10)}...</Text>
          </View>
        </View>

        {userProfile && (
          <View style={[styles.statsRow, { backgroundColor: colors.card }]}>
            <View style={styles.statBox}>
              <Text style={styles.statNum}>{userProfile.droppedCount}</Text>
              <Text style={[styles.statLabel, { color: colors.subText }]}>Đã Drop</Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
            <View style={styles.statBox}>
              <Text style={styles.statNum}>{userProfile.collectedCount}</Text>
              <Text style={[styles.statLabel, { color: colors.subText }]}>Đã Nhặt</Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
            <View style={styles.statBox}>
              <Text style={styles.statNum}>{userProfile.friends?.length || 0}</Text>
              <Text style={[styles.statLabel, { color: colors.subText }]}>Bạn bè</Text>
            </View>
          </View>
        )}

        <View style={styles.actionButtonsRow}>
          <TouchableOpacity style={[styles.themeBtn, { backgroundColor: colors.card, borderColor: colors.primary }]} onPress={toggleTheme}>
            <Text style={styles.themeBtnText}>{theme === 'dark' ? '☀️ Sáng' : '🌙 Tối'}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
            <Text style={styles.logoutText}>🚪 Đăng xuất</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabScroll}>
          <TouchableOpacity style={[styles.tabBtn, { backgroundColor: colors.card }, activeTab === 'myDrops' && styles.tabActive]} onPress={() => setActiveTab('myDrops')}>
            <Text style={[styles.tabText, { color: colors.subText }, activeTab === 'myDrops' && styles.tabTextActive]}>Của tôi</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.tabBtn, { backgroundColor: colors.card }, activeTab === 'collected' && styles.tabActive]} onPress={() => setActiveTab('collected')}>
            <Text style={[styles.tabText, { color: colors.subText }, activeTab === 'collected' && styles.tabTextActive]}>Sưu tập</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.tabBtn, { backgroundColor: colors.card }, activeTab === 'quests' && styles.tabActive]} onPress={() => setActiveTab('quests')}>
            <Text style={[styles.tabText, { color: colors.subText }, activeTab === 'quests' && styles.tabTextActive]}>Nhiệm vụ</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.tabBtn, { backgroundColor: colors.card }, activeTab === 'friends' && styles.tabActive]} onPress={() => setActiveTab('friends')}>
            <Text style={[styles.tabText, { color: colors.subText }, activeTab === 'friends' && styles.tabTextActive]}>Bạn bè</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {activeTab === 'quests' ? (
        <FlatList
          data={questsList}
          keyExtractor={(item) => item.id}
          renderItem={renderQuest}
          contentContainerStyle={styles.listPadding}
          onRefresh={fetchData}
          refreshing={loadingData}
        />
      ) : activeTab === 'friends' ? (
        <FlatList
          data={friendsList}
          keyExtractor={(item) => item.uid}
          renderItem={renderFriend}
          contentContainerStyle={styles.listPadding}
          onRefresh={fetchData}
          refreshing={loadingData}
          ListHeaderComponent={
            <View style={styles.searchFriendContainer}>
              <View style={styles.searchRow}>
                <TextInput
                  style={[styles.searchFriendInput, { backgroundColor: colors.card, borderColor: colors.border, color: colors.text }]}
                  placeholder="Tìm bạn bè qua email..."
                  placeholderTextColor={colors.subText}
                  value={searchFriendEmail}
                  onChangeText={setSearchFriendEmail}
                  autoCapitalize="none"
                />
                <TouchableOpacity style={styles.searchFriendBtn} onPress={handleSearchFriend} disabled={searchFriendLoading}>
                  {searchFriendLoading ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.searchFriendBtnText}>🔍</Text>}
                </TouchableOpacity>
              </View>

              {searchFriendResult && (
                <View style={[styles.card, { marginTop: 12, borderColor: '#D900FF' }]}>
                  <View style={styles.avatarCircleSmall}>
                    <Text style={styles.avatarTextSmall}>{searchFriendResult.email ? searchFriendResult.email[0].toUpperCase() : '?'}</Text>
                  </View>
                  <View style={styles.info}>
                    <Text style={styles.title}>{searchFriendResult.email}</Text>
                    <Text style={styles.subtitle}>Lv.{searchFriendResult.level} • {searchFriendResult.exp} EXP</Text>
                  </View>
                  <TouchableOpacity style={styles.claimBtn} onPress={handleAddSearchedFriend}>
                    <Text style={styles.claimBtnText}>Gửi lời mời</Text>
                  </TouchableOpacity>
                </View>
              )}

              {requestsList.length > 0 && (
                <View style={{ marginTop: 24, marginBottom: 12 }}>
                  <Text style={{ color: '#888', fontWeight: 'bold', marginBottom: 8, textTransform: 'uppercase', fontSize: 12 }}>Lời mời kết bạn ({requestsList.length})</Text>
                  {requestsList.map(renderFriendRequest)}
                </View>
              )}
              
              <Text style={{ color: '#888', fontWeight: 'bold', marginTop: 16, marginBottom: 8, textTransform: 'uppercase', fontSize: 12 }}>Danh sách bạn bè</Text>
            </View>
          }
          ListEmptyComponent={<Text style={styles.emptyText}>Chưa có bạn bè nào.</Text>}
        />
      ) : (
        <FlatList
          data={activeTab === 'myDrops' ? myDrops : collectedDrops}
          keyExtractor={(item) => item.id}
          renderItem={renderDrop}
          contentContainerStyle={styles.listPadding}
          onRefresh={fetchData}
          refreshing={loadingData}
          ListEmptyComponent={<Text style={styles.emptyText}>Chưa có dữ liệu.</Text>}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0F0F1A' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0F0F1A' },
  profileHeader: {
    backgroundColor: '#1E1E2E', paddingTop: 28, paddingBottom: 20, paddingHorizontal: 24,
    borderBottomLeftRadius: 24, borderBottomRightRadius: 24, marginBottom: 8,
    elevation: 6, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8,
  },
  avatarRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  avatarCircle: {
    width: 64, height: 64, borderRadius: 32, backgroundColor: '#D900FF',
    justifyContent: 'center', alignItems: 'center', marginRight: 16,
  },
  avatarText: { fontSize: 28, fontWeight: '800', color: '#FFFFFF' },
  userInfo: { flex: 1 },
  emailText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600', marginBottom: 6 },
  levelContainer: { marginBottom: 6 },
  levelBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#2A2A3E', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, alignSelf: 'flex-start', marginBottom: 6 },
  levelText: { color: '#FFD700', fontWeight: '800', fontSize: 12, marginRight: 6 },
  expText: { color: '#888', fontSize: 10, fontWeight: '600' },
  progressBarBg: { height: 6, backgroundColor: '#2A2A3E', borderRadius: 3, width: '100%', overflow: 'hidden', marginBottom: 4 },
  progressBarFill: { height: '100%', backgroundColor: '#D900FF', borderRadius: 3 },
  progressText: { color: '#888', fontSize: 10, fontStyle: 'italic' },
  uidText: { color: '#555', fontSize: 11 },
  statsRow: { flexDirection: 'row', backgroundColor: '#2A2A3E', borderRadius: 12, paddingVertical: 12, marginBottom: 16 },
  statBox: { flex: 1, alignItems: 'center' },
  statDivider: { width: 1, backgroundColor: '#3A3A5E' },
  statNum: { color: '#D900FF', fontSize: 18, fontWeight: '800', marginBottom: 2 },
  statLabel: { color: '#aaa', fontSize: 11 },
  actionButtonsRow: { flexDirection: 'row', marginTop: 16 },
  themeBtn: { flex: 1, backgroundColor: '#2A2A3E', borderRadius: 12, paddingVertical: 8, alignItems: 'center', borderWidth: 1, borderColor: '#D900FF', marginRight: 8 },
  themeBtnText: { color: '#D900FF', fontWeight: '700', fontSize: 13 },
  logoutBtn: { flex: 1, backgroundColor: '#3A1A1A', borderRadius: 12, paddingVertical: 8, alignItems: 'center', borderWidth: 1, borderColor: '#FF4444' },
  logoutText: { color: '#FF6B6B', fontWeight: '700', fontSize: 13 },
  tabScroll: { paddingHorizontal: 16, paddingBottom: 12 },
  tabBtn: { paddingVertical: 8, paddingHorizontal: 16, marginRight: 8, borderRadius: 20, backgroundColor: '#1E1E2E' },
  tabActive: { backgroundColor: '#D900FF' },
  tabText: { color: '#888', fontWeight: '600', fontSize: 13 },
  tabTextActive: { color: '#FFFFFF' },
  listPadding: { paddingHorizontal: 16, paddingBottom: 32 },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1E1E2E', borderRadius: 14, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: '#2A2A3E' },
  artwork: { width: 50, height: 50, borderRadius: 8, marginRight: 12 },
  artworkPlaceholder: { width: 50, height: 50, borderRadius: 8, marginRight: 12, backgroundColor: '#2A2A3E', justifyContent: 'center', alignItems: 'center' },
  info: { flex: 1 },
  title: { color: '#FFFFFF', fontSize: 14, fontWeight: '700', marginBottom: 2 },
  subtitle: { color: '#888', fontSize: 12, marginBottom: 4 },
  genreText: { color: '#FFD700', fontSize: 10, marginBottom: 4, fontWeight: '600' },
  meta: { color: '#D900FF', fontSize: 11 },
  messageText: { color: '#3498DB', fontSize: 12, fontStyle: 'italic', marginTop: 4 },
  profilePlayBtn: { padding: 10, marginLeft: 8, backgroundColor: '#2A2A3E', borderRadius: 20 },
  profilePlayText: { fontSize: 16 },
  avatarCircleSmall: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#D900FF', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  avatarTextSmall: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  dangerBtn: { backgroundColor: '#FF444422', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: '#FF4444' },
  dangerBtnText: { color: '#FF4444', fontSize: 12, fontWeight: '700' },
  questCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1E1E2E', borderRadius: 14, padding: 16, marginBottom: 10, borderLeftWidth: 4, borderLeftColor: '#FFD700' },
  questClaimed: { borderLeftColor: '#D900FF', opacity: 0.7 },
  questInfo: { flex: 1, marginRight: 12 },
  questTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: '700', marginBottom: 4 },
  questReward: { color: '#FFD700', fontSize: 12, fontWeight: '700', marginBottom: 8 },
  questProgressBg: { height: 8, backgroundColor: '#2A2A3E', borderRadius: 4, overflow: 'hidden', marginBottom: 4 },
  questProgressFill: { height: '100%', backgroundColor: '#FFD700', borderRadius: 4 },
  questProgressText: { color: '#888', fontSize: 11, textAlign: 'right' },
  claimBtn: { backgroundColor: '#FFD700', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10 },
  claimBtnText: { color: '#000', fontWeight: '800', fontSize: 13 },
  claimedText: { color: '#D900FF', fontWeight: '700', fontSize: 13 },
  emptyText: { color: '#888', fontSize: 14, textAlign: 'center', marginTop: 40 },
  searchFriendContainer: { marginBottom: 20 },
  searchRow: { flexDirection: 'row', alignItems: 'center' },
  searchFriendInput: { flex: 1, backgroundColor: '#1E1E2E', color: '#fff', padding: 12, borderRadius: 12, borderWidth: 1, borderColor: '#2A2A3E' },
  searchFriendBtn: { backgroundColor: '#D900FF', padding: 14, borderRadius: 12, marginLeft: 8, alignItems: 'center', justifyContent: 'center' },
  searchFriendBtnText: { color: '#fff', fontSize: 16 },
  editAvatarBadge: {
    position: 'absolute',
    bottom: 0,
    right: -4,
    backgroundColor: '#3498DB',
    borderRadius: 12,
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#0F0F1A',
  },
});
