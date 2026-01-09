const mongoose = require('mongoose');
require('dotenv').config({ path: '.env.local' });

const MONGODB_URI = process.env.MONGODB_URI;

async function checkTeamAPI() {
    try {
        await mongoose.connect(MONGODB_URI);
        console.log('✓ Connected to DB\n');

        const User = mongoose.connection.db.collection('users');

        // Get all users
        const allUsers = await User.find({}).toArray();
        console.log(`Total users in DB: ${allUsers.length}\n`);

        // Check project managers specifically
        const pms = allUsers.filter(u => u.role === 'project_manager');
        console.log(`Project Managers (role === 'project_manager'): ${pms.length}`);
        pms.forEach(pm => {
            console.log(`  - ${pm.username} (${pm.email}) ID: ${pm._id}`);
        });

        console.log('\nAll user roles:');
        const roleCounts = {};
        allUsers.forEach(u => {
            roleCounts[u.role] = (roleCounts[u.role] || 0) + 1;
        });
        Object.entries(roleCounts).forEach(([role, count]) => {
            console.log(`  ${role}: ${count}`);
        });

    } catch (error) {
        console.error('Error:', error);
    } finally {
        await mongoose.disconnect();
    }
}

checkTeamAPI();
