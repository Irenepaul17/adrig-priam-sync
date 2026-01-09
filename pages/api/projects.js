import dbConnect, { Project } from '../../lib/db';
import mongoose from 'mongoose';
import { createNotification } from '../../lib/notificationService';
import { notifyUser } from '../../lib/notify';

export default async function handler(req, res) {
  await dbConnect();

  if (req.method === 'GET') {
    try {
      const { userId, userRole } = req.query;
      console.log('Projects API - userId:', userId, 'userRole:', userRole);

      // If no userId or userRole provided, return empty array
      if (!userId || !userRole) {
        console.log('No userId or userRole provided, returning empty array');
        return res.status(200).json([]);
      }

      let projects;

      if (userRole === 'admin') {
        // Only admin sees all projects
        projects = await Project.find({}).populate('projectManager', 'username email').populate('teamMembers', 'username email role').lean();
        console.log('Admin - Found projects:', projects.length);
      } else if (userRole === 'project_manager') {
        // Convert userId to ObjectId if it's a valid ObjectId string
        const objectId = mongoose.Types.ObjectId.isValid(userId) ? new mongoose.Types.ObjectId(userId) : userId;
        projects = await Project.find({ projectManager: objectId }).populate('projectManager', 'username email').populate('teamMembers', 'username email role').lean();
        console.log('Project Manager - Found projects:', projects.length, 'for userId:', userId, 'objectId:', objectId);
      } else if (userRole === 'director') {
        // Directors see all projects
        projects = await Project.find({}).populate('projectManager', 'username email').populate('teamMembers', 'username email role').lean();
        console.log('Director - Found projects:', projects.length);
      } else {
        // Team members (developer, tester, crm) see only assigned projects
        console.log('Team Member (' + userRole + ') - Searching for userId:', userId);

        // Try both ObjectId and string matching
        const objectId = mongoose.Types.ObjectId.isValid(userId) ? new mongoose.Types.ObjectId(userId) : null;

        // Search using both ObjectId and string comparison
        const query = {
          $or: [
            { teamMembers: objectId },
            { teamMembers: userId },
            { teamMembers: userId.toString() }
          ].filter(Boolean)
        };

        projects = await Project.find(query).populate('projectManager', 'username email').populate('teamMembers', 'username email role').lean();
        console.log('Team Member (' + userRole + ') - Found projects with query:', projects.length);

        // Debug: Check all projects and their team members
        const allProjects = await Project.find({}).populate('teamMembers', 'username email role').lean();
        console.log('All projects with team members:');
        allProjects.forEach(p => {
          console.log(`Project: ${p.title}`);
          console.log('  Team Members:', p.teamMembers?.map(tm => ({ id: tm._id.toString(), name: tm.username, role: tm.role })));
          console.log('  Raw teamMembers array:', p.teamMembers?.map(tm => tm._id));
          console.log(`  Looking for userId: ${userId} (type: ${typeof userId})`);
          console.log(`  ObjectId version: ${objectId}`);
        });
      }

      res.status(200).json(projects);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch projects' });
    }
  } else if (req.method === 'POST') {
    try {
      const project = new Project(req.body);
      const savedProject = await project.save();

      // Notify the Project Manager
      if (savedProject.projectManager) {
        try {
          const pmId = savedProject.projectManager.toString();
          console.log(`[PROJECT_NOTIF] Creating notification for PM: ${pmId}`);
          
          const notification = await createNotification({
            userId: pmId,
            userRole: 'project_manager',
            title: 'New Project Assigned',
            message: `You have been assigned as Project Manager for: ${savedProject.title}`,
            type: 'project',
            projectId: savedProject._id.toString()
          });

          console.log(`[PROJECT_NOTIF] Notification created: ${notification._id}`);
          console.log(`[PROJECT_NOTIF] Sending socket event to user_${pmId}`);
          
          notifyUser(pmId, 'notification', notification);
          console.log(`[PROJECT_NOTIF] ✅ Notification sent to Project Manager ${pmId}`);
        } catch (notifError) {
          console.error('[PROJECT_NOTIF] ❌ Failed to notify Project Manager:', notifError);
        }
      }

      // Notify Team Members
      if (savedProject.teamMembers && savedProject.teamMembers.length > 0) {
        const pmId = savedProject.projectManager?.toString();
        console.log(`[PROJECT_NOTIF] Notifying ${savedProject.teamMembers.length} team members`);
        
        for (const memberId of savedProject.teamMembers) {
          try {
            const mId = memberId.toString();
            // Don't notify PM again if they are also in teamMembers
            if (pmId && pmId === mId) {
              console.log(`[PROJECT_NOTIF] Skipping PM ${mId} (already notified)`);
              continue;
            }

            console.log(`[PROJECT_NOTIF] Creating notification for team member: ${mId}`);
            
            const notification = await createNotification({
              userId: mId,
              userRole: 'member',
              title: 'Added to Project',
              message: `You have been added as a team member to: ${savedProject.title}`,
              type: 'project',
              projectId: savedProject._id.toString()
            });

            console.log(`[PROJECT_NOTIF] Notification created: ${notification._id}`);
            console.log(`[PROJECT_NOTIF] Sending socket event to user_${mId}`);
            
            notifyUser(mId, 'notification', notification);
            console.log(`[PROJECT_NOTIF] ✅ Notification sent to Team Member ${mId}`);
          } catch (notifError) {
            console.error(`[PROJECT_NOTIF] ❌ Failed to notify Team Member ${memberId}:`, notifError);
          }
        }
      }

      res.status(201).json(savedProject);
    } catch (error) {
      res.status(500).json({ error: 'Failed to create project' });
    }
  } else if (req.method === 'PUT') {
    try {
      const { id, ...updateData } = req.body;
      if (!id) {
        return res.status(400).json({ error: 'Project ID is required' });
      }

      const projectBefore = await Project.findById(id);
      if (!projectBefore) {
        return res.status(404).json({ error: 'Project not found' });
      }

      const updatedProject = await Project.findByIdAndUpdate(id, updateData, { new: true });

      // Notify if Project Manager changed
      if (updateData.projectManager && updateData.projectManager.toString() !== projectBefore.projectManager?.toString()) {
        try {
          const pmId = updatedProject.projectManager.toString();
          const notification = await createNotification({
            userId: pmId,
            userRole: 'project_manager',
            title: 'Project Manager Assignment',
            message: `You have been assigned as Project Manager for: ${updatedProject.title}`,
            type: 'project',
            projectId: updatedProject._id.toString()
          });
          notifyUser(pmId, 'notification', notification);
        } catch (e) { console.error(e); }
      }

      // Notify new Team Members
      if (updateData.teamMembers) {
        const oldMembers = projectBefore.teamMembers.map(m => m.toString());
        const newMembers = updatedProject.teamMembers.map(m => m.toString());
        const addedMembers = newMembers.filter(m => !oldMembers.includes(m));

        for (const mId of addedMembers) {
          try {
            // Don't notify PM here if they were already notified as PM
            if (updateData.projectManager && updateData.projectManager.toString() === mId) continue;

            const notification = await createNotification({
              userId: mId,
              userRole: 'member',
              title: 'Added to Project',
              message: `You have been added to the project: ${updatedProject.title}`,
              type: 'project',
              projectId: updatedProject._id.toString()
            });
            notifyUser(mId, 'notification', notification);
          } catch (e) { console.error(e); }
        }
      }

      res.status(200).json(updatedProject);
    } catch (error) {
      res.status(500).json({ error: 'Failed to update project' });
    }
  } else if (req.method === 'DELETE') {
    try {
      const { id } = req.query;
      if (!id) {
        return res.status(400).json({ error: 'Project ID is required' });
      }

      const deletedProject = await Project.findByIdAndDelete(id);
      if (!deletedProject) {
        return res.status(404).json({ error: 'Project not found' });
      }

      res.status(200).json({ message: 'Project deleted successfully' });
    } catch (error) {
      res.status(500).json({ error: 'Failed to delete project' });
    }
  } else {
    res.status(405).json({ message: 'Method not allowed' });
  }
}