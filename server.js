const express = require('express');
const app = express();
const http = require('http');
const server = http.createServer(app);
const { Server } = require("socket.io");
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

let rooms = {};

io.on('connection', (socket) => {
    console.log('Usuário conectado:', socket.id);

    socket.on('createRoom', () => {
        const roomCode = Math.random().toString(36).substring(2, 8).toUpperCase();
        rooms[roomCode] = { players: [socket.id], spectators: [], state: {} };
        socket.join(roomCode);
        socket.emit('roomCreated', roomCode);
    });

    socket.on('joinRoom', (roomCode) => {
        if (rooms[roomCode] && rooms[roomCode].players.length < 2) {
            rooms[roomCode].players.push(socket.id);
            socket.join(roomCode);
            socket.emit('joinedRoom');
            io.to(roomCode).emit('stateUpdate', rooms[roomCode].state);
        } else {
            socket.emit('error', 'Sala cheia ou não existe');
        }
    });

    socket.on('spectateRoom', (roomCode) => {
        if (rooms[roomCode]) {
            rooms[roomCode].spectators.push(socket.id);
            socket.join(roomCode);
            socket.emit('spectateJoined');
            io.to(roomCode).emit('stateUpdate', rooms[roomCode].state);
        } else {
            socket.emit('error', 'Sala não existe');
        }
    });

    socket.on('updateState', (data) => {
        if (rooms[data.roomCode] && socket.id === rooms[data.roomCode].players[0]) {
            rooms[data.roomCode].state = data;
            io.to(data.roomCode).emit('stateUpdate', data);
        }
    });

    socket.on('updatePlayer', (data) => {
        if (rooms[data.roomCode] && socket.id === rooms[data.roomCode].players[1]) {
            io.to(rooms[data.roomCode].players[0]).emit('stateUpdate', { player: data.player });
        }
    });

    socket.on('disconnect', () => {
        for (const room in rooms) {
            const index = rooms[room].players.indexOf(socket.id);
            if (index > -1) {
                rooms[room].players.splice(index, 1);
                io.to(room).emit('playerDisconnected');
                if (rooms[room].players.length === 0) {
                    delete rooms[room];
                }
            }
            const specIndex = rooms[room].spectators.indexOf(socket.id);
            if (specIndex > -1) {
                rooms[room].spectators.splice(specIndex, 1);
            }
        }
        console.log('Usuário desconectado:', socket.id);
    });
});

server.listen(process.env.PORT || 3000, () => {
    console.log('Server rodando na porta', process.env.PORT || 3000);
});