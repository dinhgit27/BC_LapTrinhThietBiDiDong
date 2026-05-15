import { initializeApp, getApps } from 'firebase/app';
import { initializeAuth, getAuth, getReactNativePersistence } from 'firebase/auth';
import ReactNativeAsyncStorage from '@react-native-async-storage/async-storage';
import { getFirestore } from 'firebase/firestore';
import { getAnalytics, isSupported } from 'firebase/analytics';

const firebaseConfig = {
  apiKey: 'AIzaSyCiOU6CkkmjnX1tcRxMdgDtwbwcjEVoXYE',
  authDomain: 'beatdrop-58bc8.firebaseapp.com',
  projectId: 'beatdrop-58bc8',
  storageBucket: 'beatdrop-58bc8.firebasestorage.app',
  messagingSenderId: '557846685748',
  appId: '1:557846685748:web:8d367d57550d1571a5c261',
  measurementId: 'G-6PWYDZLE27',
};

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);

let analytics: ReturnType<typeof getAnalytics> | undefined;
try {
  isSupported().then((supported) => {
    if (supported) analytics = getAnalytics(app);
  });
} catch {
  // ignore
}

// Khởi tạo Auth với AsyncStorage persistence để lưu trạng thái đăng nhập giữa các session
// Nếu auth đã được khởi tạo (hot reload), dùng getAuth() để lấy instance có sẵn
let auth: ReturnType<typeof getAuth>;
try {
  auth = initializeAuth(app, {
    persistence: getReactNativePersistence(ReactNativeAsyncStorage),
  });
} catch (e: any) {
  // Auth instance đã tồn tại (ví dụ: hot reload) → lấy lại instance cũ
  auth = getAuth(app);
}

const db = getFirestore(app);

export { app, analytics, auth, db };



