const mongoose = require('mongoose');
require('dotenv').config({ path: '.env.local' });

async function checkNotifications() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('✓ Connected to DB');

        const Notification = mongoose.connection.db.collection('notifications');
        const User = mongoose.connection.db.collection('users');

        const latestNotifs = await Notification.find({}).sort({ createdAt: -1 }).limit(10).toArray();
        console.log('\n--- Latest 10 Notifications ---');
        for (const n of latestNotifs) {
            const recipientUser = await User.findOne({ _id: n.recipient });
            console.log(`Title: ${n.title}`);
            console.log(`Recipient ID: ${n.recipient} (${recipientUser ? recipientUser.username : 'USER NOT FOUND'})`);
            console.log(`Message: ${n.message}`);
            console.log(`Status: ${n.status}`);
            console.log(`Created At: ${n.createdAt}`);
            console.log('---');
        }

        const adminUser = await User.findOne({ username: 'admin' });
        if (adminUser) {
            console.log(`\nAdmin ID: ${adminUser._id}`);
            const adminNotifs = await Notification.countDocuments({ recipient: adminUser._id });
            console.log(`Total notifications for Admin: ${adminNotifs}`);
        }

    } catch (error) {
        console.error('Error:', error);
    } finally {
        await mongoose.disconnect();
    }
}

checkNotifications();
