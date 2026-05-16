import { useState, useEffect } from 'react';
import { db } from '../constants/firebaseConfig';
import { doc, getDoc, setDoc, updateDoc, increment, onSnapshot } from 'firebase/firestore';

export type Quest = {
  id: string;
  type: 'drop' | 'collect';
  title: string;
  target: number;
  progress: number;
  rewardExp: number;
  claimed: boolean;
};

const QUEST_TEMPLATES = [
  { id: 'q1', type: 'drop', title: 'Thả 1 bài hát hôm nay', target: 1, rewardExp: 30 },
  { id: 'q2', type: 'collect', title: 'Nhặt 2 bài hát của người khác', target: 2, rewardExp: 50 },
  { id: 'q3', type: 'drop', title: 'Thả 3 bài hát trên bản đồ', target: 3, rewardExp: 60 },
  { id: 'q4', type: 'collect', title: 'Đi săn và nhặt 1 bài hát', target: 1, rewardExp: 20 },
];

export function useQuests(userId?: string) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quests, setQuests] = useState<Quest[]>([]);

  // Generate date string like "2026-05-16"
  const getTodayStr = () => new Date().toISOString().split('T')[0];

  useEffect(() => {
    if (!userId) {
      setQuests([]);
      return;
    }

    const today = getTodayStr();
    const docRef = doc(db, 'users', userId, 'quests', today);

    setLoading(true);
    const unsubscribe = onSnapshot(docRef, async (snap) => {
      if (snap.exists()) {
        setQuests(snap.data().quests as Quest[]);
        setLoading(false);
      } else {
        // Initialize quests for today
        const shuffled = [...QUEST_TEMPLATES].sort(() => 0.5 - Math.random());
        const selected = shuffled.slice(0, 2).map(q => ({ ...q, progress: 0, claimed: false }));
        await setDoc(docRef, { quests: selected });
        // The snapshot will trigger again after setDoc
      }
    }, (err) => {
      console.log('Quest snapshot error', err);
      setError(err.message);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [userId]);

  const updateQuestProgress = async (uid: string, type: 'drop' | 'collect') => {
    try {
      const today = getTodayStr();
      const docRef = doc(db, 'users', uid, 'quests', today);
      const snap = await getDoc(docRef);
      
      if (snap.exists()) {
        const currentQuests = snap.data().quests as Quest[];
        let updated = false;

        const newQuests = currentQuests.map(q => {
          if (q.type === type && q.progress < q.target) {
            updated = true;
            return { ...q, progress: q.progress + 1 };
          }
          return q;
        });

        if (updated) {
          await updateDoc(docRef, { quests: newQuests });
        }
      }
    } catch (err) {
      console.log('Error updating quest', err);
    }
  };

  const claimReward = async (uid: string, questId: string) => {
    setLoading(true);
    setError(null);
    try {
      const today = getTodayStr();
      const docRef = doc(db, 'users', uid, 'quests', today);
      const snap = await getDoc(docRef);
      
      if (snap.exists()) {
        const currentQuests = snap.data().quests as Quest[];
        const questIndex = currentQuests.findIndex(q => q.id === questId);
        
        if (questIndex >= 0 && currentQuests[questIndex].progress >= currentQuests[questIndex].target && !currentQuests[questIndex].claimed) {
          const reward = currentQuests[questIndex].rewardExp;
          currentQuests[questIndex].claimed = true;
          
          await updateDoc(docRef, { quests: currentQuests });
          
          const userRef = doc(db, 'users', uid);
          await updateDoc(userRef, { exp: increment(reward) });
          
          return reward;
        }
      }
      return 0;
    } catch (err: any) {
      setError(err?.message || 'Lỗi nhận thưởng');
      return 0;
    } finally {
      setLoading(false);
    }
  };

  return { quests, updateQuestProgress, claimReward, loading, error };
}
