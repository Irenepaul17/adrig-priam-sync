import { createNotification } from '../../lib/notificationService';
import { notifyUser } from '../../lib/notify';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { userId } = req.body;

    if (!userId) {
      return res.status(400).json({ error: 'userId is required' });
    }

    console.log(`[TEST_NOTIF] Creating test notification for user: ${userId}`);
    console.log(`[TEST_NOTIF] global.io exists: ${!!global.io}`);

    // Check socket server status
    let socketStatus = 'unknown';
    let connectedSockets = 0;
    
    if (global.io) {
      socketStatus = 'available';
      // Check if user has any connected sockets
      const roomName = `user_${userId}`;
      const room = global.io.sockets.adapter.rooms.get(roomName);
      connectedSockets = room ? room.size : 0;
      console.log(`[TEST_NOTIF] Room ${roomName} has ${connectedSockets} connected socket(s)`);
    } else {
      socketStatus = 'not available';
      console.log(`[TEST_NOTIF] ⚠️ WARNING: global.io is not available!`);
    }

    // Create notification
    const notification = await createNotification({
      userId: userId,
      userRole: 'any',
      title: 'Test Notification',
      message: `This is a test notification sent at ${new Date().toLocaleString()}. Socket status: ${socketStatus}, Connected sockets: ${connectedSockets}`,
      type: 'system'
    });

    console.log(`[TEST_NOTIF] Notification created: ${notification._id}`);

    // Try to send via socket
    if (global.io) {
      console.log(`[TEST_NOTIF] Attempting to send via socket to user_${userId}`);
      notifyUser(userId, 'notification', notification);
    } else {
      console.log(`[TEST_NOTIF] ⚠️ Cannot send via socket - global.io not available`);
    }

    res.status(200).json({
      success: true,
      notification: {
        id: notification._id,
        title: notification.title,
        message: notification.message,
        createdAt: notification.createdAt
      },
      socketStatus: {
        available: !!global.io,
        roomName: `user_${userId}`,
        connectedSockets: connectedSockets,
        message: connectedSockets > 0 
          ? 'Socket is connected and notification should be delivered in real-time'
          : 'No socket connection found. Notification saved to DB but not delivered in real-time.'
      }
    });

  } catch (error) {
    console.error('[TEST_NOTIF] Error:', error);
    res.status(500).json({
      error: 'Failed to create test notification',
      details: error.message
    });
  }
}
