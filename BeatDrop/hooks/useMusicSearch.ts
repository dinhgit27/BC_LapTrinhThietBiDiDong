import { useState, useEffect } from 'react';

export type MusicResult = {
  trackId: number;
  trackName: string;
  artistName: string;
  collectionName: string;
  artworkUrl100: string;
  previewUrl?: string;
  primaryGenreName?: string;
};

export function useMusicSearch(query: string) {
  const [results, setResults] = useState<MusicResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!query.trim() || query.trim().length < 2) {
      setResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=music&limit=10&country=VN`;
        const res = await fetch(url);
        const data = await res.json();
        setResults(data.results || []);
      } catch {
        setError('Không tìm được nhạc');
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [query]);

  return { results, loading, error };
}
