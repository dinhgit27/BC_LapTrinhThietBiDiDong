import { useState } from 'react';
import { db } from '../constants/firebaseConfig';
import { doc, updateDoc, arrayUnion, arrayRemove, getDoc, getDocs, collection, query, where, documentId, limit } from 'firebase/firestore';
import { UserProfile } from './useAuth';

export function useFriends() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendFriendRequest = async (currentUserId: string, targetUserId: string) => {
    setLoading(true);
    setError(null);
    try {
      const targetRef = doc(db, 'users', targetUserId);
      await updateDoc(targetRef, {
        friendRequests: arrayUnion(currentUserId)
      });
    } catch (err: any) {
      setError(err?.message || 'Không thể gửi lời mời');
    } finally {
      setLoading(false);
    }
  };

  const acceptFriendRequest = async (currentUserId: string, targetUserId: string) => {
    setLoading(true);
    setError(null);
    try {
      const currentUserRef = doc(db, 'users', currentUserId);
      const targetUserRef = doc(db, 'users', targetUserId);
      
      // Add each other to friends list and remove from friendRequests
      await updateDoc(currentUserRef, {
        friends: arrayUnion(targetUserId),
        friendRequests: arrayRemove(targetUserId)
      });
      await updateDoc(targetUserRef, {
        friends: arrayUnion(currentUserId)
      });
    } catch (err: any) {
      setError(err?.message || 'Lỗi chấp nhận kết bạn');
    } finally {
      setLoading(false);
    }
  };

  const rejectFriendRequest = async (currentUserId: string, targetUserId: string) => {
    setLoading(true);
    setError(null);
    try {
      const currentUserRef = doc(db, 'users', currentUserId);
      await updateDoc(currentUserRef, {
        friendRequests: arrayRemove(targetUserId)
      });
    } catch (err: any) {
      setError(err?.message || 'Lỗi từ chối kết bạn');
    } finally {
      setLoading(false);
    }
  };

  const removeFriend = async (currentUserId: string, targetUserId: string) => {
    setLoading(true);
    setError(null);
    try {
      const currentUserRef = doc(db, 'users', currentUserId);
      const targetUserRef = doc(db, 'users', targetUserId);
      
      await updateDoc(currentUserRef, {
        friends: arrayRemove(targetUserId)
      });
      await updateDoc(targetUserRef, {
        friends: arrayRemove(currentUserId)
      });
    } catch (err: any) {
      setError(err?.message || 'Không thể xóa bạn');
    } finally {
      setLoading(false);
    }
  };

  const getFriendsList = async (friendIds: string[]) => {
    if (!friendIds || friendIds.length === 0) return [];
    
    setLoading(true);
    setError(null);
    try {
      const chunks = [];
      for (let i = 0; i < friendIds.length; i += 10) {
        chunks.push(friendIds.slice(i, i + 10));
      }

      const friendsData: UserProfile[] = [];
      const usersRef = collection(db, 'users');

      for (const chunk of chunks) {
        const q = query(usersRef, where(documentId(), 'in', chunk));
        const snapshot = await getDocs(q);
        snapshot.forEach(doc => {
          const data = doc.data() as UserProfile;
          data.level = Math.floor((data.exp || 0) / 100) + 1;
          friendsData.push(data);
        });
      }

      return friendsData;
    } catch (err: any) {
      setError(err?.message || 'Lỗi lấy danh sách bạn bè');
      return [];
    } finally {
      setLoading(false);
    }
  };

  const searchUserByEmail = async (email: string) => {
    setLoading(true);
    setError(null);
    try {
      const q = query(collection(db, 'users'), where('email', '==', email.trim().toLowerCase()), limit(1));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const u = snap.docs[0].data() as UserProfile;
        u.level = Math.floor((u.exp || 0) / 100) + 1;
        return u;
      }
      return null;
    } catch (err: any) {
      setError(err.message);
      return null;
    } finally {
      setLoading(false);
    }
  };

  return { sendFriendRequest, acceptFriendRequest, rejectFriendRequest, removeFriend, getFriendsList, searchUserByEmail, loading, error };
}
