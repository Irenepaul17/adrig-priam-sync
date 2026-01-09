const mongoose = require('mongoose');
// We need to verify if the library code works.
// Since we are in a script, 'import' might fail if we don't use esm or transpile.
// We will test the Mongoose Model directly to simulate what the library does.
require('dotenv').config({ path: '.env.local' });
const { Notification } = require('./lib/db'); // This might differ in CommonJS vs ESM. 
// Actually, lib/db.js uses 'export const'. This script is CommonJS. 
// We should check if we can run this. 
// 'lib/db.js' is ES module syntax. We cannot require it directly in a CJS node script unless we use 'esm' or rename to .mjs.
// Let's assume we can't easily require the ES module files in a simple `node script.js`.
// Instead, we will redefine the schema locally to verify the DB *connection* and *data* persistence with the *same* schema structure.

const MONGODB_URI = process.env.MONGODB_URI;

const notificationSchema = new mongoose.Schema({
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    sourceType: { type: String, required: true },
    sourceId: { type: mongoose.Schema.Types.ObjectId },
    status: { type: String, enum: ['unread', 'read'], default: 'unread' },
}, { timestamps: true });

// Check persistence
async function verifyBackend() {
    try {
        await mongoose.connect(MONGODB_URI);
        console.log("Connected to DB");

        const Notif = mongoose.models.Notification || mongoose.model('Notification', notificationSchema);

        // 1. Check count
        const count = await Notif.countDocuments({});
        console.log("Total Notifications in DB:", count);

        // 2. List recent
        const recent = await Notif.find({}).sort({ createdAt: -1 }).limit(5);
        console.log("Recent Notifications:");
        recent.forEach(n => console.log(`- To: ${n.recipient} | Msg: ${n.message} | Status: ${n.status}`));

        // 3. User Check (check if any users actually exist to receive notifications)
        const userCount = await mongoose.connection.db.collection('users').countDocuments({});
        console.log("Total Users in DB:", userCount);

    } catch (e) {
        console.error(e);
    } finally {
        await mongoose.disconnect();
    }
}

verifyBackend();
