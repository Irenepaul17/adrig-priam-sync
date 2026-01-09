# Complete Notification Testing Guide

This guide shows you how to test **ALL** notification features step-by-step.

## Prerequisites

1. **Make sure your server is running:**
   ```bash
   npm run dev
   ```
   You should see: `> Ready on http://localhost:3000`

2. **Open browser console (F12)** to see logs

3. **Have at least 2 user accounts** ready (or open 2 browser windows with different users)

---

## 📋 TASK/KANBAN BOARD NOTIFICATIONS

### Test 1: Create Task with Assignment
**Steps:**
1. Go to any project's Kanban board (e.g., `/projectmanagerdashboard/projects/board`)
2. Click "Create Task" or add a new task
3. Fill in:
   - Title: "Test Task Notification"
   - Assign to: Select a user (not yourself)
   - Priority: High
   - Due Date: Tomorrow
4. Click "Create" or "Save"

**✅ Expected Result:**
- Assigned user should receive: **"New Task Assigned"** notification
- Check browser console for: `[NOTIF_DEBUG] Emitting REAL-TIME notification`
- Notification appears in NotificationBell without page refresh

**Check Server Logs:**
```
[NOTIF_DEBUG] Emitting REAL-TIME notification to room: user_<assignee-id>
Notification sent to Task Assignee <assignee-id>
```

---

### Test 2: Update Task Priority
**Steps:**
1. Open the task you just created
2. Change the priority (e.g., from High to Urgent)
3. Save the task

**✅ Expected Result:**
- Assigned user receives: **"Task Priority Changed"** notification

---

### Test 3: Change Task Due Date
**Steps:**
1. Edit the same task
2. Change due date to:
   - **Tomorrow** → Should get "Task Due Tomorrow" notification
   - **3 days from now** → Should get "Task Due in 3 Days" notification
   - **Past date** → Should get "Task Overdue" notification
3. Save

**✅ Expected Result:**
- Immediate deadline warning notification based on the date

---

### Test 4: Reassign Task
**Steps:**
1. Edit the task
2. Change the assignee to a different user
3. Save

**✅ Expected Result:**
- **New assignee** gets: **"Task Assigned"** notification
- **Old assignee** gets: **"Task Reassigned"** notification

---

### Test 5: Move Task Between Columns
**Steps:**
1. Drag and drop a task to a different column (e.g., from "To Do" to "In Progress")
2. Or edit task and change the status/column

**✅ Expected Result:**
- Assigned user receives: **"Task Moved"** notification

---

### Test 6: Complete Task
**Steps:**
1. Open a task
2. Mark it as completed (or move to "Done" column)
3. Or use the completion modal if available

**✅ Expected Result:**
- **Assignee** gets: **"Task Completed"** notification
- **Project Manager** gets: **"Task Completed"** notification (if different from assignee)

---

### Test 7: Delete Task
**Steps:**
1. Open a task
2. Delete it (soft delete)
3. Confirm deletion

**✅ Expected Result:**
- Assigned user receives: **"Task Deleted"** notification

---

### Test 8: Add Comment on Task
**Steps:**
1. Open a task
2. Add a comment (e.g., "This needs review")
3. Save comment

**✅ Expected Result:**
- **Task assignee** receives: **"New Comment on Task"** notification
- Notification shows: `"[Your Name] commented on "[Task Title]": This needs review"`

---

### Test 9: Mention User in Comment
**Steps:**
1. Open a task
2. Add a comment and mention another user (use @username if available, or check the comment system)
3. Save

**✅ Expected Result:**
- **Mentioned user** receives: **"Mentioned in Comment"** notification

---

## 📅 MEETING NOTIFICATIONS

### Test 10: Schedule a Meeting
**Steps:**
1. Go to Calendar or Meeting scheduling page
2. Create a new meeting:
   - Title: "Test Meeting Notification"
   - Date: Tomorrow
   - Time: 2:00 PM
   - Add participants (select multiple users)
3. Save/Create meeting

**✅ Expected Result:**
- **All participants** receive: **"Meeting Scheduled"** notification
- Notification shows: `"Meeting scheduled: Test Meeting Notification on [date] at [time]"`

**Check Server Logs:**
```
🔔 Creating in-app notifications for: [participant-ids]
✅ Notification created for: <user-id>
[NOTIF_DEBUG] Emitting REAL-TIME notification to room: user_<user-id>
```

---

### Test 11: Update Meeting
**Steps:**
1. Open an existing meeting
2. Edit the meeting:
   - Change date/time
   - Change title
   - Add/remove participants
3. Save changes

**✅ Expected Result:**
- **All participants** receive: **"Meeting Updated"** notification
- Shows new date/time information

**API Method:**
You can also test via API:
```javascript
fetch('/api/meetings', {
  method: 'PUT',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    id: '<meeting-id>',
    title: 'Updated Meeting Title',
    date: '2024-12-25',
    time: '15:00'
  })
})
```

---

### Test 12: Cancel Meeting
**Steps:**
1. Open an existing meeting
2. Delete/Cancel the meeting
3. Confirm deletion

**✅ Expected Result:**
- **All participants** receive: **"Meeting Cancelled"** notification

**API Method:**
```javascript
fetch('/api/meetings?id=<meeting-id>', {
  method: 'DELETE'
})
```

---

### Test 13: Meeting Reminders (Automatic)
**Steps:**
1. Create a meeting scheduled for:
   - **1 hour from now** → Should get "Meeting Starting Soon" reminder
   - **24 hours from now** → Should get "Meeting Reminder" notification
2. Wait or manually trigger the reminder endpoint

**Manual Trigger:**
```javascript
// In browser console or via API
fetch('/api/deadline-reminders', { method: 'POST' })
  .then(r => r.json())
  .then(console.log)
```

**✅ Expected Result:**
- Participants receive reminder notifications based on timing

---

## 🏗️ PROJECT NOTIFICATIONS

### Test 14: Create Project
**Steps:**
1. Go to Projects page (e.g., `/admindashboard/projects/create`)
2. Create a new project:
   - Title: "Test Project Notifications"
   - Select Project Manager
   - Add Team Members
3. Save/Create project

**✅ Expected Result:**
- **Project Manager** receives: **"New Project Assigned"** notification
- **All Team Members** receive: **"Added to Project"** notification

**Check Server Logs:**
```
[PROJECT_NOTIF] Creating notification for PM: <pm-id>
[PROJECT_NOTIF] ✅ Notification sent to Project Manager <pm-id>
[PROJECT_NOTIF] Creating notification for team member: <member-id>
[PROJECT_NOTIF] ✅ Notification sent to Team Member <member-id>
```

---

### Test 15: Update Project - Change PM
**Steps:**
1. Open an existing project
2. Edit project
3. Change the Project Manager to a different user
4. Save

**✅ Expected Result:**
- **New PM** receives: **"Project Manager Assignment"** notification

---

### Test 16: Update Project - Add Team Members
**Steps:**
1. Open an existing project
2. Edit project
3. Add new team members
4. Save

**✅ Expected Result:**
- **New team members** receive: **"Added to Project"** notification

---

### Test 17: Project Deadline Reminders
**Steps:**
1. Create or edit a project with deadline:
   - **Tomorrow** → Should get "Project Deadline Tomorrow"
   - **7 days from now** → Should get "Project Deadline in 7 Days"
   - **Past date** → Should get "Project Deadline Overdue"
2. Trigger deadline check:

```javascript
fetch('/api/deadline-reminders', { method: 'POST' })
  .then(r => r.json())
  .then(data => {
    console.log('Deadline reminders:', data);
    console.log('Project overdue:', data.summary.projectOverdue);
    console.log('Project due tomorrow:', data.summary.projectDueTomorrow);
  })
```

**✅ Expected Result:**
- Project Manager and Team Members receive deadline notifications

---

## ⏰ DEADLINE REMINDERS (AUTOMATED)

### Test 18: Task Deadline Reminders
**Steps:**
1. Create tasks with different due dates:
   - Task due **tomorrow**
   - Task due in **3 days**
   - Task that's **overdue**
2. Run deadline reminder check:

```javascript
fetch('/api/deadline-reminders', { method: 'POST' })
  .then(r => r.json())
  .then(data => {
    console.log('Task reminders:', data.summary);
    // Should show:
    // - taskOverdue: X
    // - taskDueTomorrow: X
    // - taskDueSoon: X
  })
```

**✅ Expected Result:**
- Users receive notifications for:
  - Overdue tasks
  - Tasks due tomorrow
  - Tasks due in 3 days

---

## 💬 CHAT NOTIFICATIONS (Already Working)

### Test 19: Direct Message
**Steps:**
1. Go to Messages/Chat
2. Send a direct message to another user
3. (Should already be working)

**✅ Expected Result:**
- Recipient receives: **"New Direct Message"** notification

---

### Test 20: Group Message
**Steps:**
1. Go to a group chat
2. Send a message
3. (Should already be working)

**✅ Expected Result:**
- All group members (except sender) receive: **"New Group Message"** notification

---

## 🧪 QUICK TEST SCRIPT

Run this in your browser console to test all notification types at once:

```javascript
async function testAllNotifications() {
  const user = JSON.parse(localStorage.getItem('user'));
  const userId = user._id;
  
  console.log('🧪 Testing All Notifications for user:', userId);
  
  // 1. Test manual notification
  console.log('\n1️⃣ Testing manual notification...');
  const manualTest = await fetch('/api/test-notification', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId })
  }).then(r => r.json());
  console.log('Manual test result:', manualTest);
  
  // 2. Check deadline reminders
  console.log('\n2️⃣ Testing deadline reminders...');
  const deadlineTest = await fetch('/api/deadline-reminders', {
    method: 'POST'
  }).then(r => r.json());
  console.log('Deadline reminders:', deadlineTest.summary);
  
  // 3. Check existing notifications
  console.log('\n3️⃣ Fetching all notifications...');
  const notifications = await fetch(`/api/notifications?userId=${userId}`)
    .then(r => r.json());
  console.log(`Total notifications: ${notifications.length}`);
  console.log(`Unread: ${notifications.filter(n => !n.read).length}`);
  
  // Group by type
  const byType = notifications.reduce((acc, n) => {
    const type = n.type || 'unknown';
    acc[type] = (acc[type] || 0) + 1;
    return acc;
  }, {});
  console.log('Notifications by type:', byType);
  
  return {
    manualTest,
    deadlineTest,
    notifications: {
      total: notifications.length,
      unread: notifications.filter(n => !n.read).length,
      byType
    }
  };
}

// Run it
testAllNotifications().then(console.log);
```

---

## 🔍 VERIFICATION CHECKLIST

After testing, verify:

- [ ] **Socket Connection**: Browser console shows `[NotificationBell] ✅ Socket connected`
- [ ] **Server Logs**: Server shows `[NOTIF_DEBUG] Socket connected` and `[NOTIF_DEBUG] Emitting REAL-TIME notification`
- [ ] **Real-time Delivery**: Notifications appear without page refresh
- [ ] **Database Storage**: Notifications are saved (check `/api/notifications?userId=<id>`)
- [ ] **Notification Bell**: Unread count updates correctly
- [ ] **All Types Work**: Task, Meeting, Project, Comment notifications all function

---

## 🐛 TROUBLESHOOTING

### Notifications not appearing?

1. **Check Server is Running:**
   ```bash
   # Should see: > Ready on http://localhost:3000
   npm run dev
   ```

2. **Check Socket Connection:**
   - Browser console: Look for `[NotificationBell] ✅ Socket connected`
   - Server console: Look for `[NOTIF_DEBUG] Socket connected`

3. **Check User ID Match:**
   ```javascript
   // In browser console
   const user = JSON.parse(localStorage.getItem('user'));
   console.log('Your user ID:', user._id);
   // Make sure this matches the ID in notifications
   ```

4. **Check Server Logs:**
   - Look for `[PROJECT_NOTIF]`, `[NOTIF_DEBUG]` messages
   - Check if `global.io` is available

5. **Test Manual Notification:**
   ```javascript
   const user = JSON.parse(localStorage.getItem('user'));
   fetch('/api/test-notification', {
     method: 'POST',
     headers: { 'Content-Type': 'application/json' },
     body: JSON.stringify({ userId: user._id })
   }).then(r => r.json()).then(console.log);
   ```

---

## 📊 MONITORING NOTIFICATIONS

### View All Notifications for a User:
```javascript
const userId = '695fd23deb081c4e657484b4'; // Your user ID
fetch(`/api/notifications?userId=${userId}`)
  .then(r => r.json())
  .then(notifications => {
    console.table(notifications.map(n => ({
      title: n.type,
      message: n.message.substring(0, 50),
      read: n.read,
      timestamp: new Date(n.timestamp).toLocaleString()
    })));
  });
```

### Check Notification Statistics:
```javascript
const userId = '695fd23deb081c4e657484b4';
fetch(`/api/notifications?userId=${userId}`)
  .then(r => r.json())
  .then(notifications => {
    const stats = {
      total: notifications.length,
      unread: notifications.filter(n => !n.read).length,
      byType: notifications.reduce((acc, n) => {
        acc[n.type] = (acc[n.type] || 0) + 1;
        return acc;
      }, {})
    };
    console.log('Notification Statistics:', stats);
  });
```

---

## ✅ SUCCESS CRITERIA

All notifications are working if:
1. ✅ Notifications appear in real-time (no refresh needed)
2. ✅ Notification bell shows correct unread count
3. ✅ All notification types trigger correctly
4. ✅ Server logs show successful emission
5. ✅ Browser console shows socket connection
6. ✅ Notifications are saved to database
7. ✅ Multiple users can receive notifications simultaneously

---

**Need Help?** Check the server console and browser console logs for detailed debugging information!
