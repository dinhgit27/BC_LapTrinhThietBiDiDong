import { useState } from 'react';
import { db } from '../constants/firebaseConfig';
import { 
  collection, 
  addDoc, 
  getDocs, 
  getDoc,
  query, 
  where,
  doc,
  updateDoc,
  arrayUnion,
  increment,
  orderBy
} from 'firebase/firestore';

export type DropInput = {
  userId: string;
  userEmail?: string;
  trackName?: string;
  artistName?: string;
  artworkUrl?: string;
  previewUrl?: string;
  playlist?: string; 
  message?: string; // Music Capsule message
  genre?: string;
  expireAt?: Date | null; // Null means no expiration
  coords: { lat: number; lng: number };
};

export type Drop = {
  id: string;
  userId: string;
  userEmail?: string;
  trackName?: string;
  artistName?: string;
  artworkUrl?: string;
  previewUrl?: string;
  playlist?: string;
  message?: string;
  genre?: string;
  expireAt?: any; // Firestore Timestamp
  reactionCount?: number;
  collectedBy?: string[];
  coords: { lat: number; lng: number };
};

export function useDropMusic() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dropMusic = async (input: DropInput) => {
    setLoading(true);
    setError(null);
    try {
      await addDoc(collection(db, 'drops'), {
        userId: input.userId,
        userEmail: input.userEmail || '',
        trackName: input.trackName || input.playlist || '',
        artistName: input.artistName || '',
        artworkUrl: input.artworkUrl || '',
        previewUrl: input.previewUrl || '',
        playlist: input.playlist || input.trackName || '', 
        message: input.message || '', // Add message
        genre: input.genre || '',
        expireAt: input.expireAt || null,
        reactionCount: 0,
        collectedBy: [], // Array to track who picked this up
        coords: input.coords,
        createdAt: new Date(),
      });

      // Update user stats
      const userRef = doc(db, 'users', input.userId);
      await updateDoc(userRef, {
        droppedCount: increment(1),
        exp: increment(10), // +10 EXP for dropping
      });

    } catch (err: any) {
      setError(err?.message || 'Drop thất bại');
    } finally {
      setLoading(false);
    }
  };

  const getNearbyDrops = async ({
    lat,
    lng,
    radius = 0.1, // Approx 10km bounds for query
  }: {
    lat: number;
    lng: number;
    radius?: number;
  }) => {
    setLoading(true);
    setError(null);
    try {
      const dropsRef = collection(db, 'drops');
      const q = query(
        dropsRef,
        where('coords.lat', '>=', lat - radius),
        where('coords.lat', '<=', lat + radius)
      );
      const snapshot = await getDocs(q);
      const now = new Date();
      
      const filtered = snapshot.docs
        .map((doc) => ({ id: doc.id, ...doc.data() } as Drop))
        .filter(drop => {
          if (drop.expireAt) {
            const expireDate = drop.expireAt.toDate ? drop.expireAt.toDate() : new Date(drop.expireAt);
            if (now > expireDate) return false;
          }
          return true;
        });
        
      return filtered;
    } catch (err: any) {
      setError(err?.message || 'Tải drops thất bại');
      return [];
    } finally {
      setLoading(false);
    }
  };

  const collectDrop = async (drop: Drop, userId: string) => {
    setLoading(true);
    setError(null);
    try {
      // 1. Update drop document
      const dropRef = doc(db, 'drops', drop.id);
      await updateDoc(dropRef, {
        collectedBy: arrayUnion(userId)
      });

      // 2. Save to user's collected_drops collection
      await addDoc(collection(db, 'users', userId, 'collected_drops'), {
        dropId: drop.id,
        trackName: drop.trackName || drop.playlist || '',
        artistName: drop.artistName || '',
        artworkUrl: drop.artworkUrl || '',
        previewUrl: drop.previewUrl || '',
        message: drop.message || '',
        dropperEmail: drop.userEmail || '',
        collectedAt: new Date(),
      });

      // 3. Update user stats
      const userRef = doc(db, 'users', userId);
      await updateDoc(userRef, {
        collectedCount: increment(1),
        exp: increment(20), // +20 EXP for collecting
      });

    } catch (err: any) {
      setError(err?.message || 'Nhặt bài hát thất bại');
    } finally {
      setLoading(false);
    }
  };

  const addReaction = async (dropId: string, emoji: string) => {
    try {
      // Increment reaction count on the main drop
      const dropRef = doc(db, 'drops', dropId);
      await updateDoc(dropRef, {
        reactionCount: increment(1)
      });
      // (Optional) save reaction to a subcollection if we need detailed tracking
    } catch (err) {
      console.log('Reaction err', err);
    }
  };

  const getCollectedDrops = async (userId: string) => {
    setLoading(true);
    setError(null);
    try {
      const collectedRef = collection(db, 'users', userId, 'collected_drops');
      const q = query(collectedRef, orderBy('collectedAt', 'desc'));
      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (err: any) {
      setError(err?.message || 'Tải danh sách nhặt thất bại');
      return [];
    } finally {
      setLoading(false);
    }
  };

  const getMyDrops = async (userId: string) => {
    setLoading(true);
    setError(null);
    try {
      const dropsRef = collection(db, 'drops');
      const q = query(dropsRef, where('userId', '==', userId));
      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (err: any) {
      setError(err?.message || 'Tải nhạc thất bại');
      return [];
    } finally {
      setLoading(false);
    }
  };

  return { dropMusic, getNearbyDrops, collectDrop, getCollectedDrops, getMyDrops, addReaction, loading, error };
}
