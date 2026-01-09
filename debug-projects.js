const mongoose = require('mongoose');
require('dotenv').config({ path: '.env.local' });

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb+srv://admin:admin123@cluster0.7l67u.mongodb.net/priam_db?retryWrites=true&w=majority&appName=Cluster0';

async function checkData() {
    if (!MONGODB_URI) {
        console.error('No MONGODB_URI found');
        return;
    }

    try {
        await mongoose.connect(MONGODB_URI);
        console.log('Connected to DB');

        const users = await mongoose.connection.db.collection('users').find({}).toArray();
        console.log(`Found ${users.length} users.`);
        users.forEach(u => console.log(`User: ${u.username} (${u.role}) ID: ${u._id}`));

        const projects = await mongoose.connection.db.collection('projects').find({}).toArray();
        console.log(`Found ${projects.length} projects.`);
        projects.forEach(p => {
            console.log(`Project: ${p.title} | Manager: ${p.projectManager}`);
            console.log(`Team: ${JSON.stringify(p.teamMembers)}`);
        });

    } catch (error) {
        console.error('Error:', error);
    } finally {
        await mongoose.disconnect();
    }
}

checkData();
