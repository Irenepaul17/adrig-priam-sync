const mongoose = require('mongoose');
const { Notification } = require('./lib/db'); // Use the DB model directly
require('dotenv').config({ path: '.env.local' });

const MONGODB_URI = process.env.MONGODB_URI;

async function injectNotification() {
    if (!MONGODB_URI) return;

    try {
        await mongoose.connect(MONGODB_URI);
        console.log('Connected to DB...');

        // Find the PM we identified earlier
        const User = mongoose.connection.db.collection('users');
        const pm = await User.findOne({ username: 'yuy221' });

        if (!pm) {
            console.log('PM not found, trying admin...');
        }

        const targetId = pm ? pm._id : 'admin';
        console.log(`Injecting notification for: ${targetId}`);

        const notif = {
            recipient: targetId,
            title: 'System Test',
            message: 'This is a test notification from the repair system. If you see this, notifications are working!',
            sourceType: 'system',
            status: 'unread',
            createdAt: new Date(),
            updatedAt: new Date()
        };

        await mongoose.connection.db.collection('notifications').insertOne(notif);
        console.log('Notification injected.');

    } catch (error) {
        console.error('Injection failed:', error);
    } finally {
        await mongoose.disconnect();
    }
}

injectNotification();
