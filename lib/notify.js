// lib/notify.js
// Real-time notification delivery via Socket.IO

const log = (msg) => {
  console.log(`[NOTIF_DEBUG] ${msg}`);
};

export function notifyUser(userId, event, payload) {
  try {
    if (!global.io) {
      log(`REAL-TIME failed: global.io not found`);
      return;
    }

    const idStr = userId.toString();
    const roomName = `user_${idStr}`;
    
    log(`Emitting REAL-TIME notification to room: ${roomName}`);
    log(`Event: ${event}, Payload: ${JSON.stringify(payload).substring(0, 100)}...`);
    
    // Get the room to check if anyone is connected
    const room = global.io.sockets.adapter.rooms.get(roomName);
    const socketCount = room ? room.size : 0;
    
    log(`Room ${roomName} has ${socketCount} connected socket(s)`);
    
    if (socketCount === 0) {
      log(`⚠️ WARNING: No sockets connected to room ${roomName}. Notification will be stored in DB but not delivered in real-time.`);
    }
    
    // Emit the notification
    global.io.to(roomName).emit(event, payload);
    log(`✅ Notification emitted to room ${roomName}`);
    
  } catch (error) {
    console.error('[NOTIF_DEBUG] Error in notifyUser:', error);
  }
}

export function notifyGroup(/* conversationId, event, payload */) {
  // noop
}

export function attachSocketServer(/* io */) {
  // noop
}
