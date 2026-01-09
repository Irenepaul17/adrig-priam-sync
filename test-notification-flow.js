// Comprehensive notification flow test
const mongoose = require('mongoose');
require('dotenv').config({ path: '.env.local' });

const MONGODB_URI = process.env.MONGODB_URI;

async function testFlow() {
    try {
        await mongoose.connect(MONGODB_URI);
        console.log('✓ Connected to DB\n');

        // 1. Check if we can find a test user
        const User = mongoose.connection.db.collection('users');
        const testUser = await User.findOne({ role: 'project_manager' });

        if (!testUser) {
            console.log('✗ No project manager found');
            return;
        }

        console.log(`✓ Found test user: ${testUser.username} (ID: ${testUser._id})`);

        // 2. Create a test notification using the EXACT schema from lib/db.js
        const notificationSchema = new mongoose.Schema({
            recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
            title: { type: String, required: true },
            message: { type: String, required: true },
            sourceType: { type: String, required: true },
            sourceId: { type: mongoose.Schema.Types.ObjectId },
            status: { type: String, enum: ['unread', 'read'], default: 'unread' },
        }, { timestamps: true });

        const Notification = mongoose.models.Notification || mongoose.model('Notification', notificationSchema);

        const testNotif = new Notification({
            recipient: testUser._id,
            title: 'Test Notification',
            message: `[${new Date().toLocaleTimeString()}] If you see this, the notification system is working!`,
            sourceType: 'system',
            status: 'unread'
        });

        await testNotif.save();
        console.log(`✓ Created test notification (ID: ${testNotif._id})\n`);

        // 3. Verify we can query it back
        const found = await Notification.findById(testNotif._id);
        console.log('✓ Verified notification exists in DB');
        console.log(`  - Recipient: ${found.recipient}`);
        console.log(`  - Message: ${found.message}`);
        console.log(`  - Status: ${found.status}\n`);

        // 4. Test the API query pattern (what NotificationBell.js does)
        const userNotifications = await Notification.find({ recipient: testUser._id })
            .sort({ createdAt: -1 })
            .limit(10);

        console.log(`✓ Found ${userNotifications.length} notifications for user ${testUser._id}`);
        console.log('\nRecent notifications:');
        userNotifications.slice(0, 3).forEach((n, i) => {
            console.log(`  ${i + 1}. [${n.status}] ${n.message.substring(0, 60)}...`);
        });

        // 5. Check what the API endpoint would return
        console.log('\n--- API Response Simulation ---');
        const mapped = userNotifications.map(n => ({
            id: n._id,
            userId: n.recipient,
            message: n.message,
            type: n.title,
            read: n.status === 'read',
            timestamp: n.createdAt
        }));

        console.log('Unread count:', mapped.filter(n => !n.read).length);
        console.log('Total count:', mapped.length);

    } catch (error) {
        console.error('✗ Error:', error.message);
        console.error(error.stack);
    } finally {
        await mongoose.disconnect();
    }
}

testFlow();
