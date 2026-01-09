# Notification Quick Reference Card

## 🚀 Quick Start Testing

1. **Visit Test Page:** `http://localhost:3000/test-notifications`
2. **Check Socket:** Should show "Connected" (green)
3. **Click "Test All"** button to run comprehensive check

---

## 📋 All Notification Types

### ✅ TASK NOTIFICATIONS
| Action | Notification | How to Test |
|--------|-------------|-------------|
| Create & Assign | "New Task Assigned" | Create task in Kanban, assign to user |
| Change Priority | "Task Priority Changed" | Edit task, change priority |
| Change Due Date | "Task Due Date Changed" | Edit task, change due date |
| Due Tomorrow | "Task Due Tomorrow" | Set due date to tomorrow |
| Due in 3 Days | "Task Due in 3 Days" | Set due date to 3 days |
| Overdue | "Task Overdue" | Set due date to past |
| Reassign | "Task Assigned" / "Task Reassigned" | Change assignee |
| Move Column | "Task Moved" | Drag task to different column |
| Complete | "Task Completed" | Mark task as done |
| Delete | "Task Deleted" | Delete task |
| Comment | "New Comment on Task" | Add comment on task |
| Mention | "Mentioned in Comment" | @mention user in comment |

### ✅ MEETING NOTIFICATIONS
| Action | Notification | How to Test |
|--------|-------------|-------------|
| Schedule | "Meeting Scheduled" | Create meeting with participants |
| Update | "Meeting Updated" | Edit meeting details |
| Cancel | "Meeting Cancelled" | Delete meeting |
| 1 Hour Reminder | "Meeting Starting Soon" | Meeting in 1 hour |
| 24 Hour Reminder | "Meeting Reminder" | Meeting tomorrow |

### ✅ PROJECT NOTIFICATIONS
| Action | Notification | How to Test |
|--------|-------------|-------------|
| Create (PM) | "New Project Assigned" | Create project, assign PM |
| Create (Team) | "Added to Project" | Create project, add team members |
| Change PM | "Project Manager Assignment" | Edit project, change PM |
| Add Members | "Added to Project" | Edit project, add team members |
| Deadline Tomorrow | "Project Deadline Tomorrow" | Project due tomorrow |
| Deadline 7 Days | "Project Deadline in 7 Days" | Project due in 7 days |
| Deadline Overdue | "Project Deadline Overdue" | Project past deadline |

### ✅ CHAT NOTIFICATIONS (Already Working)
| Action | Notification | How to Test |
|--------|-------------|-------------|
| Direct Message | "New Direct Message" | Send DM to user |
| Group Message | "New Group Message" | Send message in group |

---

## 🧪 Testing Methods

### Method 1: UI Testing (Recommended)
1. Open app in **2 browser windows** (different users)
2. In Window 1: Create task/meeting/project
3. In Window 2: Watch notification appear **instantly**

### Method 2: Test Page
1. Go to `/test-notifications`
2. Click buttons to test different features
3. Watch real-time notifications appear

### Method 3: Browser Console
```javascript
// Test manual notification
const user = JSON.parse(localStorage.getItem('user'));
fetch('/api/test-notification', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ userId: user._id })
}).then(r => r.json()).then(console.log);

// Check deadline reminders
fetch('/api/deadline-reminders', { method: 'POST' })
  .then(r => r.json())
  .then(data => console.log('Reminders:', data.summary));

// View all notifications
fetch(`/api/notifications?userId=${user._id}`)
  .then(r => r.json())
  .then(notifications => {
    console.log('Total:', notifications.length);
    console.log('Unread:', notifications.filter(n => !n.read).length);
  });
```

---

## 🔍 Verification Checklist

After testing, verify:

- [ ] Socket shows "Connected" in test page
- [ ] Notifications appear without page refresh
- [ ] Notification bell shows correct unread count
- [ ] Server logs show `[NOTIF_DEBUG] Emitting REAL-TIME notification`
- [ ] Browser console shows `[NotificationBell] 🔔 Real-time notification received`
- [ ] All notification types work correctly

---

## 🐛 Quick Troubleshooting

**No notifications?**
1. Check server is running: `npm run dev`
2. Check socket connection in test page
3. Check server logs for errors
4. Verify user IDs match

**Notifications created but not received?**
1. Check socket room: Should be `user_<userId>`
2. Check browser console for connection errors
3. Verify NotificationBell component is loaded

**Need more help?**
- See `COMPLETE_NOTIFICATION_TESTING.md` for detailed guide
- Check server console for `[NOTIF_DEBUG]` logs
- Check browser console for `[NotificationBell]` logs

---

## 📊 Notification Statistics

View your notification stats:
```javascript
const user = JSON.parse(localStorage.getItem('user'));
fetch(`/api/notifications?userId=${user._id}`)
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
    console.table(stats);
  });
```

---

**Last Updated:** All notification features are implemented and ready to test! 🎉
