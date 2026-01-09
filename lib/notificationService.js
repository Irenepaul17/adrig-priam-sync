import { Notification } from './db';
import mongoose from 'mongoose';
const log = (msg) => {
  console.log(`[NOTIF_DEBUG] ${msg}`);
};

// Map legacy/simple fields to the actual DB Schema
export const createNotification = async (dataOrRecipient, title, message, type, sourceId) => {
  let data;
  if (typeof dataOrRecipient === 'object' && dataOrRecipient !== null && !mongoose.Types.ObjectId.isValid(dataOrRecipient)) {
    // It's the object-based call: createNotification({ userId, title, message, ... })
    data = dataOrRecipient;
  } else {
    // It's the positional-based call: createNotification(recipientId, title, message, type, sourceId)
    data = {
      userId: dataOrRecipient,
      title,
      message,
      type,
      sourceId
    };
  }

  const recipient = data.userId || data.recipient;
  log(`createNotification called for recipient: ${recipient}`);

  try {
    if (!recipient) throw new Error('Recipient (userId) is required');

    // Map 'type' -> 'sourceType'
    const sourceType = data.type || data.sourceType || 'info';

    // Map specific IDs to 'sourceId'
    const finalSourceId = data.meetingId || data.taskId || data.projectId || data.sourceId || null;

    const notifPayload = {
      recipient: new mongoose.Types.ObjectId(recipient),
      title: data.title,
      message: data.message,
      sourceType: sourceType,
      sourceId: finalSourceId ? new mongoose.Types.ObjectId(finalSourceId) : null,
      status: 'unread'
    };

    log(`Saving notification to DB for ${recipient}: ${data.title}`);

    const notification = new Notification(notifPayload);
    await notification.save();

    log(`Notification saved ID: ${notification._id}`);
    return notification;
  } catch (err) {
    log(`Error in createNotification: ${err.message}`);
    console.error('Error in createNotification:', err);
    throw err;
  }
};

export const getNotifications = async (userId) => {
  if (!userId) return [];
  try {
    // Query by recipient
    const notifications = await Notification.find({ recipient: userId })
      .sort({ createdAt: -1 })
      .limit(50); // limit to last 50

    // Map back to frontend-friendly structure if needed
    return notifications.map(n => ({
      id: n._id,
      userId: n.recipient,
      title: n.title,
      message: n.message,
      type: n.sourceType,
      read: n.status === 'read',
      timestamp: n.createdAt
    }));
  } catch (err) {
    console.error('Error fetching notifications:', err);
    return [];
  }
};

export const markAsRead = async (notificationId) => {
  return await Notification.findByIdAndUpdate(notificationId, { status: 'read' });
};