import { useEffect, useState } from 'react';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signOut,
  User,
} from 'firebase/auth';
import { doc, setDoc, onSnapshot, getDoc } from 'firebase/firestore';
import { auth, db } from '../constants/firebaseConfig';

export type UserProfile = {
  uid: string;
  email: string;
  level: number;
  exp: number;
  collectedCount: number;
  droppedCount: number;
  friends?: string[];
  friendRequests?: string[];
  avatarUrl?: string;
};

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    let unsubscribeSnapshot: (() => void) | undefined;

    const unsubscribeAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      
      if (firebaseUser) {
        const userDocRef = doc(db, 'users', firebaseUser.uid);
        
        // Ensure doc exists before subscribing
        const docSnap = await getDoc(userDocRef);
        if (!docSnap.exists()) {
           const newProfile: UserProfile = {
             uid: firebaseUser.uid,
             email: firebaseUser.email || '',
             level: 1,
             exp: 0,
             collectedCount: 0,
             droppedCount: 0,
             friends: [],
             friendRequests: [],
           };
           await setDoc(userDocRef, newProfile);
        }

        // Realtime listener
        unsubscribeSnapshot = onSnapshot(userDocRef, (doc) => {
          if (doc.exists()) {
            const data = doc.data() as UserProfile;
            data.level = Math.floor((data.exp || 0) / 100) + 1;
            if (!data.friends) data.friends = [];
            if (!data.friendRequests) data.friendRequests = [];
            setUserProfile(data);
          }
        });
      } else {
        setUserProfile(null);
        if (unsubscribeSnapshot) {
          unsubscribeSnapshot();
        }
      }
      setInitializing(false);
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeSnapshot) unsubscribeSnapshot();
    };
  }, []);

  const login = async (email: string, password: string) => {
    setLoading(true);
    setError(null);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err: any) {
      setError(err?.message || 'Đăng nhập thất bại');
    } finally {
      setLoading(false);
    }
  };

  const register = async (email: string, password: string) => {
    setLoading(true);
    setError(null);
    try {
      await createUserWithEmailAndPassword(auth, email.trim(), password);
    } catch (err: any) {
      setError(err?.message || 'Đăng ký thất bại');
    } finally {
      setLoading(false);
    }
  };

  const updateAvatar = async (base64Image: string) => {
    if (!user) return;
    setLoading(true);
    try {
      const userRef = doc(db, 'users', user.uid);
      await setDoc(userRef, { avatarUrl: base64Image }, { merge: true });
    } catch (err: any) {
      setError(err?.message || 'Không thể cập nhật Avatar');
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
      setUser(null);
      setUserProfile(null);
    } catch (err: any) {
      setError(err?.message || 'Đăng xuất thất bại');
    }
  };

  return { user, userProfile, error, loading, initializing, login, register, logout, updateAvatar };
}
