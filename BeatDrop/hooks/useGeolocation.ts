import { useEffect, useState } from 'react';
import * as Location from 'expo-location';

type Coords = {
  lat: number;
  lng: number;
} | null;

export function useGeolocation() {
  const [coords, setCoords] = useState<Coords>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    const getLocation = async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          if (isMounted) {
            setError('Quyền truy cập vị trí bị từ chối');
            setLoading(false); // <-- BẮT BUỘC: set false để không bị kẹt loading
          }
          return;
        }

        const position = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });

        if (isMounted) {
          setCoords({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          });
        }
      } catch (err: any) {
        if (isMounted) setError(err?.message || 'Không lấy được vị trí');
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    getLocation();
    return () => { isMounted = false; };
  }, []);

  return { coords, error, loading };
}
