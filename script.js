const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const scoreElement = document.getElementById('score');
const timerElement = document.getElementById('timer');
const powerUpInfo = document.getElementById('power-up-info');
const startScreen = document.getElementById('start-screen');
const onlineMenu = document.getElementById('online-menu');
const settingsMenu = document.getElementById('settings-menu');
const endScreen = document.getElementById('end-screen');
const endMessage = document.getElementById('end-message');
const pauseMenu = document.getElementById('pause-menu');
const resumeButton = document.getElementById('resume-button');
const quitButton = document.getElementById('quit-button');
const modoTreinoButton = document.getElementById('modo-treino');
const modo2JogadoresButton = document.getElementById('modo-2jogadores');
const modoOnlineButton = document.getElementById('modo-online');
const createRoomButton = document.getElementById('create-room');
const joinRoomButton = document.getElementById('join-room');
const roomCodeInput = document.getElementById('room-code');
const backMenuButton = document.getElementById('back-menu');
const settingsButton = document.getElementById('settings-button');
const saveSettingsButton = document.getElementById('save-settings');
const backSettingsButton = document.getElementById('back-settings');
const restartButton = document.getElementById('restart-button');
const menuButton = document.getElementById('menu-button');
const player1BoostFill = document.querySelector('#player1-boost .boost-fill');
const player2BoostFill = document.querySelector('#player2-boost .boost-fill');
const joystickContainer = document.getElementById('joystick-container');
const joystickKnob = document.getElementById('joystick-knob');
const boostButton = document.getElementById('boost-button');
const hud = document.getElementById('hud');
const onlineError = document.getElementById('online-error');
const bgMusic = document.getElementById('bg-music');

// Adjust canvas size
canvas.width = window.innerWidth;
canvas.height = window.innerHeight;
let FIELD_WIDTH = canvas.width;
let FIELD_HEIGHT = canvas.height;

// Game constants
const CAR_WIDTH = FIELD_WIDTH * 0.05;
const CAR_HEIGHT = FIELD_HEIGHT * 0.033;
const BALL_RADIUS = FIELD_HEIGHT * 0.025;
const GOAL_HEIGHT = FIELD_HEIGHT * 0.25;
const BOOST_MAX = 100;
const BOOST_CONSUME = 1.2;
const BOOST_REGEN = 1.0;
const THRUST_POWER = 0.3;
const BOOST_THRUST = 0.5;
const TURN_SPEED = 0.1;
const FRICTION = 0.98;
const BOUNCE = -0.9;
const MAX_SPEED = 8;
const BOOST_SPEED = 12;

// Game state
let gameRunning = false;
let isPaused = false;
let isSinglePlayer = false;
let isOnline = false;
let isHost = false;
let socket = null;
let roomCode = null;
let isMobile = /Mobi|Android/i.test(navigator.userAgent);
let timeLeft = 180;
let score = { blue: 0, orange: 0 };
let goalTimer = 0;
let particles = [];
let boostPads = [];
let powerUps = [];
let settings = {
    joystickSensitivity: 1,
    joystickSize: 20,
    soundVolume: 0.5,
    player1Color: '#0000ff',
    player2Color: '#ff4500'
};

// Touch controls
let touchControls = { left: false, right: false, forward: false, backward: false, boost: false };
let joystickActive = false;
let joystickStartX = 0;
let joystickStartY = 0;
let joystickDeltaX = 0;
let joystickDeltaY = 0;
let touchId = null;

// Audio setup
const audioContext = new (window.AudioContext || window.webkitAudioContext)();
audioContext.resume().catch(err => console.error('Erro ao retomar audio context:', err));
const sounds = {
    goal: document.getElementById('goal-sound'),
    boost: document.getElementById('boost-sound'),
    collision: document.getElementById('collision-sound'),
    powerUp: document.getElementById('powerup-sound')
};

// Mobile controls setup
if (isMobile) {
    joystickContainer.style.display = 'block';
    boostButton.style.display = 'flex';
    joystickContainer.style.width = `${settings.joystickSize}vmin`;
    joystickContainer.style.height = `${settings.joystickSize}vmin`;
}

// Joystick touch events
canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    for (let touch of e.changedTouches) {
        const rect = canvas.getBoundingClientRect();
        const x = touch.clientX - rect.left;
        const y = touch.clientY - rect.top;

        if (x < FIELD_WIDTH / 2 && y > FIELD_HEIGHT / 2 && !joystickActive) {
            joystickActive = true;
            joystickStartX = x;
            joystickStartY = y;
            joystickContainer.style.left = `${(x / FIELD_WIDTH * 100)}%`;
            joystickContainer.style.bottom = `${((FIELD_HEIGHT - y) / FIELD_HEIGHT * 100)}%`;
            touchId = touch.identifier;
            if (navigator.vibrate) navigator.vibrate(50);
        }
    }
});

canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (let touch of e.changedTouches) {
        if (touch.identifier === touchId) {
            const rect = canvas.getBoundingClientRect();
            const x = touch.clientX - rect.left;
            const y = touch.clientY - rect.top;
            joystickDeltaX = (x - joystickStartX) * settings.joystickSensitivity;
            joystickDeltaY = (y - joystickStartY) * settings.joystickSensitivity;
            const dist = Math.sqrt(joystickDeltaX ** 2 + joystickDeltaY ** 2);
            const maxDist = FIELD_HEIGHT * 0.1;
            if (dist > maxDist) {
                joystickDeltaX = (joystickDeltaX / dist) * maxDist;
                joystickDeltaY = (joystickDeltaY / dist) * maxDist;
            }
            joystickKnob.style.left = `calc(50% + ${joystickDeltaX}px)`;
            joystickKnob.style.top = `calc(50% + ${joystickDeltaY}px)`;

            touchControls.left = joystickDeltaX < -30;
            touchControls.right = joystickDeltaX > 30;
            touchControls.forward = joystickDeltaY < -30;
            touchControls.backward = joystickDeltaY > 30;
        }
    }
});

canvas.addEventListener('touchend', (e) => {
    e.preventDefault();
    for (let touch of e.changedTouches) {
        if (touch.identifier === touchId) {
            joystickActive = false;
            touchId = null;
            joystickKnob.style.left = '50%';
            joystickKnob.style.top = '50%';
            touchControls.left = false;
            touchControls.right = false;
            touchControls.forward = false;
            touchControls.backward = false;
        }
    }
});

boostButton.addEventListener('touchstart', (e) => {
    e.preventDefault();
    touchControls.boost = true;
    boostButton.classList.add('active');
    if (navigator.vibrate) navigator.vibrate(50);
});

boostButton.addEventListener('touchend', (e) => {
    e.preventDefault();
    touchControls.boost = false;
    boostButton.classList.remove('active');
});

// Helper function
function isInGoalY(y) {
    return y > (FIELD_HEIGHT - GOAL_HEIGHT) / 2 && y < (FIELD_HEIGHT + GOAL_HEIGHT) / 2;
}

// Particle class
class Particle {
    constructor(x, y, vx, vy, life, color = '#ff6f00', size = 3) {
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.life = life;
        this.color = color;
        this.size = size;
    }
    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.life--;
        this.size *= 0.95;
    }
    draw() {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fillStyle = `${this.color}${Math.floor(this.life / 30 * 255).toString(16).padStart(2, '0')}`;
        ctx.fill();
    }
}

// PowerUp class
class PowerUp {
    constructor(x, y, type) {
        this.x = x;
        this.y = y;
        this.type = type; // 'speed' ou 'magnet'
        this.active = true;
        this.timer = 0;
        this.scale = 1;
    }
    update() {
        if (!this.active) {
            this.timer--;
            if (this.timer <= 0) this.active = true;
        } else {
            this.scale = 1 + Math.sin(Date.now() / 300) * 0.2;
        }
    }
    draw() {
        if (this.active) {
            ctx.save();
            ctx.translate(this.x, this.y);
            ctx.scale(this.scale, this.scale);
            ctx.beginPath();
            ctx.arc(0, 0, 15, 0, Math.PI * 2);
            ctx.fillStyle = this.type === 'speed' ? '#ff0000' : '#00ff00';
            ctx.shadowColor = this.type === 'speed' ? '#ff0000' : '#00ff00';
            ctx.shadowBlur = 25;
            ctx.fill();
            ctx.restore();
        }
    }
    apply(car) {
        if (this.active) {
            const dx = this.x - (car.x + CAR_WIDTH / 2);
            const dy = this.y - (car.y + CAR_HEIGHT / 2);
            if (Math.sqrt(dx * dx + dy * dy) < 25) {
                car.powerUp = this.type;
                car.powerUpTimer = 600;
                this.active = false;
                this.timer = 600;
                for (let i = 0; i < 20; i++) {
                    particles.push(new Particle(this.x, this.y, Math.random() * 4 - 2, Math.random() * 4 - 2, 30, this.type === 'speed' ? '#ff0000' : '#00ff00', 4));
                }
                powerUpInfo.textContent = `Power-Up: ${this.type === 'speed' ? 'Velocidade' : 'Ímã'}`;
                if (sounds.powerUp) {
                    sounds.powerUp.currentTime = 0;
                    sounds.powerUp.volume = settings.soundVolume;
                    sounds.powerUp.play();
                }
                if (navigator.vibrate) navigator.vibrate(100);
            }
        }
    }
}

// BoostPad class
class BoostPad {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.active = true;
        this.timer = 0;
        this.scale = 1;
    }
    update() {
        if (!this.active) {
            this.timer--;
            if (this.timer <= 0) this.active = true;
        } else {
            this.scale = 1 + Math.sin(Date.now() / 500) * 0.1;
        }
    }
    draw() {
        if (this.active) {
            ctx.save();
            ctx.translate(this.x, this.y);
            ctx.scale(this.scale, this.scale);
            ctx.beginPath();
            ctx.arc(0, 0, 12, 0, Math.PI * 2);
            ctx.fillStyle = '#ffd700';
            ctx.shadowColor = '#ffd700';
            ctx.shadowBlur = 20;
            ctx.fill();
            ctx.restore();
        }
    }
    checkCar(car) {
        if (this.active) {
            const dx = this.x - (car.x + CAR_WIDTH / 2);
            const dy = this.y - (car.y + CAR_HEIGHT / 2);
            if (Math.sqrt(dx * dx + dy * dy) < 25) {
                car.boost = BOOST_MAX;
                this.active = false;
                this.timer = 500;
                for (let i = 0; i < 20; i++) {
                    particles.push(new Particle(this.x, this.y, Math.random() * 4 - 2, Math.random() * 4 - 2, 30, '#ffd700', 4));
                }
                if (sounds.boost) {
                    sounds.boost.currentTime = 0;
                    sounds.boost.volume = settings.soundVolume;
                    sounds.boost.play();
                }
                if (navigator.vibrate) navigator.vibrate(50);
            }
        }
    }
}

// Car class
class Car {
    constructor(x, y, color, controls, angle) {
        this.x = x;
        this.y = y;
        this.vx = 0;
        this.vy = 0;
        this.angle = angle;
        this.boost = BOOST_MAX;
        this.color = color;
        this.controls = controls;
        this.usingBoost = false;
        this.powerUp = null;
        this.powerUpTimer = 0;
    }

    physicsUpdate() {
        this.vx *= FRICTION;
        this.vy *= FRICTION;
        this.x += this.vx;
        this.y += this.vy;

        // Impedir que passem das bordas sem quicar
        if (this.x < 0) {
            this.x = 0;
            this.vx = 0;
        }
        if (this.x > FIELD_WIDTH - CAR_WIDTH) {
            this.x = FIELD_WIDTH - CAR_WIDTH;
            this.vx = 0;
        }
        if (this.y < 0) {
            this.y = 0;
            this.vy = 0;
        }
        if (this.y > FIELD_HEIGHT - CAR_HEIGHT) {
            this.y = FIELD_HEIGHT - CAR_HEIGHT;
            this.vy = 0;
        }
    }

    playerUpdate(keys) {
        let thrust = THRUST_POWER;
        this.speedCap = MAX_SPEED;
        this.usingBoost = false;

        let left = keys[this.controls.left] || touchControls.left;
        let right = keys[this.controls.right] || touchControls.right;
        let forward = keys[this.controls.forward] || touchControls.forward;
        let backward = keys[this.controls.backward] || touchControls.backward;
        let boost = keys[this.controls.boost] || touchControls.boost;

        if (boost && this.boost > 0) {
            thrust = BOOST_THRUST;
            this.speedCap = BOOST_SPEED;
            this.boost -= BOOST_CONSUME;
            if (this.boost < 0) this.boost = 0;
            this.usingBoost = true;
            if (sounds.boost) {
                sounds.boost.currentTime = 0;
                sounds.boost.volume = settings.soundVolume;
                sounds.boost.play();
            }
        } else {
            this.boost += BOOST_REGEN;
            if (this.boost > BOOST_MAX) this.boost = BOOST_MAX;
        }

        if (this.powerUp === 'speed' && this.powerUpTimer > 0) {
            thrust *= 1.5;
            this.speedCap *= 1.5;
            this.powerUpTimer--;
            if (this.powerUpTimer <= 0) {
                this.powerUp = null;
                powerUpInfo.textContent = '';
            }
        } else if (this.powerUpTimer > 0) {
            this.powerUpTimer--;
            if (this.powerUpTimer <= 0) {
                this.powerUp = null;
                powerUpInfo.textContent = '';
            }
        }

        if (left) this.angle -= TURN_SPEED;
        if (right) this.angle += TURN_SPEED;

        if (forward) {
            this.vx += Math.cos(this.angle) * thrust;
            this.vy += Math.sin(this.angle) * thrust;
        }
        if (backward) {
            this.vx -= Math.cos(this.angle) * thrust;
            this.vy -= Math.sin(this.angle) * thrust;
        }

        const speed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
        if (speed > this.speedCap) {
            const ratio = this.speedCap / speed;
            this.vx *= ratio;
            this.vy *= ratio;
        }

        this.physicsUpdate();

        if (this.usingBoost) {
            for (let i = 0; i < 5; i++) {
                const angle = this.angle + Math.PI + Math.random() * 0.4 - 0.2;
                const boostSpeed = Math.random() * 4 + 3;
                particles.push(new Particle(
                    this.x + CAR_WIDTH / 2 + Math.cos(angle) * (CAR_WIDTH / 2),
                    this.y + CAR_HEIGHT / 2 + Math.sin(angle) * (CAR_HEIGHT / 2),
                    Math.cos(angle) * boostSpeed,
                    Math.sin(angle) * boostSpeed,
                    25
                ));
            }
        }
    }

    aiUpdate(ball) {
        let thrust = THRUST_POWER;
        this.speedCap = MAX_SPEED;
        this.usingBoost = false;

        const carCenterX = this.x + CAR_WIDTH / 2;
        const carCenterY = this.y + CAR_HEIGHT / 2;
        let targetX = ball.x + ball.vx * 15;
        let targetY = ball.y + ball.vy * 15;
        const dx = targetX - carCenterX;
        const dy = targetY - carCenterY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        let targetAngle = Math.atan2(dy, dx);

        if (ball.vx < 0 && ball.x > FIELD_WIDTH / 2) {
            targetX = FIELD_WIDTH * 0.9;
            targetY = ball.y + (ball.vy / (Math.abs(ball.vx) < 0.01 ? 0.01 : ball.vx)) * (targetX - ball.x);
            targetY = Math.max(0, Math.min(targetY, FIELD_HEIGHT));
            targetAngle = Math.atan2(targetY - carCenterY, targetX - carCenterX);
        }

        let angleDiff = targetAngle - this.angle;
        angleDiff = (angleDiff + Math.PI) % (2 * Math.PI) - Math.PI;
        if (Math.abs(angleDiff) > TURN_SPEED) {
            this.angle += Math.sign(angleDiff) * TURN_SPEED;
        } else {
            this.angle = targetAngle;
        }

        if (Math.abs(angleDiff) < Math.PI / 4) {
            this.vx += Math.cos(this.angle) * thrust;
            this.vy += Math.sin(this.angle) * thrust;
        }

        if (dist > 150 && this.boost > 20) {
            thrust = BOOST_THRUST;
            this.speedCap = BOOST_SPEED;
            this.boost -= BOOST_CONSUME;
            this.usingBoost = true;
            if (sounds.boost) {
                sounds.boost.currentTime = 0;
                sounds.boost.volume = settings.soundVolume;
                sounds.boost.play();
            }
        } else {
            this.boost += BOOST_REGEN;
            if (this.boost > BOOST_MAX) this.boost = BOOST_MAX;
        }

        const speed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
        if (speed > this.speedCap) {
            const ratio = this.speedCap / speed;
            this.vx *= ratio;
            this.vy *= ratio;
        }

        this.physicsUpdate();

        if (this.usingBoost) {
            for (let i = 0; i < 5; i++) {
                const angleRand = this.angle + Math.PI + Math.random() * 0.4 - 0.2;
                const boostSpeed = Math.random() * 4 + 3;
                particles.push(new Particle(
                    this.x + CAR_WIDTH / 2 + Math.cos(angleRand) * (CAR_WIDTH / 2),
                    this.y + CAR_HEIGHT / 2 + Math.sin(angleRand) * (CAR_HEIGHT / 2),
                    Math.cos(angleRand) * boostSpeed,
                    Math.sin(angleRand) * boostSpeed,
                    25
                ));
            }
        }
    }

    draw() {
        ctx.save();
        ctx.translate(this.x + CAR_WIDTH / 2, this.y + CAR_HEIGHT / 2);
        ctx.rotate(this.angle);
        ctx.fillStyle = this.color;
        ctx.shadowColor = this.powerUp ? (this.powerUp === 'speed' ? '#ff0000' : '#00ff00') : this.color;
        ctx.shadowBlur = 15;
        ctx.fillRect(-CAR_WIDTH / 2, -CAR_HEIGHT / 2, CAR_WIDTH, CAR_HEIGHT);
        ctx.beginPath();
        ctx.moveTo(CAR_WIDTH / 2, 0);
        ctx.lineTo(CAR_WIDTH / 2 - 10, -CAR_HEIGHT / 2 + 5);
        ctx.lineTo(CAR_WIDTH / 2 - 10, CAR_HEIGHT / 2 - 5);
        ctx.closePath();
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.restore();
    }
}

// Ball class
class Ball {
    constructor() {
        this.reset();
    }

    reset() {
        this.x = FIELD_WIDTH / 2;
        this.y = FIELD_HEIGHT / 2;
        this.vx = 0;
        this.vy = 0;
    }

    update() {
        this.vx *= FRICTION;
        this.vy *= FRICTION;
        this.x += this.vx;
        this.y += this.vy;

        if (this.x < BALL_RADIUS && !isInGoalY(this.y)) {
            this.x = BALL_RADIUS;
            this.vx *= BOUNCE;
        }
        if (this.x > FIELD_WIDTH - BALL_RADIUS && !isInGoalY(this.y)) {
            this.x = FIELD_WIDTH - BALL_RADIUS;
            this.vx *= BOUNCE;
        }
        if (this.y < BALL_RADIUS) {
            this.y = BALL_RADIUS;
            this.vy *= BOUNCE;
        }
        if (this.y > FIELD_HEIGHT - BALL_RADIUS) {
            this.y = FIELD_HEIGHT - BALL_RADIUS;
            this.vy *= BOUNCE;
        }
    }

    draw() {
        ctx.beginPath();
        ctx.arc(this.x, this.y, BALL_RADIUS, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = '#ffffff';
        ctx.shadowBlur = 15;
        ctx.fill();
    }
}

// Collision detection
function checkCollision(car, ball) {
    const rectCenterX = car.x + CAR_WIDTH / 2;
    const rectCenterY = car.y + CAR_HEIGHT / 2;
    const rotation = car.angle;

    const dx = ball.x - rectCenterX;
    const dy = ball.y - rectCenterY;
    const unrotatedX = dx * Math.cos(-rotation) - dy * Math.sin(-rotation) + rectCenterX;
    const unrotatedY = dx * Math.sin(-rotation) + dy * Math.cos(-rotation) + rectCenterY;

    let closestX = Math.max(car.x, Math.min(unrotatedX, car.x + CAR_WIDTH));
    let closestY = Math.max(car.y, Math.min(unrotatedY, car.y + CAR_HEIGHT));

    const distX = unrotatedX - closestX;
    const distY = unrotatedY - closestY;
    const distance = Math.sqrt(distX * distX + distY * distY);

    if (distance <= BALL_RADIUS) {
        const penetration = BALL_RADIUS - distance + 0.5;
        let normalX = distX / distance;
        let normalY = distY / distance;
        if (distance === 0) {
            normalX = 0;
            normalY = 1;
        }

        const rotatedNormalX = normalX * Math.cos(rotation) - normalY * Math.sin(rotation);
        const rotatedNormalY = normalX * Math.sin(rotation) + normalY * Math.cos(rotation);

        ball.x += rotatedNormalX * penetration;
        ball.y += rotatedNormalY * penetration;

        let boostFactor = car.powerUp === 'speed' ? 1.5 : 1;
        const angle = Math.atan2(rotatedNormalY, rotatedNormalX);
        const relativeSpeed = Math.sqrt(car.vx * car.vx + car.vy * car.vy);
        ball.vx = Math.cos(angle) * (8 * boostFactor + relativeSpeed * 0.6) + car.vx * 0.9;
        ball.vy = Math.sin(angle) * (8 * boostFactor + relativeSpeed * 0.6) + car.vy * 0.9;

        if (car.powerUp === 'magnet') {
            const dx = car.x + CAR_WIDTH / 2 - ball.x;
            const dy = car.y + CAR_HEIGHT / 2 - ball.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < 100) {
                ball.vx += (dx / dist) * 0.5;
                ball.vy += (dy / dist) * 0.5;
            }
        }

        for (let i = 0; i < 15; i++) {
            particles.push(new Particle(ball.x, ball.y, Math.random() * 6 - 3, Math.random() * 6 - 3, 20, '#ffffff'));
        }
        if (sounds.collision) {
            sounds.collision.currentTime = 0;
            sounds.collision.volume = settings.soundVolume;
            sounds.collision.play();
        }
        if (navigator.vibrate) navigator.vibrate(100);
    }
}

function checkCarCollision(car1, car2) {
    const dx = (car1.x + CAR_WIDTH / 2) - (car2.x + CAR_WIDTH / 2);
    const dy = (car1.y + CAR_HEIGHT / 2) - (car2.y + CAR_HEIGHT / 2);
    const dist = Math.sqrt(dx * dx + dy * dy);
    const minDist = (CAR_WIDTH + CAR_HEIGHT) / 2;

    if (dist < minDist) {
        const angle = Math.atan2(dy, dx);
        const overlap = minDist - dist + 0.1;
        car1.x += Math.cos(angle) * overlap / 2;
        car1.y += Math.sin(angle) * overlap / 2;
        car2.x -= Math.cos(angle) * overlap / 2;
        car2.y -= Math.sin(angle) * overlap / 2;

        const relativeVx = car1.vx - car2.vx;
        const relativeVy = car1.vy - car2.vy;
        const normalVx = Math.cos(angle) * relativeVx + Math.sin(angle) * relativeVy;
        const normalVy = -Math.sin(angle) * relativeVx + Math.cos(angle) * relativeVy;

        car1.vx -= Math.cos(angle) * normalVx;
        car1.vy -= Math.sin(angle) * normalVx;
        car2.vx += Math.cos(angle) * normalVx;
        car2.vy += Math.sin(angle) * normalVx;

        car1.vx += Math.cos(angle + Math.PI / 2) * normalVy * 0.5;
        car1.vy += Math.sin(angle + Math.PI / 2) * normalVy * 0.5;
        car2.vx += Math.cos(angle + Math.PI / 2) * normalVy * 0.5;
        car2.vy += Math.sin(angle + Math.PI / 2) * normalVy * 0.5;

        for (let i = 0; i < 20; i++) {
            particles.push(new Particle(
                (car1.x + car2.x + CAR_WIDTH) / 2,
                (car1.y + car2.y + CAR_HEIGHT) / 2,
                Math.random() * 8 - 4,
                Math.random() * 8 - 4,
                25,
                '#ff4500',
                4
            ));
        }
        if (sounds.collision) {
            sounds.collision.currentTime = 0;
            sounds.collision.volume = settings.soundVolume;
            sounds.collision.play();
        }
        if (navigator.vibrate) navigator.vibrate(100);
    }
}

function checkGoal(ball) {
    if (ball.x < 0 && isInGoalY(ball.y)) {
        if (sounds.goal) {
            sounds.goal.currentTime = 0;
            sounds.goal.volume = settings.soundVolume;
            sounds.goal.play();
        }
        return 'orange';
    } else if (ball.x > FIELD_WIDTH && isInGoalY(ball.y)) {
        if (sounds.goal) {
            sounds.goal.currentTime = 0;
            sounds.goal.volume = settings.soundVolume;
            sounds.goal.play();
        }
        return 'blue';
    }
    return null;
}

function drawField() {
    ctx.fillStyle = '#228B22';
    ctx.fillRect(0, 0, FIELD_WIDTH, FIELD_HEIGHT);

    for (let i = 0; i < 50; i++) {
        ctx.beginPath();
        ctx.arc(
            Math.random() * FIELD_WIDTH,
            Math.random() * FIELD_HEIGHT,
            Math.random() * 2,
            0,
            Math.PI * 2
        );
        ctx.fillStyle = `rgba(255, 255, 255, ${Math.random() * 0.5 + 0.5})`;
        ctx.fill();
    }

    ctx.strokeStyle = '#32CD32';
    ctx.lineWidth = 1;
    for (let i = 0; i < FIELD_HEIGHT; i += 20) {
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(FIELD_WIDTH, i);
        ctx.stroke();
    }

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 10;

    ctx.beginPath();
    ctx.moveTo(0, (FIELD_HEIGHT - GOAL_HEIGHT) / 2);
    ctx.lineTo(-20, (FIELD_HEIGHT - GOAL_HEIGHT) / 2);
    ctx.lineTo(-20, (FIELD_HEIGHT + GOAL_HEIGHT) / 2);
    ctx.lineTo(0, (FIELD_HEIGHT + GOAL_HEIGHT) / 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(FIELD_WIDTH, (FIELD_HEIGHT - GOAL_HEIGHT) / 2);
    ctx.lineTo(FIELD_WIDTH + 20, (FIELD_HEIGHT - GOAL_HEIGHT) / 2);
    ctx.lineTo(FIELD_WIDTH + 20, (FIELD_HEIGHT + GOAL_HEIGHT) / 2);
    ctx.lineTo(FIELD_WIDTH, (FIELD_HEIGHT + GOAL_HEIGHT) / 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, (FIELD_HEIGHT - GOAL_HEIGHT) / 2);
    ctx.moveTo(0, (FIELD_HEIGHT + GOAL_HEIGHT) / 2);
    ctx.lineTo(0, FIELD_HEIGHT);

    ctx.moveTo(FIELD_WIDTH, 0);
    ctx.lineTo(FIELD_WIDTH, (FIELD_HEIGHT - GOAL_HEIGHT) / 2);
    ctx.moveTo(FIELD_WIDTH, (FIELD_HEIGHT + GOAL_HEIGHT) / 2);
    ctx.lineTo(FIELD_WIDTH, FIELD_HEIGHT);

    ctx.moveTo(0, 0);
    ctx.lineTo(FIELD_WIDTH, 0);
    ctx.moveTo(0, FIELD_HEIGHT);
    ctx.lineTo(FIELD_WIDTH, FIELD_HEIGHT);
    ctx.stroke();

    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(FIELD_WIDTH / 2, 0);
    ctx.lineTo(FIELD_WIDTH / 2, FIELD_HEIGHT);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(FIELD_WIDTH / 2, FIELD_HEIGHT / 2, 60, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
}

// Main game objects
const player1 = new Car(FIELD_WIDTH * 0.125, FIELD_HEIGHT / 2 - CAR_HEIGHT / 2, settings.player1Color, {
    left: 'a',
    right: 'd',
    forward: 'w',
    backward: 's',
    boost: 'Shift'
}, 0);
const player2 = new Car(FIELD_WIDTH - FIELD_WIDTH * 0.125 - CAR_WIDTH, FIELD_HEIGHT / 2 - CAR_HEIGHT / 2, settings.player2Color, {
    left: 'ArrowLeft',
    right: 'ArrowRight',
    forward: 'ArrowUp',
    backward: 'ArrowDown',
    boost: '/'
}, Math.PI);
const ball = new Ball();

// Keyboard state
const keys = {};
window.addEventListener('keydown', e => {
    keys[e.key] = true;
    if (e.key === 'Escape') {
        if (gameRunning && !isPaused) {
            isPaused = true;
            pauseMenu.style.display = 'flex';
        } else if (gameRunning && isPaused) {
            isPaused = false;
            pauseMenu.style.display = 'none';
            requestAnimationFrame(gameLoop);
        }
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd', 'Shift', '/'].includes(e.key)) {
        e.preventDefault();
    }
});
window.addEventListener('keyup', e => keys[e.key] = false);

// Pause menu events
resumeButton.addEventListener('click', () => {
    isPaused = false;
    pauseMenu.style.display = 'none';
    requestAnimationFrame(gameLoop);
});

quitButton.addEventListener('click', () => {
    isPaused = false;
    pauseMenu.style.display = 'none';
    endGame();
    startScreen.classList.remove('hidden');
});

// Event listeners
modoTreinoButton.addEventListener('click', () => {
    isSinglePlayer = true;
    isOnline = false;
    startScreen.classList.add('hidden');
    startGame();
});

modo2JogadoresButton.addEventListener('click', () => {
    isSinglePlayer = false;
    isOnline = false;
    startScreen.classList.add('hidden');
    startGame();
});

modoOnlineButton.addEventListener('click', () => {
    startScreen.classList.add('hidden');
    onlineMenu.classList.remove('hidden');
    onlineError.classList.add('hidden');
});

backMenuButton.addEventListener('click', () => {
    onlineMenu.classList.add('hidden');
    startScreen.classList.remove('hidden');
    if (socket) {
        socket.disconnect();
        socket = null;
    }
});

settingsButton.addEventListener('click', () => {
    startScreen.classList.add('hidden');
    settingsMenu.classList.remove('hidden');
});

backSettingsButton.addEventListener('click', () => {
    settingsMenu.classList.add('hidden');
    startScreen.classList.remove('hidden');
});

saveSettingsButton.addEventListener('click', () => {
    settings.joystickSensitivity = parseFloat(document.getElementById('joystick-sensitivity').value);
    settings.joystickSize = parseFloat(document.getElementById('joystick-size').value);
    settings.soundVolume = parseFloat(document.getElementById('sound-volume').value);
    settings.player1Color = document.getElementById('player1-color').value;
    settings.player2Color = document.getElementById('player2-color').value;
    player1.color = settings.player1Color;
    player2.color = settings.player2Color;
    joystickContainer.style.width = `${settings.joystickSize}vmin`;
    joystickContainer.style.height = `${settings.joystickSize}vmin`;
    bgMusic.volume = settings.soundVolume;
    settingsMenu.classList.add('hidden');
    startScreen.classList.remove('hidden');
});

createRoomButton.addEventListener('click', () => {
    socket = io('https://your-private-server-url.com'); // Altere para o URL do seu server privado
    socket.on('connect_error', () => {
        onlineError.textContent = 'Erro ao conectar ao servidor. Tente novamente.';
        onlineError.classList.remove('hidden');
    });
    socket.emit('createRoom');
    socket.on('roomCreated', (code) => {
        roomCode = code;
        roomCodeInput.value = code;
        isHost = true;
        isOnline = true;
        onlineMenu.classList.add('hidden');
        startGame();
    });
    socket.on('error', (message) => {
        onlineError.textContent = message;
        onlineError.classList.remove('hidden');
    });
});

joinRoomButton.addEventListener('click', () => {
    socket = io('https://your-private-server-url.com'); // Altere para o URL do seu server privado
    socket.on('connect_error', () => {
        onlineError.textContent = 'Erro ao conectar ao servidor. Tente novamente.';
        onlineError.classList.remove('hidden');
    });
    roomCode = roomCodeInput.value.trim().toUpperCase();
    socket.emit('joinRoom', roomCode);
    socket.on('joinedRoom', () => {
        isHost = false;
        isOnline = true;
        onlineMenu.classList.add('hidden');
        startGame();
    });
    socket.on('error', (message) => {
        onlineError.textContent = message;
        onlineError.classList.remove('hidden');
    });
});

restartButton.addEventListener('click', () => {
    endScreen.classList.add('hidden');
    startGame();
});

menuButton.addEventListener('click', () => {
    endScreen.classList.add('hidden');
    startScreen.classList.remove('hidden');
    if (socket) {
        socket.disconnect();
        socket = null;
    }
});

// Online logic
function syncGame() {
    if (isOnline && gameRunning) {
        if (isHost) {
            socket.emit('updateState', {
                roomCode,
                player1: { x: player1.x, y: player1.y, vx: player1.vx, vy: player1.vy, angle: player1.angle, boost: player1.boost, powerUp: player1.powerUp, powerUpTimer: player1.powerUpTimer },
                ball: { x: ball.x, y: ball.y, vx: ball.vx, vy: ball.vy },
                score,
                timeLeft
            });
        } else {
            socket.emit('updatePlayer', {
                roomCode,
                player: { x: player1.x, y: player1.y, vx: player1.vx, vy: player1.vy, angle: player1.angle, boost: player1.boost, powerUp: player1.powerUp, powerUpTimer: player1.powerUpTimer }
            });
        }
    }
}

if (socket) {
    socket.on('stateUpdate', (state) => {
        if (!isHost) {
            player2.x = state.player1.x;
            player2.y = state.player1.y;
            player2.vx = state.player1.vx;
            player2.vy = state.player1.vy;
            player2.angle = state.player1.angle;
            player2.boost = state.player1.boost;
            player2.powerUp = state.player1.powerUp;
            player2.powerUpTimer = state.player1.powerUpTimer;
            ball.x = state.ball.x;
            ball.y = state.ball.y;
            ball.vx = state.ball.vx;
            ball.vy = state.ball.vy;
            score = state.score;
            timeLeft = state.timeLeft;
            updateScore();
            timerElement.textContent = `${Math.floor(timeLeft / 60)}:${(timeLeft % 60).toString().padStart(2, '0')}`;
        } else {
            player2.x = state.player.x;
            player2.y = state.player.y;
            player2.vx = state.player.vx;
            player2.vy = state.player.vy;
            player2.angle = state.player.angle;
            player2.boost = state.player.boost;
            player2.powerUp = state.player.powerUp;
            player2.powerUpTimer = state.player.powerUpTimer;
        }
    });
    socket.on('playerDisconnected', () => {
        endGame();
        endMessage.textContent = 'O outro jogador desconectou.';
        endScreen.classList.remove('hidden');
    });
}

// Game loop
let lastFrameTime = performance.now();
const targetFPS = 60;
const frameTime = 1000 / targetFPS;

function gameLoop(currentTime) {
    if (!gameRunning || isPaused) return;

    const deltaTime = Math.min(currentTime - lastFrameTime, frameTime);
    lastFrameTime = currentTime;

    ctx.clearRect(0, 0, FIELD_WIDTH, FIELD_HEIGHT);
    drawField();

    if (!isOnline || isHost) {
        player1.playerUpdate(keys);
        if (isSinglePlayer) {
            player2.aiUpdate(ball);
        } else if (!isOnline) {
            player2.playerUpdate(keys);
        }
        ball.update();
        checkCollision(player1, ball);
        checkCollision(player2, ball);
        checkCarCollision(player1, player2);

        boostPads.forEach(pad => {
            pad.update();
            pad.checkCar(player1);
            pad.checkCar(player2);
            pad.draw();
        });

        powerUps.forEach(powerUp => {
            powerUp.update();
            powerUp.apply(player1);
            powerUp.apply(player2);
            powerUp.draw();
        });
    } else {
        player1.playerUpdate(keys);
    }

    if (goalTimer === 0) {
        const goal = checkGoal(ball);
        if (goal && (!isOnline || isHost)) {
            score[goal]++;
            updateScore();
            ball.vx = 0;
            ball.vy = 0;
            ball.x = goal === 'orange' ? 0 : FIELD_WIDTH;
            ball.y = FIELD_HEIGHT / 2;
            for (let i = 0; i < 60; i++) {
                particles.push(new Particle(ball.x, ball.y, Math.random() * 12 - 6, Math.random() * 12 - 6, 35, '#00ff00', 5));
            }
            if (navigator.vibrate) navigator.vibrate(200);
            goalTimer = 120;
            if (timeLeft < 0 && score.blue !== score.orange) {
                endGame();
            }
        }
    } else {
        goalTimer--;
        if (goalTimer === 0) {
            ball.reset();
            player1.x = FIELD_WIDTH * 0.125;
            player1.y = FIELD_HEIGHT / 2 - CAR_HEIGHT / 2;
            player1.vx = 0;
            player1.vy = 0;
            player1.angle = 0;
            player2.x = FIELD_WIDTH - FIELD_WIDTH * 0.125 - CAR_WIDTH;
            player2.y = FIELD_HEIGHT / 2 - CAR_HEIGHT / 2;
            player2.vx = 0;
            player2.vy = 0;
            player2.angle = Math.PI;
        }
        ctx.font = '10vmin Montserrat';
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = '#00ff00';
        ctx.shadowBlur = 25;
        ctx.textAlign = 'center';
        ctx.fillText('GOL!', FIELD_WIDTH / 2, FIELD_HEIGHT / 2);
    }

    player1.draw();
    player2.draw();
    ball.draw();

    particles.forEach(p => p.update());
    particles.forEach(p => p.draw());
    particles = particles.filter(p => p.life > 0);

    updateBoostBars();

    syncGame();

    requestAnimationFrame(gameLoop);
}

function startTimer() {
    timerInterval = setInterval(() => {
        if (isPaused) return;
        timeLeft--;
        if (timeLeft >= 0) {
            const minutes = Math.floor(timeLeft / 60);
            const seconds = timeLeft % 60;
            timerElement.textContent = `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
        } else {
            const otTime = -timeLeft;
            const minutes = Math.floor(otTime / 60);
            const seconds = otTime % 60;
            timerElement.textContent = `PR ${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
            if (score.blue !== score.orange) {
                endGame();
            }
        }
    }, 1000);
}

function updateScore() {
    scoreElement.textContent = `${score.blue} - ${score.orange}`;
}

function updateBoostBars() {
    player1BoostFill.style.width = `${(player1.boost / BOOST_MAX) * 100}%`;
    player2BoostFill.style.width = `${(player2.boost / BOOST_MAX) * 100}%`;
}

function startGame() {
    const gameElements = document.querySelectorAll('.game-element');
    gameElements.forEach(el => el.classList.remove('hidden'));

    document.documentElement.requestFullscreen().catch(err => console.log('Tela cheia não suportada:', err));

    gameRunning = true;
    isPaused = false;
    timeLeft = 180;
    score = { blue: 0, orange: 0 };
    updateScore();
    timerElement.textContent = '3:00';
    powerUpInfo.textContent = '';
    ball.reset();
    player1.x = FIELD_WIDTH * 0.125;
    player1.y = FIELD_HEIGHT / 2 - CAR_HEIGHT / 2;
    player1.vx = 0;
    player1.vy = 0;
    player1.angle = 0;
    player1.boost = BOOST_MAX;
    player1.powerUp = null;
    player1.powerUpTimer = 0;
    player2.x = FIELD_WIDTH - FIELD_WIDTH * 0.125 - CAR_WIDTH;
    player2.y = FIELD_HEIGHT / 2 - CAR_HEIGHT / 2;
    player2.vx = 0;
    player2.vy = 0;
    player2.angle = Math.PI;
    player2.boost = BOOST_MAX;
    player2.powerUp = null;
    player2.powerUpTimer = 0;
    particles = [];
    boostPads = [
        new BoostPad(FIELD_WIDTH * 0.2, FIELD_HEIGHT * 0.25),
        new BoostPad(FIELD_WIDTH * 0.2, FIELD_HEIGHT * 0.5),
        new BoostPad(FIELD_WIDTH * 0.2, FIELD_HEIGHT * 0.75),
        new BoostPad(FIELD_WIDTH * 0.8, FIELD_HEIGHT * 0.25),
        new BoostPad(FIELD_WIDTH * 0.8, FIELD_HEIGHT * 0.5),
        new BoostPad(FIELD_WIDTH * 0.8, FIELD_HEIGHT * 0.75),
        new BoostPad(FIELD_WIDTH / 2, FIELD_HEIGHT * 0.3),
        new BoostPad(FIELD_WIDTH / 2, FIELD_HEIGHT * 0.7)
    ];
    powerUps = [
        new PowerUp(FIELD_WIDTH * 0.3, FIELD_HEIGHT * 0.3, 'speed'),
        new PowerUp(FIELD_WIDTH * 0.3, FIELD_HEIGHT * 0.7, 'magnet'),
        new PowerUp(FIELD_WIDTH * 0.7, FIELD_HEIGHT * 0.3, 'speed'),
        new PowerUp(FIELD_WIDTH * 0.7, FIELD_HEIGHT * 0.7, 'magnet')
    ];
    goalTimer = 0;
    bgMusic.volume = settings.soundVolume;
    bgMusic.play().catch(err => console.error('Erro ao tocar música de fundo:', err));
    startTimer();
    requestAnimationFrame(gameLoop);
}

function endGame() {
    gameRunning = false;
    isPaused = false;
    pauseMenu.style.display = 'none';
    clearInterval(timerInterval);
    endScreen.classList.remove('hidden');
    if (score.blue > score.orange) {
        endMessage.textContent = 'Time Azul Vence!';
    } else if (score.orange > score.blue) {
        endMessage.textContent = 'Time Laranja Vence!';
    } else {
        endMessage.textContent = 'Empate!';
    }
    bgMusic.pause();
    if (socket) {
        socket.disconnect();
        socket = null;
    }
}

// Resize handler
window.addEventListener('resize', () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    FIELD_WIDTH = canvas.width;
    FIELD_HEIGHT = canvas.height;
});