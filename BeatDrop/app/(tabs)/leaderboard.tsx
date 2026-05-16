import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  FlatList,
  ActivityIndicator,
  TouchableOpacity,
  Image,
  ScrollView,
} from 'react-native';
import { collection, query, orderBy, limit, getDocs } from 'firebase/firestore';
import { db } from '../../constants/firebaseConfig';
import { UserProfile, useAuth } from '../../hooks/useAuth';
import { useFriends } from '../../hooks/useFriends';
import { useToast } from '../../contexts/ToastContext';
import { useTheme } from '../../contexts/ThemeContext';

import { Drop } from '../../hooks/useDropMusic';

export default function LeaderboardScreen() {
  const { userProfile } = useAuth();
  const { sendFriendRequest, loading: friendLoading } = useFriends();
  const { showToast } = useToast();
  const { colors, isDark } = useTheme();

  const [activeTab, setActiveTab] = useState<'hunters' | 'droppers' | 'hits'>('hunters');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [hits, setHits] = useState<Drop[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchLeaderboard = async () => {
    setLoading(true);
    try {
      if (activeTab === 'hits') {
        const dropsRef = collection(db, 'drops');
        const q = query(dropsRef, orderBy('reactionCount', 'desc'), limit(50));
        const snapshot = await getDocs(q);
        const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Drop));
        setHits(data);
      } else {
        const usersRef = collection(db, 'users');
        const sortField = activeTab === 'hunters' ? 'exp' : 'droppedCount';
        const q = query(usersRef, orderBy(sortField, 'desc'), limit(50));
        
        const snapshot = await getDocs(q);
        const data = snapshot.docs.map(doc => ({ ...doc.data() } as UserProfile));
        
        // Calculate level if missing
        data.forEach(u => {
          u.level = Math.floor((u.exp || 0) / 100) + 1;
        });

        setUsers(data);
      }
    } catch (err) {
      console.log('Error fetching leaderboard', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeaderboard();
  }, [activeTab]);

  const handleAddFriend = async (targetId: string) => {
    if (!userProfile) return;
    await sendFriendRequest(userProfile.uid, targetId);
    // Refresh to show "Đã gửi" state isn't strictly necessary if we don't track sent requests locally
    // but we can mock it by adding it to a local state if we want.
    showToast({ message: 'Đã gửi lời mời kết bạn!', type: 'success' });
  };

  const renderRankIcon = (index: number) => {
    if (index === 0) return <Text style={styles.rankIcon}>👑</Text>;
    if (index === 1) return <Text style={styles.rankIcon}>🥈</Text>;
    if (index === 2) return <Text style={styles.rankIcon}>🥉</Text>;
    return <Text style={styles.rankNum}>{index + 1}</Text>;
  };

  const renderHitItem = ({ item, index }: { item: Drop; index: number }) => {
    const isTop3 = index < 3;
    const title = item.trackName || item.playlist;

    return (
      <View style={[styles.userCard, { backgroundColor: colors.card, borderColor: isTop3 ? colors.primary : colors.border }]}>
        <View style={styles.rankCol}>
          <Text style={[styles.rankIcon, { color: isTop3 ? '#FFD700' : colors.text }]}>{renderRankIcon(index)}</Text>
        </View>
        
        {item.artworkUrl ? (
          <Image source={{ uri: item.artworkUrl }} style={styles.hitArtwork} />
        ) : (
          <View style={[styles.avatarCircle, { backgroundColor: colors.border }]}><Text>🎵</Text></View>
        )}

        <View style={styles.userInfo}>
          <Text style={[styles.emailText, { color: colors.text }]} numberOfLines={1}>{title}</Text>
          <Text style={[styles.hitSubtitle, { color: colors.subText }]} numberOfLines={1}>{item.artistName}</Text>
          <Text style={[styles.hitDropper, { color: colors.primary }]} numberOfLines={1}>📍 Người drop: {item.userEmail || 'Ẩn danh'}</Text>
        </View>

        <View style={styles.scoreCol}>
          <Text style={[styles.scoreText, { color: colors.primary }]}>🔥 {item.reactionCount || 0}</Text>
          <Text style={[styles.scoreLabel, { color: colors.subText }]}>Cảm xúc</Text>
        </View>
      </View>
    );
  };

  const renderUserItem = ({ item, index }: { item: UserProfile; index: number }) => {
    const isTop3 = index < 3;
    const score = activeTab === 'hunters' ? `${item.exp} EXP` : `${item.droppedCount} Bài`;
    const isMe = userProfile?.uid === item.uid;
    const isFriend = userProfile?.friends?.includes(item.uid);
    
    return (
      <View style={[styles.userCard, { backgroundColor: colors.card, borderColor: isMe ? colors.primary : isTop3 ? colors.primary : colors.border }]}>
        <View style={styles.rankCol}>
          <Text style={[styles.rankIcon, { color: isTop3 ? '#FFD700' : colors.text }]}>{renderRankIcon(index)}</Text>
        </View>
        
        <View style={[styles.avatarCircle, { backgroundColor: colors.primary }]}>
          <Text style={styles.avatarText}>
            {item.email ? item.email[0].toUpperCase() : '?'}
          </Text>
        </View>

        <View style={styles.userInfo}>
          <Text style={[styles.emailText, { color: colors.text }]} numberOfLines={1}>
            {item.email || 'Ẩn danh'} {isMe && '(Bạn)'}
          </Text>
          <View style={[styles.levelBadge, { backgroundColor: colors.primary + '22' }]}>
            <Text style={[styles.levelText, { color: colors.primary }]}>Lv.{item.level}</Text>
          </View>
          
          {!isMe && !isFriend && (
             <TouchableOpacity 
               style={[styles.addFriendBtn, { borderColor: colors.primary }]} 
               onPress={() => handleAddFriend(item.uid)}
               disabled={friendLoading}
             >
               <Text style={[styles.addFriendBtnText, { color: colors.primary }]}>Gửi kết bạn</Text>
             </TouchableOpacity>
          )}
          {!isMe && isFriend && (
             <Text style={[styles.friendBadge, { color: colors.primary }]}>🤝 Bạn bè</Text>
          )}
        </View>

        <View style={styles.scoreCol}>
          <Text style={[styles.scoreText, { color: colors.primary }]}>{score}</Text>
          <Text style={[styles.scoreLabel, { color: colors.subText }]}>{activeTab === 'hunters' ? 'Kinh nghiệm' : 'Đã Drop'}</Text>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { backgroundColor: colors.card }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>🏆 Bảng Vàng</Text>
        <Text style={[styles.headerSub, { color: colors.subText }]}>Vinh danh những người chơi xuất sắc nhất</Text>
      </View>

      <View style={[styles.tabContainer]}>
        <View style={[styles.tabRow, { backgroundColor: colors.card }]}>
          <TouchableOpacity 
            style={[styles.tabBtn, activeTab === 'hunters' && styles.tabActive]} 
            onPress={() => setActiveTab('hunters')}
          >
            <Text style={[styles.tabText, { color: activeTab === 'hunters' ? colors.primary : colors.subText }, activeTab === 'hunters' && { fontWeight: '700' }]}>
              🔥 Thợ Săn
            </Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[styles.tabBtn, activeTab === 'droppers' && styles.tabActive]} 
            onPress={() => setActiveTab('droppers')}
          >
            <Text style={[styles.tabText, { color: activeTab === 'droppers' ? colors.primary : colors.subText }, activeTab === 'droppers' && { fontWeight: '700' }]}>
              🌟 Người Tạo Trend
            </Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.tabBtn, activeTab === 'hits' && styles.tabActive]} 
            onPress={() => setActiveTab('hits')}
          >
            <Text style={[styles.tabText, { color: activeTab === 'hits' ? colors.primary : colors.subText }, activeTab === 'hits' && { fontWeight: '700' }]}>
              🎵 Bài Hát Đỉnh
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <FlatList
        data={activeTab === 'hits' ? hits : users}
        keyExtractor={(item) => activeTab === 'hits' ? (item as Drop).id : (item as UserProfile).uid}
        renderItem={activeTab === 'hits' ? renderHitItem as any : renderUserItem as any}
        contentContainerStyle={styles.listPadding}
        onRefresh={fetchLeaderboard}
        refreshing={loading}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            {loading ? (
              <ActivityIndicator size="large" color="#D900FF" />
            ) : (
              <Text style={styles.emptyText}>Chưa có dữ liệu xếp hạng.</Text>
            )}
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0F0F1A' },
  header: {
    paddingTop: 48, paddingBottom: 20, paddingHorizontal: 24,
    backgroundColor: '#1E1E2E',
    borderBottomLeftRadius: 24, borderBottomRightRadius: 24,
    elevation: 6, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8,
  },
  headerTitle: { color: '#FFD700', fontWeight: '800', fontSize: 24, textAlign: 'center', marginBottom: 4 },
  headerSub: { color: '#888', fontSize: 13, textAlign: 'center' },
  tabContainer: { paddingHorizontal: 20, marginTop: 16, marginBottom: 12 },
  tabRow: { flexDirection: 'row', borderRadius: 12, padding: 4 },
  tabBtn: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 10 },
  tabActive: { backgroundColor: '#1E1E2E', elevation: 2 },
  tabText: { color: '#888', fontWeight: '600', fontSize: 13 },
  tabTextActive: { color: '#D900FF', fontWeight: '700' },
  listPadding: { paddingHorizontal: 16, paddingBottom: 32 },
  userCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#1E1E2E',
    borderRadius: 16, padding: 12, marginBottom: 10,
    borderWidth: 1, borderColor: '#2A2A3E',
  },
  topUserCard: {
    borderColor: '#FFD700',
    backgroundColor: '#2A2510',
  },
  meCard: {
    borderColor: '#D900FF',
    borderWidth: 2,
  },
  rankCol: { width: 40, alignItems: 'center', justifyContent: 'center' },
  rankIcon: { fontSize: 24 },
  rankNum: { color: '#888', fontSize: 16, fontWeight: '700' },
  avatarCircle: {
    width: 46, height: 46, borderRadius: 23, backgroundColor: '#D900FF',
    justifyContent: 'center', alignItems: 'center', marginRight: 12,
  },
  avatarText: { fontSize: 20, fontWeight: '800', color: '#FFFFFF' },
  userInfo: { flex: 1 },
  emailText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600', marginBottom: 4 },
  levelBadge: { backgroundColor: '#D900FF22', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, alignSelf: 'flex-start', marginBottom: 4 },
  levelText: { color: '#D900FF', fontWeight: '800', fontSize: 11 },
  addFriendBtn: { backgroundColor: '#FFD70022', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, alignSelf: 'flex-start', borderWidth: 1, borderColor: '#FFD700' },
  addFriendBtnText: { color: '#FFD700', fontSize: 10, fontWeight: '700' },
  friendBadge: { color: '#3498DB', fontSize: 11, fontWeight: '600' },
  scoreCol: { alignItems: 'flex-end', marginLeft: 10 },
  scoreText: { color: '#FFD700', fontSize: 16, fontWeight: '800', marginBottom: 2 },
  scoreLabel: { color: '#888', fontSize: 10 },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 60 },
  emptyText: { color: '#888', fontSize: 14 },
  hitArtwork: { width: 46, height: 46, borderRadius: 8, marginRight: 12 },
  hitSubtitle: { color: '#888', fontSize: 12, marginBottom: 4 },
  hitDropper: { color: '#3498DB', fontSize: 10 },
});
