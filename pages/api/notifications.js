import dbConnect, { Notification } from '../../lib/db';

export default async function handler(req, res) {
  await dbConnect();

  if (req.method === 'GET') {
    const { userId } = req.query;
    if (!userId) {
      // Admin usage: return all? Or error? Let's return error to be safe for now
      return res.status(400).json({ message: 'userId is required' });
    }

    try {
      const mongoose = require('mongoose');

      // Strict validation: if it's not a valid ObjectId, don't even try to query
      // This prevents the "Cast to ObjectId failed" 500 error
      if (!mongoose.Types.ObjectId.isValid(userId)) {
        console.warn(`[API] Invalid userId format: "${userId}". Returning empty notifications.`);
        return res.status(200).json([]);
      }

      const query = { recipient: new mongoose.Types.ObjectId(userId) };

      const notifications = await Notification.find(query)
        .sort({ createdAt: -1 })
        .limit(50)
        .lean();

      // Map to frontend format if needed
      // Frontend expects: { id, userId, message, type, read, timestamp }
      const mapped = notifications.map(n => ({
        id: n._id,
        userId: n.recipient,
        message: n.message,
        type: n.title, // using title as type logic, or split them
        read: n.status === 'read',
        timestamp: n.createdAt
      }));

      return res.status(200).json(mapped);
    } catch (err) {
      console.error('Fetch notifications error', err);
      return res.status(500).json({ message: 'Server error' });
    }
  }

  else if (req.method === 'POST') {
    // This endpoint is for manual creation (mostly testing), 
    // real notifications come from internal calls
    const { userIds, message, type } = req.body;
    if (!Array.isArray(userIds) || !message) {
      return res.status(400).json({ message: 'userIds array and message required' });
    }

    try {
      const docs = userIds.map(uid => ({
        recipient: uid,
        title: type || 'Notification',
        message: message,
        sourceType: 'system',
        status: 'unread'
      }));

      const created = await Notification.insertMany(docs);
      return res.status(201).json(created);
    } catch (err) {
      console.error('Create notification error', err);
      return res.status(500).json({ message: 'Server error' });
    }
  }

  else if (req.method === 'PUT') {
    const { notificationId } = req.body;
    if (!notificationId) return res.status(400).json({ message: 'notificationId required' });

    try {
      const updated = await Notification.findByIdAndUpdate(
        notificationId,
        { status: 'read' },
        { new: true }
      );
      if (!updated) return res.status(404).json({ error: 'Notification not found' });
      return res.status(200).json(updated);
    } catch (err) {
      return res.status(500).json({ message: 'Server error' });
    }
  }

  else if (req.method === 'DELETE') {
    // Optional: Clear all for user
    const { userId } = req.query;
    if (!userId) return res.status(400).json({ message: 'userId required' });
    await Notification.deleteMany({ recipient: userId });
    res.status(200).json({ message: 'Notifications cleared' });
  } else {
    res.status(405).json({ message: 'Method not allowed' });
  }
}