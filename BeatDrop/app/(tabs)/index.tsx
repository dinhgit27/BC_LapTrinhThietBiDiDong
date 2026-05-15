import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  SafeAreaView,
} from 'react-native';
import { useAuth } from '../../hooks/useAuth';
import AuthScreen from '../../components/AuthScreen';
import DropMusicScreen from '../../components/DropMusicScreen';
import { useTheme } from '../../contexts/ThemeContext';

export default function HomeScreen() {
  const { user, initializing } = useAuth();
  const { colors } = useTheme();

  if (initializing) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
        <Text style={styles.loadingEmoji}>🎵</Text>
        <ActivityIndicator size="large" color="#D900FF" style={{ marginTop: 16 }} />
        <Text style={[styles.loadingText, { color: colors.subText }]}>Đang tải BeatDrop...</Text>
      </View>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { backgroundColor: colors.card }]}>
        <View>
          <Text style={[styles.greeting, { color: colors.text }]}>Xin chào! 👋</Text>
          <Text style={[styles.email, { color: colors.subText }]} numberOfLines={1}>{user.email}</Text>
        </View>
        <Text style={styles.logo}>🎵</Text>
      </View>
      <DropMusicScreen user={user} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingEmoji: {
    fontSize: 56,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    marginBottom: 4,
  },
  greeting: {
    fontSize: 22,
    fontWeight: '800',
  },
  email: {
    fontSize: 13,
    marginTop: 2,
    maxWidth: 240,
  },
  logo: {
    fontSize: 32,
  },
});
