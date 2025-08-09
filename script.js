// TANK: Arena Skirmish - Main Game Script
// Modular design for future extensibility

class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.isRunning = false;
        this.score = 0;
        this.startTime = 0;
        this.gameTime = 0;
        
        // Game objects
        this.player = null;
        this.enemies = [];
        this.bullets = [];
        this.obstacles = [];
        this.powerups = [];
        this.particles = [];
        this.bushes = [];
        this.endpoint = null;
        
        // Timers
        this.enemySpawnTimer = 0;
        this.powerupSpawnTimer = 0;
        
        // Input handling
        this.keys = {};
        this.mouse = { x: 0, y: 0 };
        this.joystick = { active: false, x: 0, y: 0 };
        
        // Mobile detection
        this.isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
        
        this.init();
    }
    
    init() {
        this.setupCanvas();
        this.setupEventListeners();
        this.createObstacles();
        this.createBushes();
        this.createEndpoint();
        if (this.isMobile) {
            document.getElementById('mobileControls').classList.remove('hidden');
        }
    }
    
    setupCanvas() {
        const maxWidth = window.innerWidth - 40;
        const maxHeight = window.innerHeight - 40;
        let canvasWidth = Math.min(maxWidth, 1200);
        let canvasHeight = canvasWidth / (16/9);
        
        if (canvasHeight > maxHeight) {
            canvasHeight = maxHeight;
            canvasWidth = canvasHeight * (16/9);
        }
        
        this.canvas.width = canvasWidth;
        this.canvas.height = canvasHeight;
    }
    
    setupEventListeners() {
        // Keyboard
        document.addEventListener('keydown', (e) => this.keys[e.code] = true);
        document.addEventListener('keyup', (e) => this.keys[e.code] = false);
        
        // Mouse
        this.canvas.addEventListener('mousemove', (e) => {
            const rect = this.canvas.getBoundingClientRect();
            this.mouse.x = e.clientX - rect.left;
            this.mouse.y = e.clientY - rect.top;
        });
        
        this.canvas.addEventListener('mousedown', (e) => {
            if (e.button === 0 && this.isRunning && this.player) {
                this.player.shoot(this.mouse.x, this.mouse.y);
            }
        });
        
        // Touch controls
        this.setupTouchControls();
        
        // UI buttons
        document.getElementById('startButton').addEventListener('click', () => this.startGame());
        document.getElementById('playAgainButton').addEventListener('click', () => this.startGame());
    }
    
    setupTouchControls() {
        const joystick = document.getElementById('virtualJoystick');
        const joystickKnob = document.getElementById('joystickKnob');
        
        if (joystick) {
            joystick.addEventListener('touchstart', (e) => {
                e.preventDefault();
                this.joystick.active = true;
                this.updateJoystick(e.touches[0]);
            });
            
            joystick.addEventListener('touchmove', (e) => {
                e.preventDefault();
                if (this.joystick.active) this.updateJoystick(e.touches[0]);
            });
            
            joystick.addEventListener('touchend', (e) => {
                e.preventDefault();
                this.joystick.active = false;
                this.joystick.x = 0;
                this.joystick.y = 0;
                joystickKnob.style.transform = 'translate(-50%, -50%)';
            });
        }
        
        // Canvas touch for shooting
        this.canvas.addEventListener('touchstart', (e) => {
            e.preventDefault();
            if (this.isRunning && this.player) {
                const rect = this.canvas.getBoundingClientRect();
                const touchX = e.touches[0].clientX - rect.left;
                const touchY = e.touches[0].clientY - rect.top;
                this.player.shoot(touchX, touchY);
            }
        });
    }
    
    updateJoystick(touch) {
        const rect = document.getElementById('joystickBase').getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        
        const deltaX = touch.clientX - centerX;
        const deltaY = touch.clientY - centerY;
        const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
        const maxDistance = rect.width / 2;
        
        if (distance <= maxDistance) {
            this.joystick.x = deltaX / maxDistance;
            this.joystick.y = deltaY / maxDistance;
            document.getElementById('joystickKnob').style.transform = 
                `translate(${deltaX - 20}px, ${deltaY - 20}px)`;
        } else {
            const angle = Math.atan2(deltaY, deltaX);
            this.joystick.x = Math.cos(angle);
            this.joystick.y = Math.sin(angle);
            const knobX = Math.cos(angle) * maxDistance;
            const knobY = Math.sin(angle) * maxDistance;
            document.getElementById('joystickKnob').style.transform = 
                `translate(${knobX - 20}px, ${knobY - 20}px)`;
        }
    }
    
    createObstacles() {
        this.obstacles = [];
        
        // Create strategic hideout areas and cover structures
        this.createHideouts();
        
        // Add some regular obstacles
        for (let i = 0; i < 4; i++) {
            let x, y, size = 40;
            let attempts = 0;
            
            do {
                x = Math.random() * (this.canvas.width - size * 2) + size;
                y = Math.random() * (this.canvas.height - size * 2) + size;
                attempts++;
            } while (attempts < 50 && this.isPositionOccupied(x, y, size));
            
            this.obstacles.push(new Obstacle(x, y, size, 'crate'));
        }
    }
    
    createHideouts() {
        const centerX = this.canvas.width / 2;
        const centerY = this.canvas.height / 2;
        
        // Corner bunkers - L-shaped hideouts in each corner
        this.createLShapedBunker(80, 80, 'top-left');
        this.createLShapedBunker(this.canvas.width - 80, 80, 'top-right');
        this.createLShapedBunker(80, this.canvas.height - 80, 'bottom-left');
        this.createLShapedBunker(this.canvas.width - 80, this.canvas.height - 80, 'bottom-right');
        
        // Central fortress - ring of walls with gaps for tactical movement
        this.createCentralFortress(centerX, centerY);
        
        // Side walls for cover along edges
        this.createSideWalls();
        
        // Destructible cover scattered around
        this.createDestructibleCover();
        
        // Green bushes for concealment
        this.createBushes();
    }
    
    createLShapedBunker(x, y, corner) {
        const wallSize = 30;
        const wallThickness = 15;
        
        switch (corner) {
            case 'top-left':
                // Horizontal wall
                this.obstacles.push(new Obstacle(x + 30, y, 60, wallThickness, 'bunker'));
                // Vertical wall
                this.obstacles.push(new Obstacle(x, y + 30, wallThickness, 60, 'bunker'));
                break;
            case 'top-right':
                // Horizontal wall
                this.obstacles.push(new Obstacle(x - 30, y, 60, wallThickness, 'bunker'));
                // Vertical wall
                this.obstacles.push(new Obstacle(x, y + 30, wallThickness, 60, 'bunker'));
                break;
            case 'bottom-left':
                // Horizontal wall
                this.obstacles.push(new Obstacle(x + 30, y, 60, wallThickness, 'bunker'));
                // Vertical wall
                this.obstacles.push(new Obstacle(x, y - 30, wallThickness, 60, 'bunker'));
                break;
            case 'bottom-right':
                // Horizontal wall
                this.obstacles.push(new Obstacle(x - 30, y, 60, wallThickness, 'bunker'));
                // Vertical wall
                this.obstacles.push(new Obstacle(x, y - 30, wallThickness, 60, 'bunker'));
                break;
        }
    }
    
    createCentralFortress(centerX, centerY) {
        const radius = 100;
        const wallLength = 50;
        const wallThickness = 20;
        const gapSize = 40;
        
        // Create 4 walls around center with gaps for entry/exit
        // Top wall
        this.obstacles.push(new Obstacle(centerX - wallLength/2, centerY - radius, wallLength, wallThickness, 'fortress'));
        this.obstacles.push(new Obstacle(centerX + wallLength/2, centerY - radius, wallLength, wallThickness, 'fortress'));
        
        // Bottom wall
        this.obstacles.push(new Obstacle(centerX - wallLength/2, centerY + radius, wallLength, wallThickness, 'fortress'));
        this.obstacles.push(new Obstacle(centerX + wallLength/2, centerY + radius, wallLength, wallThickness, 'fortress'));
        
        // Left wall
        this.obstacles.push(new Obstacle(centerX - radius, centerY - wallLength/2, wallThickness, wallLength, 'fortress'));
        this.obstacles.push(new Obstacle(centerX - radius, centerY + wallLength/2, wallThickness, wallLength, 'fortress'));
        
        // Right wall
        this.obstacles.push(new Obstacle(centerX + radius, centerY - wallLength/2, wallThickness, wallLength, 'fortress'));
        this.obstacles.push(new Obstacle(centerX + radius, centerY + wallLength/2, wallThickness, wallLength, 'fortress'));
    }
    
    createSideWalls() {
        const wallThickness = 15;
        const wallLength = 80;
        
        // Left side walls
        this.obstacles.push(new Obstacle(50, this.canvas.height * 0.3, wallThickness, wallLength, 'wall'));
        this.obstacles.push(new Obstacle(50, this.canvas.height * 0.7, wallThickness, wallLength, 'wall'));
        
        // Right side walls
        this.obstacles.push(new Obstacle(this.canvas.width - 50, this.canvas.height * 0.3, wallThickness, wallLength, 'wall'));
        this.obstacles.push(new Obstacle(this.canvas.width - 50, this.canvas.height * 0.7, wallThickness, wallLength, 'wall'));
        
        // Top side walls
        this.obstacles.push(new Obstacle(this.canvas.width * 0.3, 50, wallLength, wallThickness, 'wall'));
        this.obstacles.push(new Obstacle(this.canvas.width * 0.7, 50, wallLength, wallThickness, 'wall'));
        
        // Bottom side walls
        this.obstacles.push(new Obstacle(this.canvas.width * 0.3, this.canvas.height - 50, wallLength, wallThickness, 'wall'));
        this.obstacles.push(new Obstacle(this.canvas.width * 0.7, this.canvas.height - 50, wallLength, wallThickness, 'wall'));
    }
    
    createDestructibleCover() {
        // Add some destructible barriers scattered around
        const positions = [
            {x: this.canvas.width * 0.25, y: this.canvas.height * 0.25},
            {x: this.canvas.width * 0.75, y: this.canvas.height * 0.25},
            {x: this.canvas.width * 0.25, y: this.canvas.height * 0.75},
            {x: this.canvas.width * 0.75, y: this.canvas.height * 0.75},
            {x: this.canvas.width * 0.5, y: this.canvas.height * 0.2},
            {x: this.canvas.width * 0.5, y: this.canvas.height * 0.8}
        ];
        
        positions.forEach(pos => {
            if (!this.isPositionOccupied(pos.x, pos.y, 35)) {
                this.obstacles.push(new Obstacle(pos.x, pos.y, 35, 35, 'destructible'));
            }
        });
    }
    
    createBushes() {
        // Add green bushes for concealment - they don't block movement but provide visual cover
        const bushPositions = [
            {x: this.canvas.width * 0.15, y: this.canvas.height * 0.15},
            {x: this.canvas.width * 0.85, y: this.canvas.height * 0.15},
            {x: this.canvas.width * 0.15, y: this.canvas.height * 0.85},
            {x: this.canvas.width * 0.85, y: this.canvas.height * 0.85},
            {x: this.canvas.width * 0.35, y: this.canvas.height * 0.5},
            {x: this.canvas.width * 0.65, y: this.canvas.height * 0.5},
            {x: this.canvas.width * 0.5, y: this.canvas.height * 0.35},
            {x: this.canvas.width * 0.5, y: this.canvas.height * 0.65},
            {x: this.canvas.width * 0.2, y: this.canvas.height * 0.6},
            {x: this.canvas.width * 0.8, y: this.canvas.height * 0.4}
        ];
        
        bushPositions.forEach(pos => {
            if (!this.isPositionOccupied(pos.x, pos.y, 25)) {
                this.obstacles.push(new Obstacle(pos.x, pos.y, 30, 30, 'bush'));
            }
        });
    }
    
    isPositionOccupied(x, y, size) {
        const centerX = this.canvas.width / 2;
        const centerY = this.canvas.height / 2;
        const distToCenter = Math.sqrt((x - centerX) ** 2 + (y - centerY) ** 2);
        if (distToCenter < 100 + size) return true;
        
        for (let obstacle of this.obstacles) {
            const dist = Math.sqrt((x - obstacle.x) ** 2 + (y - obstacle.y) ** 2);
            if (dist < size + obstacle.size + 20) return true;
        }
        return false;
    }
    
    startGame() {
        document.getElementById('startScreen').classList.add('hidden');
        document.getElementById('gameOverScreen').classList.add('hidden');
        document.getElementById('hud').classList.remove('hidden');
        
        this.score = 0;
        this.startTime = Date.now();
        this.enemySpawnTimer = 0;
        this.powerupSpawnTimer = 0;
        
        this.enemies = [];
        this.bullets = [];
        this.powerups = [];
        this.particles = [];
        
        this.player = new Player(this.canvas.width / 2, this.canvas.height / 2);
        this.isRunning = true;
        this.gameLoop();
        this.updateHUD();
    }
    
    gameLoop() {
        if (!this.isRunning) return;
        
        this.gameTime = Date.now() - this.startTime;
        this.update();
        this.render();
        requestAnimationFrame(() => this.gameLoop());
    }
    
    update() {
        const deltaTime = 16; // Approximate 60fps
        
        if (this.player) this.player.update(deltaTime, this);
        this.enemies.forEach(enemy => enemy.update(deltaTime, this));
        this.bullets.forEach(bullet => bullet.update(deltaTime));
        this.powerups.forEach(powerup => powerup.update(deltaTime));
        this.particles.forEach(particle => particle.update(deltaTime));
        
        // Spawn enemies every 3 seconds
        this.enemySpawnTimer += deltaTime;
        if (this.enemySpawnTimer > 3000) {
            this.spawnEnemy();
            this.enemySpawnTimer = 0;
        }
        
        // Spawn powerups every 15 seconds
        this.powerupSpawnTimer += deltaTime;
        if (this.powerupSpawnTimer > 15000) {
            this.spawnPowerup();
            this.powerupSpawnTimer = 0;
        }
        
        // Update endpoint
        if (this.endpoint) {
            this.endpoint.update(deltaTime);
            
            // Check if player reached the endpoint
            if (this.player && this.endpoint.checkPlayerReached(this.player)) {
                this.gameVictory();
                return;
            }
        }
        
        // Update bush hiding effects
        this.updateBushHiding();
        
        this.handleCollisions();
        this.cleanup();
        this.updateHUD();
        
        if (this.player && this.player.health <= 0) {
            this.gameOver();
        }
    }
    
    spawnEnemy() {
        const side = Math.floor(Math.random() * 4);
        let x, y;
        
        switch (side) {
            case 0: x = Math.random() * this.canvas.width; y = -30; break;
            case 1: x = this.canvas.width + 30; y = Math.random() * this.canvas.height; break;
            case 2: x = Math.random() * this.canvas.width; y = this.canvas.height + 30; break;
            case 3: x = -30; y = Math.random() * this.canvas.height; break;
        }
        
        this.enemies.push(new Enemy(x, y));
    }
    
    spawnPowerup() {
        let x, y;
        let attempts = 0;
        
        do {
            x = Math.random() * (this.canvas.width - 60) + 30;
            y = Math.random() * (this.canvas.height - 60) + 30;
            attempts++;
        } while (attempts < 50 && this.isPositionOccupied(x, y, 30));
        
        const types = ['health', 'rapidfire', 'shield'];
        const type = types[Math.floor(Math.random() * types.length)];
        this.powerups.push(new Powerup(x, y, type));
    }
    
    handleCollisions() {
        // Player bullets vs enemies
        for (let i = this.bullets.length - 1; i >= 0; i--) {
            const bullet = this.bullets[i];
            if (bullet.owner !== 'player') continue;
            
            for (let j = this.enemies.length - 1; j >= 0; j--) {
                const enemy = this.enemies[j];
                if (this.checkCollision(bullet, enemy)) {
                    this.createExplosion(enemy.x, enemy.y, '#ff4444');
                    this.bullets.splice(i, 1);
                    this.enemies.splice(j, 1);
                    this.score += 100;
                    break;
                }
            }
        }
        
        // Enemy bullets vs player
        if (this.player && !this.player.isInvulnerable()) {
            for (let i = this.bullets.length - 1; i >= 0; i--) {
                const bullet = this.bullets[i];
                if (bullet.owner !== 'enemy') continue;
                
                if (this.checkCollision(bullet, this.player)) {
                    this.player.takeDamage();
                    this.createExplosion(this.player.x, this.player.y, '#ffff44');
                    this.bullets.splice(i, 1);
                }
            }
        }
        
        // Player vs powerups
        if (this.player) {
            for (let i = this.powerups.length - 1; i >= 0; i--) {
                const powerup = this.powerups[i];
                if (this.checkCollision(this.player, powerup)) {
                    this.player.applyPowerup(powerup.type);
                    this.powerups.splice(i, 1);
                }
            }
        }
        
        // Bullets vs obstacles
        for (let i = this.bullets.length - 1; i >= 0; i--) {
            const bullet = this.bullets[i];
            for (let j = this.obstacles.length - 1; j >= 0; j--) {
                const obstacle = this.obstacles[j];
                if (this.checkCollision(bullet, obstacle)) {
                    // Remove bullet
                    this.bullets.splice(i, 1);
                    
                    // Handle destructible obstacles
                    if (obstacle.takeDamage()) {
                        // Obstacle destroyed - create debris particles
                        this.createExplosion(obstacle.x, obstacle.y, '#8B4513');
                        this.obstacles.splice(j, 1);
                        
                        // Award points for destroying cover
                        if (bullet.owner === 'player') {
                            this.score += 25;
                        }
                    }
                    break;
                }
            }
        }
    }
    
    checkCollision(obj1, obj2) {
        // Handle rectangular obstacles (with width/height) vs circular objects
        if (obj2.width !== undefined && obj2.height !== undefined) {
            // Rectangle vs circle collision
            const circleX = obj1.x;
            const circleY = obj1.y;
            const circleRadius = obj1.size / 2;
            
            const rectX = obj2.x - obj2.width / 2;
            const rectY = obj2.y - obj2.height / 2;
            const rectWidth = obj2.width;
            const rectHeight = obj2.height;
            
            // Find the closest point on the rectangle to the circle
            const closestX = Math.max(rectX, Math.min(circleX, rectX + rectWidth));
            const closestY = Math.max(rectY, Math.min(circleY, rectY + rectHeight));
            
            // Calculate distance between circle center and closest point
            const dx = circleX - closestX;
            const dy = circleY - closestY;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            return distance < circleRadius;
        } else {
            // Circle vs circle collision (original logic)
            const dx = obj1.x - obj2.x;
            const dy = obj1.y - obj2.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            return distance < (obj1.size + obj2.size) / 2;
        }
    }
    
    createBushes() {
        // Create bushes scattered around the battlefield for hiding
        const bushPositions = [
            { x: this.canvas.width * 0.2, y: this.canvas.height * 0.3 },
            { x: this.canvas.width * 0.4, y: this.canvas.height * 0.7 },
            { x: this.canvas.width * 0.6, y: this.canvas.height * 0.2 },
            { x: this.canvas.width * 0.8, y: this.canvas.height * 0.6 },
            { x: this.canvas.width * 0.3, y: this.canvas.height * 0.8 },
            { x: this.canvas.width * 0.7, y: this.canvas.height * 0.4 },
            { x: this.canvas.width * 0.15, y: this.canvas.height * 0.6 },
            { x: this.canvas.width * 0.85, y: this.canvas.height * 0.3 }
        ];
        
        for (let pos of bushPositions) {
            if (!this.isPositionOccupied(pos.x, pos.y, 40)) {
                const size = 35 + Math.random() * 20; // Vary bush sizes
                this.bushes.push(new Bush(pos.x, pos.y, size));
            }
        }
    }
    
    createEndpoint() {
        // Place endpoint in the top-right corner
        const x = this.canvas.width - 80;
        const y = 80;
        this.endpoint = new EndPoint(x, y, 60);
    }
    
    updateBushHiding() {
        // Update bush hiding effects for player and enemies
        this.bushes.forEach(bush => {
            bush.isHidingPlayer = false;
            if (this.player && bush.providesConcealment(this.player)) {
                bush.isHidingPlayer = true;
                // Player gets slight damage reduction when hidden
                this.player.isHidden = true;
            }
        });
        
        // Reset player hidden status if not in any bush
        if (this.player) {
            this.player.isHidden = this.bushes.some(bush => bush.providesConcealment(this.player));
        }
    }
    
    gameVictory() {
        this.isRunning = false;
        document.getElementById('hud').classList.add('hidden');
        
        // Create victory screen
        const victoryScreen = document.createElement('div');
        victoryScreen.className = 'overlay';
        victoryScreen.innerHTML = `
            <div class="overlay-content">
                <h1 style="color: #00ff00;">MISSION COMPLETE!</h1>
                <div id="victoryStats">
                    <p>Final Score: <span style="color: #ffff00;">${this.score}</span></p>
                    <p>Time: <span style="color: #ffff00;">${Math.floor(this.gameTime / 60000)}:${Math.floor((this.gameTime % 60000) / 1000).toString().padStart(2, '0')}</span></p>
                    <p style="color: #00ffff;">You successfully reached the finish line!</p>
                </div>
                <button id="playAgainVictory" class="game-button">Play Again</button>
            </div>
        `;
        
        document.body.appendChild(victoryScreen);
        
        // Add event listener for play again button
        document.getElementById('playAgainVictory').addEventListener('click', () => {
            document.body.removeChild(victoryScreen);
            this.startGame();
        });
    }
    
    createExplosion(x, y, color) {
        for (let i = 0; i < 8; i++) {
            const angle = (i / 8) * Math.PI * 2;
            const speed = Math.random() * 100 + 50;
            this.particles.push(new Particle(x, y, angle, speed, color));
        }
    }
    
    cleanup() {
        this.bullets = this.bullets.filter(bullet => 
            bullet.x > -10 && bullet.x < this.canvas.width + 10 &&
            bullet.y > -10 && bullet.y < this.canvas.height + 10 &&
            bullet.life > 0
        );
        
        this.enemies = this.enemies.filter(enemy =>
            enemy.x > -100 && enemy.x < this.canvas.width + 100 &&
            enemy.y > -100 && enemy.y < this.canvas.height + 100
        );
        
        this.particles = this.particles.filter(particle => particle.life > 0);
        this.powerups = this.powerups.filter(powerup => powerup.life > 0);
    }
    
    render() {
        // Battlefield background
        this.renderBattlefieldBackground();
        
        // Render endpoint first (behind everything)
        if (this.endpoint) this.endpoint.render(this.ctx);
        
        // Render bushes (behind units)
        this.bushes.forEach(bush => bush.render(this.ctx));
        
        this.obstacles.forEach(obstacle => obstacle.render(this.ctx));
        this.powerups.forEach(powerup => powerup.render(this.ctx));
        if (this.player) this.player.render(this.ctx);
        this.enemies.forEach(enemy => enemy.render(this.ctx));
        this.bullets.forEach(bullet => bullet.render(this.ctx));
        this.particles.forEach(particle => particle.render(this.ctx));
    }
    
    renderBattlefieldBackground() {
        // Base terrain color
        this.ctx.fillStyle = '#2d4a2b';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        
        // Add dirt patches
        this.ctx.fillStyle = '#3a2f1a';
        for (let i = 0; i < 15; i++) {
            const x = (i * 123 + 50) % this.canvas.width;
            const y = (i * 87 + 30) % this.canvas.height;
            const size = 30 + (i * 7) % 40;
            this.ctx.beginPath();
            this.ctx.arc(x, y, size, 0, Math.PI * 2);
            this.ctx.fill();
        }
        
        // Add mud patches
        this.ctx.fillStyle = '#1a1a0d';
        for (let i = 0; i < 10; i++) {
            const x = (i * 157 + 100) % this.canvas.width;
            const y = (i * 113 + 80) % this.canvas.height;
            const width = 40 + (i * 5) % 30;
            const height = 20 + (i * 3) % 15;
            this.ctx.fillRect(x, y, width, height);
        }
        
        // Add scattered rocks
        this.ctx.fillStyle = '#4a4a4a';
        for (let i = 0; i < 20; i++) {
            const x = (i * 97 + 25) % this.canvas.width;
            const y = (i * 73 + 60) % this.canvas.height;
            const size = 3 + (i * 2) % 8;
            this.ctx.beginPath();
            this.ctx.arc(x, y, size, 0, Math.PI * 2);
            this.ctx.fill();
        }
        
        // Add tire tracks
        this.ctx.strokeStyle = '#1a1a0d';
        this.ctx.lineWidth = 8;
        this.ctx.setLineDash([10, 5]);
        for (let i = 0; i < 5; i++) {
            const startX = (i * 200) % this.canvas.width;
            const startY = (i * 150 + 100) % this.canvas.height;
            const endX = startX + 150;
            const endY = startY + (i % 2 === 0 ? 50 : -50);
            this.ctx.beginPath();
            this.ctx.moveTo(startX, startY);
            this.ctx.lineTo(endX, endY);
            this.ctx.stroke();
        }
        this.ctx.setLineDash([]);
    }
    
    updateHUD() {
        document.getElementById('score').textContent = this.score;
        
        const minutes = Math.floor(this.gameTime / 60000);
        const seconds = Math.floor((this.gameTime % 60000) / 1000);
        document.getElementById('timeDisplay').textContent = 
            `${minutes}:${seconds.toString().padStart(2, '0')}`;
        
        const healthPoints = document.querySelectorAll('.health-point');
        healthPoints.forEach((point, index) => {
            if (this.player && index < this.player.health) {
                point.classList.add('active');
            } else {
                point.classList.remove('active');
            }
        });
        
        if (this.player && this.player.activePowerup) {
            document.getElementById('powerupText').textContent = 
                this.player.activePowerup.type.charAt(0).toUpperCase() + 
                this.player.activePowerup.type.slice(1);
        } else {
            document.getElementById('powerupText').textContent = 'None';
        }
    }
    
    gameOver() {
        this.isRunning = false;
        document.getElementById('gameOverScreen').classList.remove('hidden');
        document.getElementById('hud').classList.add('hidden');
        
        document.getElementById('finalScore').textContent = this.score;
        const minutes = Math.floor(this.gameTime / 60000);
        const seconds = Math.floor((this.gameTime % 60000) / 1000);
        document.getElementById('finalTime').textContent = 
            `${minutes}:${seconds.toString().padStart(2, '0')}`;
    }
}

// Initialize game when page loads
let game;
window.addEventListener('load', () => {
    game = new Game();
});
