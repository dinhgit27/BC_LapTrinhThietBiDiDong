import { Tabs } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { HapticTab } from '@/components/haptic-tab';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/hooks/useAuth';
import LevelUpModal from '@/components/LevelUpModal';
import { useTheme } from '@/contexts/ThemeContext';

export default function TabLayout() {
  const { userProfile } = useAuth();
  const { colors } = useTheme();
  const [showLevelUp, setShowLevelUp] = useState(false);
  const [prevLevel, setPrevLevel] = useState<number | null>(null);

  useEffect(() => {
    if (userProfile?.level) {
      if (prevLevel !== null && userProfile.level > prevLevel) {
        setShowLevelUp(true);
      }
      setPrevLevel(userProfile.level);
    }
  }, [userProfile?.level]);

  return (
    <>
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: '#D900FF',
        tabBarInactiveTintColor: colors.subText,
        headerShown: false,
        tabBarButton: HapticTab,
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          paddingBottom: Platform.OS === 'ios' ? 20 : 8,
          paddingTop: 8,
          height: Platform.OS === 'ios' ? 80 : 60,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Thả nhạc',
          tabBarIcon: ({ color }) => (
            <IconSymbol size={26} name="add.circle.fill" color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: 'Khám phá',
          tabBarIcon: ({ color }) => (
            <IconSymbol size={26} name="location.fill" color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="leaderboard"
        options={{
          title: 'Bảng Vàng',
          tabBarIcon: ({ color }) => (
            <IconSymbol size={26} name="star.fill" color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Hồ sơ',
          tabBarIcon: ({ color }) => (
            <IconSymbol size={26} name="person.fill" color={color} />
          ),
        }}
      />
    </Tabs>
    <LevelUpModal 
      visible={showLevelUp} 
      level={userProfile?.level || 1} 
      onClose={() => setShowLevelUp(false)} 
    />
    </>
  );
}
