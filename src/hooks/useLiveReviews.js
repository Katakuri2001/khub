import { useEffect, useRef, useState } from 'react';
import { getApiOrigin } from '../config';
import { fetchReviews } from '../api/reviewsApi';

/**
 * Live reviews over WebSocket (/ws/reviews on the Worker).
 * The server pushes the latest 12 reviews on connect and whenever
 * they change. Falls back to HTTP polling if the socket fails.
 */
export default function useLiveReviews(limit = 12) {
  const [reviews, setReviews] = useState([]);
  const [live, setLive] = useState(false);
  const wsRef = useRef(null);
  const pollRef = useRef(null);

  useEffect(() => {
    let alive = true;

    const startPolling = () => {
      if (pollRef.current) return;
      const load = () =>
        fetchReviews()
          .then((data) => {
            if (alive) setReviews(Array.isArray(data) ? data.slice(0, limit) : []);
          })
          .catch(() => {});
      load();
      pollRef.current = setInterval(load, 15000);
    };

    const stopPolling = () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };

    const connect = () => {
      if (!alive) return;
      const origin = getApiOrigin().replace(/^http/, 'ws');
      let ws;
      try {
        ws = new WebSocket(`${origin}/ws/reviews`);
      } catch {
        startPolling();
        return;
      }
      wsRef.current = ws;

      ws.onopen = () => {
        if (!alive) return;
        setLive(true);
        stopPolling();
      };
      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'reviews' && Array.isArray(msg.data)) {
            setReviews(msg.data.slice(0, limit));
          }
        } catch {
          /* ignore malformed frames */
        }
      };
      ws.onclose = () => {
        if (!alive) return;
        setLive(false);
        startPolling();
        setTimeout(connect, 5000);
      };
      ws.onerror = () => {
        try { ws.close(); } catch { /* noop */ }
      };
    };

    connect();

    return () => {
      alive = false;
      stopPolling();
      if (wsRef.current) {
        wsRef.current.onclose = null;
        try { wsRef.current.close(); } catch { /* noop */ }
      }
    };
  }, [limit]);

  return { reviews, live };
}
