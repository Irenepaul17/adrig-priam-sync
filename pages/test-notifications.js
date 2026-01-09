import { useState, useEffect } from 'react';
import { io } from 'socket.io-client';

export default function TestNotifications() {
  const [result, setResult] = useState('');
  const [socketStatus, setSocketStatus] = useState('Disconnected');
  const [notifications, setNotifications] = useState([]);
  const [userId, setUserId] = useState('');

  useEffect(() => {
    // Get user ID from localStorage
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const uid = user._id || user.id;
    setUserId(uid);

    if (uid) {
      // Setup socket connection
      const socket = io({ transports: ['websocket'] });
      
      socket.on('connect', () => {
        setSocketStatus('Connected');
        socket.emit('join_room', `user_${uid}`);
      });

      socket.on('disconnect', () => {
        setSocketStatus('Disconnected');
      });

      socket.on('notification', (newNotif) => {
        setNotifications(prev => [newNotif, ...prev]);
        setResult(prev => `✅ Real-time notification received!\n${JSON.stringify(newNotif, null, 2)}\n\n${prev}`);
      });

      return () => socket.disconnect();
    }
  }, []);

  const fetchNotifications = async () => {
    if (!userId) {
      setResult('❌ Please log in first to get your user ID');
      return;
    }

    try {
      const response = await fetch(`/api/notifications?userId=${userId}`);
      const data = await response.json();
      setNotifications(data);
      setResult(`✅ Fetched ${data.length} notifications\n\n${JSON.stringify(data, null, 2)}`);
    } catch (error) {
      setResult('❌ Error: ' + error.message);
    }
  };

  const testDeadlineReminders = async () => {
    try {
      setResult('⏳ Checking deadline reminders...');
      const response = await fetch('/api/deadline-reminders', { method: 'POST' });
      const data = await response.json();
      setResult(`✅ Deadline Reminders Check\n\nSummary:\n- Task Overdue: ${data.summary.taskOverdue}\n- Task Due Tomorrow: ${data.summary.taskDueTomorrow}\n- Task Due Soon: ${data.summary.taskDueSoon}\n- Project Overdue: ${data.summary.projectOverdue}\n- Project Due Tomorrow: ${data.summary.projectDueTomorrow}\n- Project Due Soon: ${data.summary.projectDueSoon}\n- Meeting Reminder (1h): ${data.summary.meetingReminder1h}\n- Meeting Reminder (24h): ${data.summary.meetingReminder24h}\n\nFull Response:\n${JSON.stringify(data, null, 2)}`);
    } catch (error) {
      setResult('❌ Error: ' + error.message);
    }
  };

  const testAllNotifications = async () => {
    if (!userId) {
      setResult('❌ Please log in first');
      return;
    }

    try {
      setResult('🧪 Running comprehensive notification test...');
      
      // 1. Test manual notification
      const manualTest = await fetch('/api/test-notification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId })
      }).then(r => r.json());

      // 2. Check deadline reminders
      const deadlineTest = await fetch('/api/deadline-reminders', {
        method: 'POST'
      }).then(r => r.json());

      // 3. Fetch all notifications
      const allNotifications = await fetch(`/api/notifications?userId=${userId}`)
        .then(r => r.json());

      // Group by type
      const byType = allNotifications.reduce((acc, n) => {
        const type = n.type || 'unknown';
        acc[type] = (acc[type] || 0) + 1;
        return acc;
      }, {});

      const report = {
        socketStatus: manualTest.socketStatus,
        notifications: {
          total: allNotifications.length,
          unread: allNotifications.filter(n => !n.read).length,
          byType: byType
        },
        deadlineReminders: deadlineTest.summary,
        realTimeNotifications: notifications.length
      };

      setResult(`✅ Comprehensive Test Results\n\n${JSON.stringify(report, null, 2)}\n\n📊 Details:\n- Socket: ${manualTest.socketStatus.available ? '✅ Available' : '❌ Not Available'}\n- Connected Sockets: ${manualTest.socketStatus.connectedSockets}\n- Total Notifications: ${allNotifications.length}\n- Unread: ${allNotifications.filter(n => !n.read).length}\n- Real-time Received: ${notifications.length}`);
    } catch (error) {
      setResult('❌ Error: ' + error.message);
    }
  };

  const testManualNotification = async () => {
    if (!userId) {
      setResult('❌ Please log in first');
      return;
    }

    try {
      const response = await fetch('/api/notifications', { 
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userIds: [userId],
          message: 'Test notification from test page',
          type: 'system'
        })
      });
      const data = await response.json();
      setResult(`✅ Manual notification sent\n\n${JSON.stringify(data, null, 2)}`);
    } catch (error) {
      setResult('❌ Error: ' + error.message);
    }
  };

  return (
    <div style={{ padding: '20px', maxWidth: '1200px', margin: '0 auto' }}>
      <h1>🔔 Notification Testing Page</h1>
      
      <div style={{ marginBottom: '20px', padding: '15px', background: '#f5f5f5', borderRadius: '5px' }}>
        <p><strong>User ID:</strong> {userId || 'Not logged in'}</p>
        <p><strong>Socket Status:</strong> <span style={{ color: socketStatus === 'Connected' ? 'green' : 'red' }}>{socketStatus}</span></p>
        <p><strong>Notifications Received:</strong> {notifications.length}</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px', marginBottom: '20px' }}>
        <button 
          onClick={fetchNotifications}
          style={{ padding: '10px', background: '#007bff', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer' }}
        >
          📥 Fetch Notifications
        </button>
        
        <button 
          onClick={testDeadlineReminders}
          style={{ padding: '10px', background: '#28a745', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer' }}
        >
          ⏰ Check Deadlines
        </button>
        
        <button 
          onClick={testManualNotification}
          style={{ padding: '10px', background: '#ffc107', color: 'black', border: 'none', borderRadius: '5px', cursor: 'pointer' }}
        >
          ✉️ Send Test Notification
        </button>

        <button 
          onClick={testAllNotifications}
          style={{ padding: '10px', background: '#6f42c1', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer' }}
        >
          🧪 Test All
        </button>
      </div>

      <div style={{ marginBottom: '20px' }}>
        <h3>Real-time Notifications (Last 5):</h3>
        <div style={{ background: '#f8f9fa', padding: '10px', borderRadius: '5px', maxHeight: '200px', overflowY: 'auto' }}>
          {notifications.slice(0, 5).length === 0 ? (
            <p style={{ color: '#6c757d' }}>No real-time notifications received yet. Try creating a task or meeting to trigger one.</p>
          ) : (
            notifications.slice(0, 5).map((notif, idx) => (
              <div key={idx} style={{ marginBottom: '10px', padding: '10px', background: 'white', borderRadius: '3px' }}>
                <strong>{notif.title || 'Notification'}</strong>
                <p style={{ margin: '5px 0', fontSize: '14px' }}>{notif.message}</p>
                <small style={{ color: '#6c757d' }}>{new Date(notif.createdAt || Date.now()).toLocaleString()}</small>
              </div>
            ))
          )}
        </div>
      </div>

      <div>
        <h3>API Response:</h3>
        <pre style={{ background: '#f5f5f5', padding: '15px', borderRadius: '5px', overflow: 'auto', maxHeight: '400px', whiteSpace: 'pre-wrap' }}>
          {result || 'Click a button above to test...'}
        </pre>
      </div>

      <div style={{ marginTop: '30px', padding: '15px', background: '#e7f3ff', borderRadius: '5px' }}>
        <h3>📋 Quick Testing Guide:</h3>
        <ol>
          <li><strong>Socket Test:</strong> Check "Socket Status" above - should show "Connected"</li>
          <li><strong>Manual Test:</strong> Click "Send Test Notification" - should appear immediately above</li>
          <li><strong>Deadline Test:</strong> Click "Check Deadlines" - checks for overdue/upcoming deadlines</li>
          <li><strong>Comprehensive Test:</strong> Click "Test All" - runs all checks at once</li>
        </ol>
        
        <h3 style={{ marginTop: '20px' }}>🧪 Test Real Features:</h3>
        <ul>
          <li><strong>Tasks:</strong> Create/update/assign tasks in Kanban board → Check notifications</li>
          <li><strong>Meetings:</strong> Schedule/update/cancel meetings → Check notifications</li>
          <li><strong>Projects:</strong> Create/update projects → Check notifications</li>
          <li><strong>Comments:</strong> Add comments on tasks → Check notifications</li>
        </ul>
        
        <p style={{ marginTop: '15px', padding: '10px', background: '#fff3cd', borderRadius: '5px' }}>
          <strong>💡 Tip:</strong> Open this page in one tab, then create tasks/meetings in another tab. 
          Watch notifications appear here in real-time!
        </p>
        
        <p style={{ marginTop: '10px' }}>
          <strong>📖 Full Guide:</strong> See <code>COMPLETE_NOTIFICATION_TESTING.md</code> for detailed step-by-step instructions
        </p>
      </div>
    </div>
  );
}