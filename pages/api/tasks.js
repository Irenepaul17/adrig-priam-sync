import dbConnect, { Task, BoardColumn } from '../../lib/db';
import { createNotification } from '../../lib/notificationService';
import { notifyUser } from '../../lib/notify';

export default async function handler(req, res) {
  await dbConnect();

  if (req.method === 'GET') {
    try {
      const { projectId, deleted } = req.query;

      if (!projectId) {
        return res.status(400).json({ error: 'Project ID is required' });
      }

      const filter = { projectId };
      if (deleted === 'true') {
        filter.deleted = true;
      } else {
        filter.deleted = { $ne: true };
      }

      // Ensure all tasks have subtasks field (migration)
      await Task.updateMany(
        { subtasks: { $exists: false } },
        { $set: { subtasks: [] } }
      );

      const tasks = await Task.find(filter)
        .populate('assignee', 'username email')
        .sort({ order: 1 })
        .lean();

      // Ensure subtasks field exists for all tasks
      const tasksWithSubtasks = tasks.map(task => ({
        ...task,
        subtasks: task.subtasks || []
      }));

      console.log('Fetched tasks with subtasks:', tasksWithSubtasks.map(t => ({ id: t._id, title: t.title, subtasks: t.subtasks })));

      res.status(200).json(tasksWithSubtasks);
    } catch (error) {
      console.error('Error fetching tasks:', error);
      res.status(500).json({ error: 'Failed to fetch tasks' });
    }
  } else if (req.method === 'POST') {
    try {
      const { projectId, columnId, title, description, assignee, priority, dueDate, tags, subtasks, createdBy, attachments } = req.body;

      // Get the highest order number in the column
      const lastTask = await Task.findOne({ columnId }).sort({ order: -1 });
      const order = lastTask ? lastTask.order + 1 : 0;

      console.log('=== TASK CREATION DEBUG ===');
      console.log('Full request body:', JSON.stringify(req.body, null, 2));
      console.log('Received subtasks:', JSON.stringify(subtasks, null, 2));
      console.log('Received attachments:', JSON.stringify(attachments, null, 2));
      console.log('Subtasks type:', typeof subtasks);
      console.log('Subtasks is array:', Array.isArray(subtasks));

      const taskData = {
        projectId,
        columnId,
        title,
        description: description || '',
        assignee: assignee || null,
        priority: priority || 'Medium',
        dueDate: dueDate || null,
        tags: tags || [],
        subtasks: subtasks || [],
        attachments: attachments || [],
        order,
        createdBy
      };

      console.log('Task data subtasks:', JSON.stringify(taskData.subtasks, null, 2));

      const newTask = new Task(taskData);
      console.log('Mongoose task subtasks before save:', JSON.stringify(newTask.subtasks, null, 2));
      console.log('Mongoose task toObject:', JSON.stringify(newTask.toObject(), null, 2));

      const savedTask = await newTask.save();
      console.log('Saved task subtasks:', JSON.stringify(savedTask.subtasks, null, 2));
      console.log('Saved task full object:', JSON.stringify(savedTask.toObject(), null, 2));
      const populatedTask = await Task.findById(savedTask._id)
        .populate('assignee', 'username email');

      console.log('Populated task subtasks:', populatedTask.subtasks);
      console.log('Populated task subtasks:', populatedTask.subtasks);

      // Notify Assignee
      if (populatedTask.assignee) {
        try {
          const assigneeId = populatedTask.assignee._id.toString();
          const notification = await createNotification({
            userId: assigneeId,
            userRole: 'any', // Task assignment is generic
            title: 'New Task Assigned',
            message: `You have been assigned to task: ${populatedTask.title}`,
            type: 'task',
            taskId: populatedTask._id.toString()
          });

          notifyUser(assigneeId, 'notification', notification);
          console.log(`Notification sent to Task Assignee ${assigneeId}`);
        } catch (notifError) {
          console.error('Failed to notify Task Assignee:', notifError);
        }
      }

      res.status(201).json(populatedTask);
    } catch (error) {
      console.error('Error creating task:', error);
      res.status(500).json({ error: 'Failed to create task' });
    }
  } else if (req.method === 'PUT') {
    try {
      const { id, taskId, title, description, assignee, priority, dueDate, tags, subtasks, columnId, attachments } = req.body;
      const targetId = taskId || id;

      console.log('PUT request body:', JSON.stringify(req.body, null, 2));
      console.log('Request keys:', Object.keys(req.body));
      console.log('Target ID:', targetId);

      if (!targetId) {
        return res.status(400).json({ error: 'Task ID is required' });
      }

      // If this is a drag-and-drop move (only taskId and columnId provided)
      if (columnId && !title && !description && !priority && !dueDate && !tags && !subtasks && !attachments) {
        console.log('Detected drag-and-drop move, preserving all data');
        const lastTask = await Task.findOne({ columnId }).sort({ order: -1 });
        const updateData = {
          columnId,
          order: lastTask ? lastTask.order + 1 : 0,
          updatedAt: new Date()
        };

        const updatedTask = await Task.findByIdAndUpdate(targetId, updateData, { new: true })
          .populate('assignee', 'username email');

        if (!updatedTask) {
          return res.status(404).json({ error: 'Task not found' });
        }

        console.log('Drag-and-drop update successful, preserved data:', {
          tags: updatedTask.tags,
          subtasks: updatedTask.subtasks,
          attachments: updatedTask.attachments
        });

        res.status(200).json(updatedTask);
      } else {
        console.log('Full task update detected');
        console.log('Received data:', { title, description, assignee, priority, dueDate, tags, subtasks, attachments });
        console.log('Subtasks received:', JSON.stringify(subtasks, null, 2));
        console.log('Subtasks type:', typeof subtasks);
        console.log('Subtasks is array:', Array.isArray(subtasks));

        // Validate required fields
        if (!title || title.trim() === '') {
          return res.status(400).json({ error: 'Task title is required' });
        }

        // Full task update - only update fields that are provided
        const updateData = {
          updatedAt: new Date()
        };

        if (title !== undefined) updateData.title = title;
        if (description !== undefined) updateData.description = description;
        if (assignee !== undefined) updateData.assignee = assignee || null;
        if (priority !== undefined) updateData.priority = priority;
        if (dueDate !== undefined) updateData.dueDate = dueDate || null;
        if (tags !== undefined) updateData.tags = tags;
        if (subtasks !== undefined) {
          console.log('Setting subtasks in updateData:', JSON.stringify(subtasks, null, 2));
          updateData.subtasks = subtasks;
        } else {
          console.log('Subtasks is undefined, not updating subtasks field');
        }
        if (attachments !== undefined) updateData.attachments = attachments;

        console.log('Update data being sent to DB:', JSON.stringify(updateData, null, 2));
        console.log('Subtasks in updateData:', JSON.stringify(updateData.subtasks, null, 2));

        // If moving to different column, update order
        if (columnId) {
          const lastTask = await Task.findOne({ columnId }).sort({ order: -1 });
          updateData.columnId = columnId;
          updateData.order = lastTask ? lastTask.order + 1 : 0;
        }

        const taskBefore = await Task.findById(targetId);
        if (!taskBefore) {
          return res.status(404).json({ error: 'Task not found' });
        }

        const updatedTask = await Task.findByIdAndUpdate(targetId, updateData, { new: true })
          .populate('assignee', 'username email');

        console.log('Updated task subtasks:', updatedTask?.subtasks);

        if (!updatedTask) {
          console.log('Task not found with ID:', targetId);
          return res.status(404).json({ error: 'Task not found' });
        }

        // --- Notification Logic ---
        try {
          const { createNotification } = await import('../../lib/notificationService');
          const { notifyUser } = await import('../../lib/notify');

          if (updatedTask.assignee) {
            const assigneeId = updatedTask.assignee._id.toString();
            const oldAssigneeId = taskBefore.assignee?.toString();
            const oldPriority = taskBefore.priority;
            const oldDueDate = taskBefore.dueDate ? new Date(taskBefore.dueDate).getTime() : null;
            const newDueDate = updatedTask.dueDate ? new Date(updatedTask.dueDate).getTime() : null;

            // Task assignment change
            if (assigneeId !== oldAssigneeId) {
              const notification = await createNotification({
                userId: assigneeId,
                userRole: 'any',
                title: 'Task Assigned',
                message: `You have been assigned to task: "${updatedTask.title}"`,
                type: 'task',
                taskId: updatedTask._id.toString()
              });
              notifyUser(assigneeId, 'notification', notification);
              
              // Notify old assignee if exists
              if (oldAssigneeId) {
                const oldNotif = await createNotification({
                  userId: oldAssigneeId,
                  userRole: 'any',
                  title: 'Task Reassigned',
                  message: `Task "${updatedTask.title}" has been reassigned.`,
                  type: 'task',
                  taskId: updatedTask._id.toString()
                });
                notifyUser(oldAssigneeId, 'notification', oldNotif);
              }
            } 
            // Task moved between columns
            else if (columnId && columnId !== 'same' && columnId !== taskBefore.columnId?.toString()) {
              const notification = await createNotification({
                userId: assigneeId,
                userRole: 'any',
                title: 'Task Moved',
                message: `Task "${updatedTask.title}" was moved to a new column.`,
                type: 'task',
                taskId: updatedTask._id.toString()
              });
              notifyUser(assigneeId, 'notification', notification);
            }
            // Priority change
            else if (priority && priority !== oldPriority) {
              const notification = await createNotification({
                userId: assigneeId,
                userRole: 'any',
                title: 'Task Priority Changed',
                message: `Task "${updatedTask.title}" priority changed to ${priority}.`,
                type: 'task',
                taskId: updatedTask._id.toString()
              });
              notifyUser(assigneeId, 'notification', notification);
            }
            // Due date changed
            else if (dueDate !== undefined && oldDueDate !== newDueDate) {
              const dateMsg = newDueDate ? 
                `Task "${updatedTask.title}" due date changed to ${new Date(updatedTask.dueDate).toLocaleDateString()}.` :
                `Task "${updatedTask.title}" due date removed.`;
              
              const notification = await createNotification({
                userId: assigneeId,
                userRole: 'any',
                title: 'Task Due Date Changed',
                message: dateMsg,
                type: 'task',
                taskId: updatedTask._id.toString()
              });
              notifyUser(assigneeId, 'notification', notification);
            }
            // Task completion status (check if completed field exists in schema)
            else if (updatedTask.completed !== undefined && updatedTask.completed !== taskBefore.completed) {
              const notification = await createNotification({
                userId: assigneeId,
                userRole: 'any',
                title: updatedTask.completed ? 'Task Completed' : 'Task Reopened',
                message: `Task "${updatedTask.title}" has been ${updatedTask.completed ? 'completed' : 'reopened'}.`,
                type: 'task',
                taskId: updatedTask._id.toString()
              });
              notifyUser(assigneeId, 'notification', notification);

              // Also notify project manager if task is completed
              if (updatedTask.completed) {
                try {
                  const { Project } = await import('../../lib/db');
                  const project = await Project.findById(updatedTask.projectId).populate('projectManager');
                  if (project && project.projectManager && project.projectManager._id.toString() !== assigneeId) {
                    const pmId = project.projectManager._id.toString();
                    const pmNotification = await createNotification({
                      userId: pmId,
                      userRole: 'project_manager',
                      title: 'Task Completed',
                      message: `Task "${updatedTask.title}" has been completed by ${updatedTask.assignee?.username || 'assignee'}.`,
                      type: 'task',
                      taskId: updatedTask._id.toString()
                    });
                    notifyUser(pmId, 'notification', pmNotification);
                  }
                } catch (pmNotifErr) {
                  console.error('Failed to notify project manager:', pmNotifErr);
                }
              }
            }

            // Immediate deadline warning when due date is set close to current date
            if (newDueDate && updatedTask.assignee) {
              const assigneeId = updatedTask.assignee._id.toString();
              const now = new Date().getTime();
              const daysUntilDue = Math.ceil((newDueDate - now) / (24 * 60 * 60 * 1000));
              
              // If due date is within 3 days, send immediate warning
              if (daysUntilDue > 0 && daysUntilDue <= 3) {
                try {
                  const deadlineNotif = await createNotification({
                    userId: assigneeId,
                    userRole: 'any',
                    title: daysUntilDue === 1 ? 'Task Due Tomorrow' : `Task Due in ${daysUntilDue} Days`,
                    message: `Task "${updatedTask.title}" is due ${daysUntilDue === 1 ? 'tomorrow' : `in ${daysUntilDue} days`} (${new Date(updatedTask.dueDate).toLocaleDateString()})`,
                    type: 'task',
                    taskId: updatedTask._id.toString()
                  });
                  notifyUser(assigneeId, 'notification', deadlineNotif);
                } catch (deadlineErr) {
                  console.error('Failed to send deadline warning:', deadlineErr);
                }
              }
              // If due date is in the past, send overdue notification
              else if (daysUntilDue < 0) {
                try {
                  const overdueNotif = await createNotification({
                    userId: assigneeId,
                    userRole: 'any',
                    title: 'Task Overdue',
                    message: `Task "${updatedTask.title}" is overdue. Due date was ${new Date(updatedTask.dueDate).toLocaleDateString()}`,
                    type: 'task',
                    taskId: updatedTask._id.toString()
                  });
                  notifyUser(assigneeId, 'notification', overdueNotif);
                } catch (overdueErr) {
                  console.error('Failed to send overdue notification:', overdueErr);
                }
              }
            }
          }
        } catch (notifErr) {
          console.error('Notification failed', notifErr);
        }
        // ---------------------------

        console.log('Task update successful');
        return res.status(200).json(updatedTask);
      }
    } catch (error) {
      console.error('Detailed error updating task:', error);
      console.error('Error name:', error.name);
      console.error('Error message:', error.message);
      console.error('Error stack:', error.stack);
      res.status(500).json({ error: 'Failed to update task', details: error.message });
    }
  } else if (req.method === 'DELETE') {
    try {
      const { id, soft, permanent } = req.body;

      if (permanent) {
        const deletedTask = await Task.findByIdAndDelete(id);
        if (!deletedTask) {
          return res.status(404).json({ error: 'Task not found' });
        }
        res.status(200).json({ message: 'Task permanently deleted' });
      } else {
        console.log('Soft deleting task:', id);
        const taskToDelete = await Task.findById(id).populate('assignee');
        
        const updatedTask = await Task.findByIdAndUpdate(id, {
          deleted: true,
          deletedAt: new Date()
        }, { new: true });

        console.log('Updated task:', updatedTask);

        if (!updatedTask) {
          return res.status(404).json({ error: 'Task not found' });
        }

        // Notify assignee about task deletion
        if (taskToDelete && taskToDelete.assignee) {
          try {
            const { createNotification } = await import('../../lib/notificationService');
            const { notifyUser } = await import('../../lib/notify');
            const assigneeId = taskToDelete.assignee._id.toString();
            
            const notification = await createNotification({
              userId: assigneeId,
              userRole: 'any',
              title: 'Task Deleted',
              message: `Task "${taskToDelete.title}" has been moved to trash.`,
              type: 'task',
              taskId: id
            });
            notifyUser(assigneeId, 'notification', notification);
          } catch (notifErr) {
            console.error('Failed to notify about task deletion:', notifErr);
          }
        }

        res.status(200).json({ message: 'Task moved to trash', task: updatedTask });
      }
    } catch (error) {
      console.error('Error deleting task:', error);
      res.status(500).json({ error: 'Failed to delete task' });
    }
  } else {
    res.status(405).json({ message: 'Method not allowed' });
  }
}