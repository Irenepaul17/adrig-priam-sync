import dbConnect, { Task, Project } from '../../lib/db';
import { createNotification } from '../../lib/notificationService';
import { notifyUser } from '../../lib/notify';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    await dbConnect();
    const { taskId, userId, scheduleReviewMeeting, meetingTime } = req.body;

    if (!taskId || !userId) {
      return res.status(400).json({ error: 'Task ID and User ID are required' });
    }

    // Find the task and populate assignee
    const task = await Task.findById(taskId)
      .populate('assignee', 'username email')
      .populate('projectId');

    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    // Mark task as completed (if completed field exists) or move to done column
    // Check if there's a "Done" or "Completed" column, or set completed flag
    const updateData = {
      completed: true,
      updatedAt: new Date()
    };

    // Optionally move to a "Done" column if it exists
    // This would require finding the Done column for the project
    const { BoardColumn } = await import('../../lib/db');
    const doneColumn = await BoardColumn.findOne({
      projectId: task.projectId,
      name: { $in: ['Done', 'Completed', 'Complete'] }
    });

    if (doneColumn) {
      updateData.columnId = doneColumn._id;
    }

    const updatedTask = await Task.findByIdAndUpdate(taskId, updateData, { new: true })
      .populate('assignee', 'username email');

    // Notify the assignee
    if (updatedTask.assignee) {
      try {
        const assigneeId = updatedTask.assignee._id.toString();
        const notification = await createNotification({
          userId: assigneeId,
          userRole: 'any',
          title: 'Task Completed',
          message: `Task "${updatedTask.title}" has been completed.`,
          type: 'task',
          taskId: updatedTask._id.toString()
        });
        notifyUser(assigneeId, 'notification', notification);
      } catch (notifErr) {
        console.error('Failed to notify assignee:', notifErr);
      }
    }

    // Notify project manager
    try {
      const project = await Project.findById(task.projectId).populate('projectManager');
      if (project && project.projectManager) {
        const pmId = project.projectManager._id.toString();
        const assigneeName = updatedTask.assignee?.username || 'the assignee';
        
        // Don't notify PM if they completed their own task
        if (pmId !== userId) {
          const pmNotification = await createNotification({
            userId: pmId,
            userRole: 'project_manager',
            title: 'Task Completed',
            message: `Task "${updatedTask.title}" has been completed by ${assigneeName}.`,
            type: 'task',
            taskId: updatedTask._id.toString()
          });
          notifyUser(pmId, 'notification', pmNotification);
        }
      }
    } catch (pmNotifErr) {
      console.error('Failed to notify project manager:', pmNotifErr);
    }

    // If a review meeting needs to be scheduled, handle that
    let meetingId = null;
    if (scheduleReviewMeeting && meetingTime) {
      // This would integrate with your meeting scheduling logic
      // For now, just return success - you can enhance this later
      console.log('Review meeting requested for task completion, time:', meetingTime);
    }

    res.status(200).json({
      success: true,
      task: updatedTask,
      meetingId: meetingId
    });

  } catch (error) {
    console.error('Error completing task:', error);
    res.status(500).json({
      error: 'Failed to complete task',
      details: error.message
    });
  }
}
