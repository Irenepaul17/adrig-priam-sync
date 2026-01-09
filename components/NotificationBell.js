import { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';

export default function NotificationBell() {
  const [notifications, setNotifications] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const socketRef = useRef(null);
  const userIdRef = useRef(null);

  useEffect(() => {
    // 1. Get correct user ID from storage - Check multiple common keys
    const getUserId = () => {
      if (typeof window === 'undefined') return null;
      const id = window.localStorage.getItem('currentUserId') ||
        window.localStorage.getItem('userId') ||
        window.sessionStorage.getItem('currentUserId') ||
        JSON.parse(window.localStorage.getItem('user') || '{}')?.id ||
        JSON.parse(window.localStorage.getItem('user') || '{}')?._id;

      // Explicitly reject the string "undefined" which can happen if stored incorrectly
      return (id && id !== 'undefined') ? id : null;
    };

    let storedId = getUserId();

    if (!storedId) {
      const retryTimer = setTimeout(() => {
        storedId = getUserId();
        if (storedId) {
          userIdRef.current = storedId;
          fetchNotifications(storedId);
          setupSocket(storedId);
        }
      }, 2000);
      return () => clearTimeout(retryTimer);
    }

    userIdRef.current = storedId;

    // 2. Initial Fetch
    fetchNotifications(storedId);

    // 3. Setup Socket
    const setupSocket = (uid) => {
      if (socketRef.current) socketRef.current.disconnect();
      
      console.log('[NotificationBell] Setting up socket for user:', uid);
      socketRef.current = io({ transports: ['websocket'] });

      socketRef.current.on('connect', () => {
        const roomName = `user_${uid}`;
        console.log('[NotificationBell] ✅ Socket connected, joining room:', roomName);
        socketRef.current.emit('join_room', roomName);
      });

      socketRef.current.on('connect_error', (error) => {
        console.error('[NotificationBell] ❌ Socket connection error:', error);
      });

      socketRef.current.on('disconnect', (reason) => {
        console.log('[NotificationBell] ⚠️ Socket disconnected:', reason);
      });

      socketRef.current.on('notification', (newNotif) => {
        console.log('[NotificationBell] 🔔 Real-time notification received:', newNotif);
        const mapped = {
          id: newNotif._id || newNotif.id || Date.now(),
          userId: newNotif.recipient || uid,
          message: newNotif.message,
          type: newNotif.title,
          read: false,
          timestamp: newNotif.createdAt || new Date().toISOString()
        };
        setNotifications(prev => [mapped, ...prev]);
        setUnreadCount(prev => prev + 1);
        console.log('[NotificationBell] ✅ Notification added to list. New unread count:', unreadCount + 1);
      });
    };

    setupSocket(storedId);

    // 4. Polling Fallback (Every 30 seconds)
    const pollInterval = setInterval(() => {
      fetchNotifications(userIdRef.current);
    }, 30000);

    return () => {
      if (socketRef.current) socketRef.current.disconnect();
      clearInterval(pollInterval);
    };
  }, []);

  const fetchNotifications = async (userId) => {
    if (!userId || userId === 'undefined' || userId === 'null') return;
    try {
      console.log('[NotificationBell] Fetching notifications for userId:', userId);
      // Pass userId as query param
      const response = await fetch(`/api/notifications?userId=${userId}`);
      console.log('[NotificationBell] API response status:', response.status);

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }

      const data = await response.json();
      console.log('[NotificationBell] Received data:', data);
      console.log('[NotificationBell] Data is array:', Array.isArray(data));
      console.log('[NotificationBell] Data length:', data?.length);

      if (Array.isArray(data)) {
        setNotifications(data);
        const newUnreadCount = data.filter(n => !n.read).length;
        setUnreadCount(newUnreadCount);
        console.log(`[NotificationBell] Fetched ${data.length} notifications, ${newUnreadCount} unread`);
      }
    } catch (error) {
      console.error('[NotificationBell] Fetch error:', error);
    }
  };

  const markAsRead = async (notificationId) => {
    try {
      await fetch('/api/notifications', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notificationId })
      });

      // Update local state
      setNotifications(prev =>
        prev.map(n =>
          n.id === notificationId ? { ...n, read: true } : n
        )
      );
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  return (
    <div style={{ position: 'relative', display: 'inline-block' }}>
      <button
        onClick={() => setShowDropdown(!showDropdown)}
        style={{
          background: 'none',
          border: 'none',
          color: 'black', // Changed to black/dark for visibility on light headers if needed, or keep white if header is dark
          cursor: 'pointer',
          fontSize: '20px', // slightly bigger
          position: 'relative',
          padding: '8px'
        }}
        title="Notifications"
      >
        🔔
        {unreadCount > 0 && (
          <span style={{
            position: 'absolute',
            top: '2px',
            right: '2px',
            background: '#ef4444',
            color: 'white',
            borderRadius: '50%',
            width: '18px',
            height: '18px',
            fontSize: '11px',
            fontWeight: 'bold',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 1px 2px rgba(0,0,0,0.2)'
          }}>
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {showDropdown && (
        <div style={{
          position: 'absolute',
          top: '100%',
          right: '0',
          background: 'white',
          border: '1px solid #e5e7eb',
          borderRadius: '8px',
          width: '320px',
          maxHeight: '400px',
          overflowY: 'auto',
          zIndex: 9999, // Ensure it's on top
          boxShadow: '0 4px 20px rgba(0,0,0,0.15)'
        }}>
          <div style={{ padding: '12px 16px', borderBottom: '1px solid #f3f4f6', fontWeight: 600, color: '#111827', display: 'flex', justifyContent: 'space-between' }}>
            <span>Notifications</span>
            {unreadCount > 0 && (
              <span style={{ fontSize: '12px', color: '#6b7280', fontWeight: 'normal' }}>{unreadCount} unread</span>
            )}
          </div>
          {notifications.length > 0 ? (
            <div>
              {notifications.map(notification => (
                <div
                  key={notification.id}
                  onClick={() => !notification.read && markAsRead(notification.id)}
                  style={{
                    padding: '12px 16px',
                    borderBottom: '1px solid #f3f4f6',
                    background: notification.read ? 'white' : '#f0f9ff', // Light blue for unread
                    cursor: notification.read ? 'default' : 'pointer',
                    transition: 'background-color 0.2s'
                  }}
                  onMouseEnter={(e) => {
                    if (!notification.read) e.currentTarget.style.backgroundColor = '#e0f2fe';
                    else e.currentTarget.style.backgroundColor = '#f9fafb';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = notification.read ? 'white' : '#f0f9ff';
                  }}
                >
                  <div style={{ fontSize: '14px', marginBottom: '4px', color: '#374151', lineHeight: '1.4' }}>
                    {notification.message}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '11px', color: '#9ca3af' }}>
                      {new Date(notification.timestamp).toLocaleString()}
                    </span>
                    {!notification.read && (
                      <span style={{
                        width: '8px',
                        height: '8px',
                        backgroundColor: '#2563eb',
                        borderRadius: '50%',
                        display: 'inline-block'
                      }} />
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ padding: '32px 20px', textAlign: 'center', color: '#9ca3af', fontSize: '14px' }}>
              No notifications yet
            </div>
          )}
        </div>
      )}
    </div>
  );
}