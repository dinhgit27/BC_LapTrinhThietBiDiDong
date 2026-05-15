import React, { createContext, useContext, useState, useEffect } from 'react';
import { Animated, StyleSheet, Text, View, Dimensions, SafeAreaView, TouchableOpacity } from 'react-native';

type ToastType = 'success' | 'error' | 'info';

interface ToastOptions {
  message: string;
  type?: ToastType;
  duration?: number;
}

interface ToastContextData {
  showToast: (options: ToastOptions) => void;
}

const ToastContext = createContext<ToastContextData>({
  showToast: () => {},
});

export const useToast = () => useContext(ToastContext);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toast, setToast] = useState<ToastOptions | null>(null);
  const [animation] = useState(new Animated.Value(-100)); // Start off-screen top

  useEffect(() => {
    if (toast) {
      // Slide in
      Animated.spring(animation, {
        toValue: 20, // 20px from top safe area
        useNativeDriver: true,
        bounciness: 12,
      }).start();

      const duration = toast.duration || 3000;
      const timer = setTimeout(() => {
        hideToast();
      }, duration);

      return () => clearTimeout(timer);
    }
  }, [toast]);

  const hideToast = () => {
    Animated.timing(animation, {
      toValue: -100,
      duration: 300,
      useNativeDriver: true,
    }).start(() => setToast(null));
  };

  const showToast = (options: ToastOptions) => {
    setToast(options);
  };

  const getBackgroundColor = (type: ToastType = 'info') => {
    switch (type) {
      case 'success': return '#D900FF';
      case 'error': return '#FF4444';
      case 'info': return '#3498DB';
      default: return '#3498DB';
    }
  };

  const getIcon = (type: ToastType = 'info') => {
    switch (type) {
      case 'success': return '✅';
      case 'error': return '❌';
      case 'info': return 'ℹ️';
      default: return 'ℹ️';
    }
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {toast && (
        <Animated.View
          style={[
            styles.toastContainer,
            {
              transform: [{ translateY: animation }],
              backgroundColor: getBackgroundColor(toast.type),
            },
          ]}
        >
          <TouchableOpacity activeOpacity={0.9} onPress={hideToast} style={styles.toastContent}>
            <Text style={styles.toastIcon}>{getIcon(toast.type)}</Text>
            <Text style={styles.toastText}>{toast.message}</Text>
          </TouchableOpacity>
        </Animated.View>
      )}
    </ToastContext.Provider>
  );
};

const styles = StyleSheet.create({
  toastContainer: {
    position: 'absolute',
    top: 0,
    left: 20,
    right: 20,
    padding: 14,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 6,
    zIndex: 9999,
  },
  toastContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  toastIcon: {
    fontSize: 18,
    marginRight: 10,
  },
  toastText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
  },
});
