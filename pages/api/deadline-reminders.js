import dbConnect, { Task, Project, User } from '../../lib/db';
import { createNotification } from '../../lib/notificationService';
import { notifyUser } from '../../lib/notify';

/**
 * Check and send notifications for approaching and overdue deadlines
 * This endpoint can be called periodically (e.g., via cron job or scheduled task)
 */
export default async function handler(req, res) {
  if (req.method !== 'POST' && req.method !== 'GET') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  try {
    await dbConnect();

    const now = new Date();
    const oneDayFromNow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const threeDaysFromNow = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);

    const notifications = [];

    // Check Task Deadlines
    const tasksWithDeadlines = await Task.find({
      deleted: { $ne: true },
      dueDate: { $exists: true, $ne: null },
      assignee: { $exists: true, $ne: null }
    }).populate('assignee', 'username email');

    for (const task of tasksWithDeadlines) {
      if (!task.dueDate || !task.assignee) continue;

      const dueDate = new Date(task.dueDate);
      const assigneeId = task.assignee._id.toString();
      const daysUntilDue = Math.ceil((dueDate.getTime() - now.getTime()) / (24 * 60 * 60 * 1000));

      // Overdue tasks
      if (dueDate < now) {
        try {
          const notification = await createNotification({
            userId: assigneeId,
            userRole: 'any',
            title: 'Task Overdue',
            message: `Task "${task.title}" is overdue. Due date: ${dueDate.toLocaleDateString()}`,
            type: 'task',
            taskId: task._id.toString()
          });
          notifyUser(assigneeId, 'notification', notification);
          notifications.push({ type: 'task_overdue', taskId: task._id.toString(), userId: assigneeId });
        } catch (err) {
          console.error(`Failed to notify about overdue task ${task._id}:`, err);
        }
      }
      // Tasks due in 1 day
      else if (daysUntilDue === 1) {
        try {
          const notification = await createNotification({
            userId: assigneeId,
            userRole: 'any',
            title: 'Task Due Tomorrow',
            message: `Task "${task.title}" is due tomorrow (${dueDate.toLocaleDateString()})`,
            type: 'task',
            taskId: task._id.toString()
          });
          notifyUser(assigneeId, 'notification', notification);
          notifications.push({ type: 'task_due_tomorrow', taskId: task._id.toString(), userId: assigneeId });
        } catch (err) {
          console.error(`Failed to notify about task due tomorrow ${task._id}:`, err);
        }
      }
      // Tasks due in 3 days
      else if (daysUntilDue === 3) {
        try {
          const notification = await createNotification({
            userId: assigneeId,
            userRole: 'any',
            title: 'Task Due in 3 Days',
            message: `Task "${task.title}" is due in 3 days (${dueDate.toLocaleDateString()})`,
            type: 'task',
            taskId: task._id.toString()
          });
          notifyUser(assigneeId, 'notification', notification);
          notifications.push({ type: 'task_due_soon', taskId: task._id.toString(), userId: assigneeId });
        } catch (err) {
          console.error(`Failed to notify about task due soon ${task._id}:`, err);
        }
      }
    }

    // Check Project Deadlines
    const projectsWithDeadlines = await Project.find({
      deadline: { $exists: true, $ne: null }
    }).populate('projectManager', 'username email').populate('teamMembers', 'username email');

    for (const project of projectsWithDeadlines) {
      if (!project.deadline) continue;

      const deadline = new Date(project.deadline);
      const daysUntilDeadline = Math.ceil((deadline.getTime() - now.getTime()) / (24 * 60 * 60 * 1000));
      const recipients = [];

      // Add project manager
      if (project.projectManager) {
        recipients.push({
          id: project.projectManager._id.toString(),
          role: 'Project Manager'
        });
      }

      // Add team members
      if (project.teamMembers && project.teamMembers.length > 0) {
        project.teamMembers.forEach(member => {
          const memberId = member._id.toString();
          // Don't duplicate if PM is also a team member
          if (!recipients.find(r => r.id === memberId)) {
            recipients.push({
              id: memberId,
              role: 'Team Member'
            });
          }
        });
      }

      // Overdue projects
      if (deadline < now) {
        for (const recipient of recipients) {
          try {
            const notification = await createNotification({
              userId: recipient.id,
              userRole: 'any',
              title: 'Project Deadline Overdue',
              message: `Project "${project.title}" deadline has passed. Deadline: ${deadline.toLocaleDateString()}`,
              type: 'project',
              projectId: project._id.toString()
            });
            notifyUser(recipient.id, 'notification', notification);
            notifications.push({ 
              type: 'project_overdue', 
              projectId: project._id.toString(), 
              userId: recipient.id 
            });
          } catch (err) {
            console.error(`Failed to notify about overdue project ${project._id}:`, err);
          }
        }
      }
      // Projects due in 1 day
      else if (daysUntilDeadline === 1) {
        for (const recipient of recipients) {
          try {
            const notification = await createNotification({
              userId: recipient.id,
              userRole: 'any',
              title: 'Project Deadline Tomorrow',
              message: `Project "${project.title}" deadline is tomorrow (${deadline.toLocaleDateString()})`,
              type: 'project',
              projectId: project._id.toString()
            });
            notifyUser(recipient.id, 'notification', notification);
            notifications.push({ 
              type: 'project_due_tomorrow', 
              projectId: project._id.toString(), 
              userId: recipient.id 
            });
          } catch (err) {
            console.error(`Failed to notify about project due tomorrow ${project._id}:`, err);
          }
        }
      }
      // Projects due in 7 days
      else if (daysUntilDeadline === 7) {
        for (const recipient of recipients) {
          try {
            const notification = await createNotification({
              userId: recipient.id,
              userRole: 'any',
              title: 'Project Deadline in 7 Days',
              message: `Project "${project.title}" deadline is in 7 days (${deadline.toLocaleDateString()})`,
              type: 'project',
              projectId: project._id.toString()
            });
            notifyUser(recipient.id, 'notification', notification);
            notifications.push({ 
              type: 'project_due_soon', 
              projectId: project._id.toString(), 
              userId: recipient.id 
            });
          } catch (err) {
            console.error(`Failed to notify about project due soon ${project._id}:`, err);
          }
        }
      }
    }

    // Check Meeting Reminders (upcoming meetings in next hour and next day)
    const { Meeting } = await import('../../lib/db');
    const oneHourFromNow = new Date(now.getTime() + 60 * 60 * 1000);
    const oneDayFromNowMeeting = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    const upcomingMeetings = await Meeting.find({
      timestamp: {
        $gte: now.getTime(),
        $lte: oneDayFromNowMeeting.getTime()
      },
      participants: { $exists: true, $ne: [] }
    }).lean();

    for (const meeting of upcomingMeetings) {
      if (!meeting.participants || meeting.participants.length === 0) continue;

      const meetingTime = new Date(meeting.timestamp);
      const hoursUntilMeeting = (meetingTime.getTime() - now.getTime()) / (60 * 60 * 1000);
      const daysUntilMeeting = Math.floor(hoursUntilMeeting / 24);

      // Meeting starting in 1 hour
      if (hoursUntilMeeting <= 1 && hoursUntilMeeting > 0) {
        for (const participantId of meeting.participants) {
          try {
            const notification = await createNotification({
              userId: participantId,
              userRole: 'any',
              title: 'Meeting Starting Soon',
              message: `Meeting "${meeting.title}" starts in less than 1 hour (${meetingTime.toLocaleString()})`,
              type: 'meeting',
              meetingId: meeting._id.toString()
            });
            notifyUser(participantId, 'notification', notification);
            notifications.push({ 
              type: 'meeting_reminder_1h', 
              meetingId: meeting._id.toString(), 
              userId: participantId 
            });
          } catch (err) {
            console.error(`Failed to notify about meeting reminder ${meeting._id}:`, err);
          }
        }
      }
      // Meeting in 24 hours
      else if (daysUntilMeeting === 1 || (hoursUntilMeeting <= 24 && hoursUntilMeeting > 23)) {
        for (const participantId of meeting.participants) {
          try {
            const notification = await createNotification({
              userId: participantId,
              userRole: 'any',
              title: 'Meeting Reminder',
              message: `Reminder: Meeting "${meeting.title}" is tomorrow at ${meetingTime.toLocaleTimeString()}`,
              type: 'meeting',
              meetingId: meeting._id.toString()
            });
            notifyUser(participantId, 'notification', notification);
            notifications.push({ 
              type: 'meeting_reminder_24h', 
              meetingId: meeting._id.toString(), 
              userId: participantId 
            });
          } catch (err) {
            console.error(`Failed to notify about meeting reminder ${meeting._id}:`, err);
          }
        }
      }
    }

    res.status(200).json({
      success: true,
      message: `Processed deadline reminders. Sent ${notifications.length} notifications.`,
      notifications: notifications,
      summary: {
        taskOverdue: notifications.filter(n => n.type === 'task_overdue').length,
        taskDueTomorrow: notifications.filter(n => n.type === 'task_due_tomorrow').length,
        taskDueSoon: notifications.filter(n => n.type === 'task_due_soon').length,
        projectOverdue: notifications.filter(n => n.type === 'project_overdue').length,
        projectDueTomorrow: notifications.filter(n => n.type === 'project_due_tomorrow').length,
        projectDueSoon: notifications.filter(n => n.type === 'project_due_soon').length,
        meetingReminder1h: notifications.filter(n => n.type === 'meeting_reminder_1h').length,
        meetingReminder24h: notifications.filter(n => n.type === 'meeting_reminder_24h').length
      }
    });
  } catch (error) {
    console.error('Error processing deadline reminders:', error);
    res.status(500).json({
      error: 'Failed to process deadline reminders',
      details: error.message
    });
  }
}
