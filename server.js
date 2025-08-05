const http = require('http');
const fs = require('fs');
const path = require('path');

// Get port from command line arguments or use 5050 as default
const PORT = process.env.PORT || 3002;

const MIME_TYPES = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.eot': 'application/vnd.ms-fontobject',
  '.otf': 'font/otf'
};

// Add templates directory to MIME_TYPES
MIME_TYPES['.template'] = 'text/html';

const { Server } = require("socket.io");
const { createClient } = require('@supabase/supabase-js');

// Initialize Supabase
const SUPABASE_URL = 'https://ftzeqaazgvgfcamjojbr.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ0emVxYWF6Z3ZnZmNhbWpvamJyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDg3NzYyMTQsImV4cCI6MjA2NDM1MjIxNH0.jh5SCIifqeKTxAMNFZkI8DnE-8OTvxwKbWBLX-hxORU';
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const server = http.createServer((req, res) => {
  // This is a WebSocket server, not a file server.
  // Respond to any HTTP requests with a simple health check.
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('Chat Server is running');
});

const io = new Server(server);

io.on('connection', async (socket) => {
    console.log('a user connected');

  // Fetch recent messages
  const { data, error } = await supabase
    .from('chat_messages')
    .select('*')
    .order('created_at', { ascending: true })
    .limit(50);

  if (error) {
    console.error('Error fetching messages:', error);
  } else {
    // Transform data to include reply information
    const transformedData = data.map(msg => {
      const transformedMsg = {
        user_name: msg.user_name,
        message: msg.message,
        created_at: msg.created_at
      };
      
      // Add reply data if present
      if (msg.reply_to_user && msg.reply_to_message) {
        transformedMsg.replyTo = {
          user: msg.reply_to_user,
          message: msg.reply_to_message
        };
      }
      
      return transformedMsg;
    });
    
    socket.emit('chat history', transformedData);
  }
  socket.on('disconnect', () => {
    console.log('user disconnected');
  });
      socket.on('chat message', async (data) => {
    // Prepare message data for database
    const messageData = {
      user_name: data.userName,
      message: data.message
    };
    
    // Add reply data if present
    if (data.replyTo) {
      messageData.reply_to_user = data.replyTo.user;
      messageData.reply_to_message = data.replyTo.message;
    }
    
    const { error } = await supabase.from('chat_messages').insert([messageData]);

    if (error) {
      console.error('Error saving message:', error);
    } else {
      // Prepare broadcast data
      const broadcastData = {
        user_name: data.userName,
        message: data.message
      };
      
      // Include reply data in broadcast if present
      if (data.replyTo) {
        broadcastData.replyTo = {
          user: data.replyTo.user,
          message: data.replyTo.message
        };
      }
      
      // Broadcast the message to all clients
      io.emit('chat message', broadcastData);
    }
  });
});

server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${server.address().port}/`);
  console.log(`Press Ctrl+C to stop the server`);
});
