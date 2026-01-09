# Notification Testing Guide

This guide shows you how to test and verify that all notifications are working correctly.

## Quick Testing Methods

### 1. **Test via Browser Console**

Open your browser's Developer Console (F12) and check for:
- Socket connection logs: `[NOTIF_DEBUG] Socket connected`
- Notification logs: `[NOTIF_DEBUG] Emitting REAL-TIME notification to room: user_XXX`
- NotificationBell logs: `[NotificationBell] Fetched X notifications`

### 2. **Test via UI Actions**

#### **Task Notifications:**
1. **Create a Task:**
   - Go to any project board
   - Create a new task and assign it to a user
   - ✅ **Expected:** User should receive "New Task Assigned" notification

2. **Update Task:**
   - Change task priority
   - ✅ **Expected:** "Task Priority Changed" notification
   - Change due date to tomorrow
   - ✅ **Expected:** "Task Due Tomorrow" notification
   - Move task to different column
   - ✅ **Expected:** "Task Moved" notification
   - Reassign task to another user
   - ✅ **Expected:** Both old and new assignees get notifications

3. **Complete Task:**
   - Mark task as completed
   - ✅ **Expected:** Assignee gets "Task Completed", PM gets notification

4. **Delete Task:**
   - Delete a task
   - ✅ **Expected:** Assignee gets "Task Deleted" notification

5. **Add Comment:**
   - Add a comment on a task
   - ✅ **Expected:** Task assignee gets "New Comment on Task" notification
   - Mention someone in comment
   - ✅ **Expected:** Mentioned user gets "Mentioned in Comment" notification

#### **Meeting Notifications:**
1. **Schedule Meeting:**
   - Create a new meeting with participants
   - ✅ **Expected:** All participants get "Meeting Scheduled" notification

2. **Update Meeting:**
   - Edit meeting details (date/time)
   - ✅ **Expected:** All participants get "Meeting Updated" notification

3. **Cancel Meeting:**
   - Delete a meeting
   - ✅ **Expected:** All participants get "Meeting Cancelled" notification

#### **Project Notifications:**
1. **Create Project:**
   - Create a new project with PM and team members
   - ✅ **Expected:** PM gets "New Project Assigned", team members get "Added to Project"

2. **Update Project:**
   - Change project manager
   - ✅ **Expected:** New PM gets "Project Manager Assignment" notification
   - Add team members
   - ✅ **Expected:** New members get "Added to Project" notification

### 3. **Test Deadline Reminders Endpoint**

Call the deadline reminders API to check for approaching deadlines:

```bash
# Using curl
curl -X POST http://localhost:3000/api/deadline-reminders

# Or using fetch in browser console
fetch('/api/deadline-reminders', { method: 'POST' })
  .then(r => r.json())
  .then(console.log)
```

✅ **Expected:** Returns summary of notifications sent for:
- Overdue tasks
- Tasks due tomorrow/in 3 days
- Overdue projects
- Projects due tomorrow/in 7 days
- Meetings starting in 1 hour/24 hours

### 4. **Check Database Directly**

You can check notifications in MongoDB:

```javascript
// In MongoDB shell or Compass
db.notifications.find().sort({ createdAt: -1 }).limit(10)

// Check for specific user
db.notifications.find({ recipient: ObjectId("USER_ID_HERE") }).sort({ createdAt: -1 })
```

### 5. **Check Socket Connection**

In browser console, verify socket is connected:

```javascript
// Check if socket.io is loaded
console.log(window.io)

// If you have access to the socket instance in NotificationBell
// Check the Network tab → WS (WebSocket) → Should see connection to socket.io
```

### 6. **Test Real-time Delivery**

1. Open two browser windows/tabs
2. Log in as different users in each
3. In Window 1: Create a task and assign to user in Window 2
4. ✅ **Expected:** Window 2 should immediately show notification (no page refresh needed)

### 7. **Check Notification Bell Component**

The NotificationBell component should:
- Show unread count badge
- Display notifications in dropdown
- Update in real-time when new notifications arrive
- Allow marking notifications as read

## Debugging Tips

### If notifications aren't appearing:

1. **Check Socket Connection:**
   - Look for `[NOTIF_DEBUG]` logs in server console
   - Verify `global.io` exists in server.js

2. **Check User ID:**
   - Verify user ID is correctly stored in localStorage
   - Check browser console for: `[NotificationBell] Fetching notifications for userId: XXX`

3. **Check API Response:**
   - Open Network tab → Check `/api/notifications?userId=XXX`
   - Should return array of notifications

4. **Check Database:**
   - Verify notifications are being saved
   - Check `sourceType` field matches: 'task', 'meeting', 'project', 'chat'

5. **Check Notification Service:**
   - Look for errors in server logs
   - Verify `createNotification` is being called
   - Check `notifyUser` is emitting to correct room: `user_${userId}`

## Manual Test Script

You can also create a test script to verify notifications:

```javascript
// Test script (run in browser console after logging in)
async function testNotifications() {
  const user = JSON.parse(localStorage.getItem('user'));
  const userId = user._id;
  
  console.log('Testing notifications for user:', userId);
  
  // 1. Check existing notifications
  const response = await fetch(`/api/notifications?userId=${userId}`);
  const notifications = await response.json();
  console.log('Current notifications:', notifications);
  console.log('Unread count:', notifications.filter(n => !n.read).length);
  
  // 2. Test deadline reminders
  const reminderResponse = await fetch('/api/deadline-reminders', { method: 'POST' });
  const reminders = await reminderResponse.json();
  console.log('Deadline reminders result:', reminders);
  
  return { notifications, reminders };
}

// Run it
testNotifications();
```

## Expected Notification Types

When testing, you should see these notification types:

- **Task:** `New Task Assigned`, `Task Assigned`, `Task Moved`, `Task Priority Changed`, `Task Due Date Changed`, `Task Completed`, `Task Reopened`, `Task Deleted`, `Task Overdue`, `Task Due Tomorrow`, `Task Due in 3 Days`, `New Comment on Task`, `Mentioned in Comment`
- **Meeting:** `Meeting Scheduled`, `Meeting Updated`, `Meeting Cancelled`, `Meeting Starting Soon`, `Meeting Reminder`
- **Project:** `New Project Assigned`, `Added to Project`, `Project Manager Assignment`, `Project Deadline Tomorrow`, `Project Deadline in 7 Days`, `Project Deadline Overdue`
- **Chat:** `New Direct Message`, `New Group Message` (already implemented)

## Scheduling Deadline Reminders

To automatically check deadlines, set up a cron job or scheduled task:

```bash
# Example cron job (runs every hour)
0 * * * * curl -X POST http://localhost:3000/api/deadline-reminders
```

Or use a Node.js scheduler like `node-cron`:

```javascript
const cron = require('node-cron');
const fetch = require('node-fetch');

// Run every hour
cron.schedule('0 * * * *', async () => {
  await fetch('http://localhost:3000/api/deadline-reminders', { method: 'POST' });
});
```
