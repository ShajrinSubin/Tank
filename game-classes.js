// Additional game classes for TANK: Arena Skirmish

// Player class
class Player {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.size = 30;
        this.speed = 200;
        this.health = 3;
        this.maxHealth = 3;
        this.angle = 0;
        this.aimAngle = 0; // Separate angle for aiming/shooting
        this.rotationSpeed = 3; // radians per second
        this.shootCooldown = 0;
        this.normalShootDelay = 300;
        this.shootDelay = this.normalShootDelay;
        this.activePowerup = null;
        this.invulnerabilityTime = 0;
    }
    
    update(deltaTime, game) {
        // Tank rotation (A/D or Left/Right arrows)
        let rotationInput = 0;
        if (game.keys['KeyA'] || game.keys['ArrowLeft']) rotationInput -= 1;
        if (game.keys['KeyD'] || game.keys['ArrowRight']) rotationInput += 1;
        
        // Tank movement (W/S or Up/Down arrows)
        let moveInput = 0;
        if (game.keys['KeyW'] || game.keys['ArrowUp']) moveInput += 1;
        if (game.keys['KeyS'] || game.keys['ArrowDown']) moveInput -= 1;
        
        // Mobile joystick input
        if (game.joystick.active) {
            // Use joystick for both rotation and movement
            const joystickAngle = Math.atan2(game.joystick.y, game.joystick.x);
            const joystickMagnitude = Math.sqrt(game.joystick.x * game.joystick.x + game.joystick.y * game.joystick.y);
            
            if (joystickMagnitude > 0.1) {
                // Smoothly rotate towards joystick direction
                let angleDiff = joystickAngle - this.angle;
                // Normalize angle difference to [-π, π]
                while (angleDiff > Math.PI) angleDiff -= 2 * Math.PI;
                while (angleDiff < -Math.PI) angleDiff += 2 * Math.PI;
                
                // Apply rotation based on angle difference
                rotationInput = Math.sign(angleDiff) * Math.min(Math.abs(angleDiff) * 2, 1);
                moveInput = joystickMagnitude;
            }
        }
        
        // Apply rotation
        this.rotationSpeed = 3; // radians per second
        this.angle += rotationInput * this.rotationSpeed * (deltaTime / 1000);
        
        // Apply movement in the direction the tank is facing
        const moveDistance = moveInput * this.speed * (deltaTime / 1000);
        const newX = this.x + Math.cos(this.angle) * moveDistance;
        const newY = this.y + Math.sin(this.angle) * moveDistance;
        
        // Check bounds and obstacles
        if (this.canMoveTo(newX, this.y, game)) this.x = newX;
        if (this.canMoveTo(this.x, newY, game)) this.y = newY;
        
        // For desktop, still allow mouse aiming for shooting (but not tank rotation)
        if (!game.isMobile) {
            this.aimAngle = Math.atan2(game.mouse.y - this.y, game.mouse.x - this.x);
        } else {
            this.aimAngle = this.angle; // On mobile, shoot in the direction tank is facing
        }
        
        this.shootCooldown = Math.max(0, this.shootCooldown - deltaTime);
        this.invulnerabilityTime = Math.max(0, this.invulnerabilityTime - deltaTime);
        
        if (this.activePowerup) {
            this.activePowerup.duration -= deltaTime;
            if (this.activePowerup.duration <= 0) {
                this.removePowerup();
            }
        }
    }
    
    canMoveTo(x, y, game) {
        if (x < this.size/2 || x > game.canvas.width - this.size/2 ||
            y < this.size/2 || y > game.canvas.height - this.size/2) {
            return false;
        }
        
        // Check obstacles
        for (let obstacle of game.obstacles) {
            // Handle rectangular obstacles
            if (obstacle.width !== undefined && obstacle.height !== undefined) {
                const tankRadius = this.size / 2;
                const rectX = obstacle.x - obstacle.width / 2;
                const rectY = obstacle.y - obstacle.height / 2;
                const rectWidth = obstacle.width;
                const rectHeight = obstacle.height;
                
                // Find the closest point on the rectangle to the tank
                const closestX = Math.max(rectX, Math.min(x, rectX + rectWidth));
                const closestY = Math.max(rectY, Math.min(y, rectY + rectHeight));
                
                // Calculate distance between tank center and closest point
                const dx = x - closestX;
                const dy = y - closestY;
                const distance = Math.sqrt(dx * dx + dy * dy);
                
                if (distance < tankRadius) {
                    return false;
                }
            } else {
                // Handle circular obstacles (legacy)
                const dx = x - obstacle.x;
                const dy = y - obstacle.y;
                const distance = Math.sqrt(dx * dx + dy * dy);
                if (distance < (this.size + obstacle.size) / 2) {
                    return false;
                }
            }
        }
        return true;
    }
    
    shoot(targetX, targetY) {
        if (this.shootCooldown > 0) return;
        
        // For desktop: calculate aim angle from mouse position
        // For mobile: use tank's current facing direction
        let shootAngle;
        if (targetX !== undefined && targetY !== undefined) {
            shootAngle = Math.atan2(targetY - this.y, targetX - this.x);
            this.aimAngle = shootAngle; // Update aim angle for desktop
        } else {
            shootAngle = this.aimAngle; // Use current aim angle
        }
        
        const bullet = new Bullet(
            this.x + Math.cos(shootAngle) * this.size/2,
            this.y + Math.sin(shootAngle) * this.size/2,
            shootAngle,
            'player'
        );
        
        game.bullets.push(bullet);
        this.shootCooldown = this.shootDelay;
    }
    
    takeDamage() {
        if (this.isInvulnerable()) return;
        this.health--;
        this.invulnerabilityTime = 1000;
    }
    
    isInvulnerable() {
        return this.invulnerabilityTime > 0 || 
               (this.activePowerup && this.activePowerup.type === 'shield');
    }
    
    applyPowerup(type) {
        switch (type) {
            case 'health':
                this.health = Math.min(this.maxHealth, this.health + 1);
                break;
            case 'rapidfire':
                this.activePowerup = { type: 'rapidfire', duration: 10000 };
                this.shootDelay = this.normalShootDelay / 3;
                break;
            case 'shield':
                this.activePowerup = { type: 'shield', duration: 8000 };
                break;
        }
    }
    
    removePowerup() {
        if (this.activePowerup && this.activePowerup.type === 'rapidfire') {
            this.shootDelay = this.normalShootDelay;
        }
        this.activePowerup = null;
    }
    
    render(ctx) {
        const alpha = this.isInvulnerable() ? 0.5 : 1;
        ctx.globalAlpha = alpha;
        
        // Draw tank body (rotates with movement)
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);
        
        ctx.fillStyle = '#00ff00';
        ctx.fillRect(-this.size/2, -this.size/3, this.size, this.size/1.5);
        
        // Tank tracks/treads
        ctx.fillStyle = '#006600';
        ctx.fillRect(-this.size/2, -this.size/2, this.size, 4);
        ctx.fillRect(-this.size/2, this.size/2 - 4, this.size, 4);
        
        ctx.restore();
        
        // Draw turret (rotates independently for aiming)
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.aimAngle);
        
        // Turret base
        ctx.fillStyle = '#00dd00';
        ctx.beginPath();
        ctx.arc(0, 0, this.size/3, 0, Math.PI * 2);
        ctx.fill();
        
        // Gun barrel
        ctx.fillStyle = '#00cc00';
        ctx.fillRect(this.size/4, -2, this.size/2, 4);
        
        ctx.restore();
        
        // Shield effect
        if (this.activePowerup && this.activePowerup.type === 'shield') {
            ctx.save();
            ctx.translate(this.x, this.y);
            ctx.strokeStyle = '#00ffff';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(0, 0, this.size/2 + 5, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }
        
        ctx.globalAlpha = 1; // Reset alpha
    }
}

// Enemy class
class Enemy {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.size = 25;
        this.speed = 50;
        this.angle = 0;
        this.shootCooldown = 0;
        this.shootDelay = 2000 + Math.random() * 2000;
    }
    
    update(deltaTime, game) {
        if (!game.player) return;
        
        const dx = game.player.x - this.x;
        const dy = game.player.y - this.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        if (distance > 0) {
            const moveX = (dx / distance) * this.speed * (deltaTime / 1000);
            const moveY = (dy / distance) * this.speed * (deltaTime / 1000);
            
            if (this.canMoveTo(this.x + moveX, this.y, game)) this.x += moveX;
            if (this.canMoveTo(this.x, this.y + moveY, game)) this.y += moveY;
            
            this.angle = Math.atan2(dy, dx);
        }
        
        this.shootCooldown -= deltaTime;
        if (this.shootCooldown <= 0 && distance < 300) {
            this.shoot(game);
            this.shootCooldown = this.shootDelay;
        }
    }
    
    canMoveTo(x, y, game) {
        for (let obstacle of game.obstacles) {
            const dx = x - obstacle.x;
            const dy = y - obstacle.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            if (distance < (this.size + obstacle.size) / 2) {
                return false;
            }
        }
        return true;
    }
    
    shoot(game) {
        const bullet = new Bullet(
            this.x + Math.cos(this.angle) * this.size/2,
            this.y + Math.sin(this.angle) * this.size/2,
            this.angle,
            'enemy'
        );
        game.bullets.push(bullet);
    }
    
    render(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);
        
        ctx.fillStyle = '#ff4444';
        ctx.fillRect(-this.size/2, -this.size/3, this.size, this.size/1.5);
        
        ctx.fillStyle = '#cc0000';
        ctx.fillRect(this.size/3, -2, this.size/2, 4);
        
        ctx.restore();
    }
}

// Bullet class
class Bullet {
    constructor(x, y, angle, owner) {
        this.x = x;
        this.y = y;
        this.angle = angle;
        this.speed = 400;
        this.size = 4;
        this.owner = owner;
        this.life = 3000;
    }
    
    update(deltaTime) {
        this.x += Math.cos(this.angle) * this.speed * (deltaTime / 1000);
        this.y += Math.sin(this.angle) * this.speed * (deltaTime / 1000);
        this.life -= deltaTime;
    }
    
    render(ctx) {
        ctx.fillStyle = this.owner === 'player' ? '#ffff00' : '#ff8800';
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
    }
}

// Obstacle class - Enhanced for different cover types
class Obstacle {
    constructor(x, y, width, height = null, type = 'crate') {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height || width; // If height not specified, make it square
        this.size = Math.max(width, this.height); // For collision detection
        this.type = type;
        this.health = this.getHealthByType();
        this.maxHealth = this.health;
    }
    
    getHealthByType() {
        switch (this.type) {
            case 'destructible': return 3; // Can be destroyed by bullets
            case 'crate': return 1; // Weak cover
            case 'wall': return -1; // Indestructible
            case 'bunker': return -1; // Indestructible
            case 'fortress': return -1; // Indestructible
            default: return 1;
        }
    }
    
    takeDamage() {
        if (this.health > 0) {
            this.health--;
            return this.health <= 0; // Return true if destroyed
        }
        return false;
    }
    
    render(ctx) {
        ctx.save();
        
        switch (this.type) {
            case 'bunker':
                this.renderBunker(ctx);
                break;
            case 'fortress':
                this.renderFortress(ctx);
                break;
            case 'wall':
                this.renderWall(ctx);
                break;
            case 'destructible':
                this.renderDestructible(ctx);
                break;
            case 'crate':
            default:
                this.renderCrate(ctx);
                break;
        }
        
        ctx.restore();
    }
    
    renderBunker(ctx) {
        // Reinforced concrete bunker - gray with darker edges
        ctx.fillStyle = '#555';
        ctx.fillRect(this.x - this.width/2, this.y - this.height/2, this.width, this.height);
        
        // Reinforcement lines
        ctx.strokeStyle = '#333';
        ctx.lineWidth = 3;
        ctx.strokeRect(this.x - this.width/2, this.y - this.height/2, this.width, this.height);
        
        // Corner reinforcements
        ctx.fillStyle = '#333';
        const cornerSize = 8;
        ctx.fillRect(this.x - this.width/2, this.y - this.height/2, cornerSize, cornerSize);
        ctx.fillRect(this.x + this.width/2 - cornerSize, this.y - this.height/2, cornerSize, cornerSize);
        ctx.fillRect(this.x - this.width/2, this.y + this.height/2 - cornerSize, cornerSize, cornerSize);
        ctx.fillRect(this.x + this.width/2 - cornerSize, this.y + this.height/2 - cornerSize, cornerSize, cornerSize);
    }
    
    renderFortress(ctx) {
        // Stone fortress wall - light gray with texture
        ctx.fillStyle = '#777';
        ctx.fillRect(this.x - this.width/2, this.y - this.height/2, this.width, this.height);
        
        // Stone texture lines
        ctx.strokeStyle = '#999';
        ctx.lineWidth = 1;
        for (let i = 0; i < 3; i++) {
            const offsetY = (i - 1) * (this.height / 3);
            ctx.beginPath();
            ctx.moveTo(this.x - this.width/2, this.y + offsetY);
            ctx.lineTo(this.x + this.width/2, this.y + offsetY);
            ctx.stroke();
        }
        
        // Border
        ctx.strokeStyle = '#555';
        ctx.lineWidth = 2;
        ctx.strokeRect(this.x - this.width/2, this.y - this.height/2, this.width, this.height);
    }
    
    renderWall(ctx) {
        // Simple concrete wall - medium gray
        ctx.fillStyle = '#666';
        ctx.fillRect(this.x - this.width/2, this.y - this.height/2, this.width, this.height);
        
        // Wall pattern
        ctx.strokeStyle = '#888';
        ctx.lineWidth = 1;
        const segments = Math.floor(Math.max(this.width, this.height) / 20);
        for (let i = 1; i < segments; i++) {
            if (this.width > this.height) {
                // Horizontal wall - vertical lines
                const x = this.x - this.width/2 + (i * this.width / segments);
                ctx.beginPath();
                ctx.moveTo(x, this.y - this.height/2);
                ctx.lineTo(x, this.y + this.height/2);
                ctx.stroke();
            } else {
                // Vertical wall - horizontal lines
                const y = this.y - this.height/2 + (i * this.height / segments);
                ctx.beginPath();
                ctx.moveTo(this.x - this.width/2, y);
                ctx.lineTo(this.x + this.width/2, y);
                ctx.stroke();
            }
        }
        
        ctx.strokeStyle = '#444';
        ctx.lineWidth = 2;
        ctx.strokeRect(this.x - this.width/2, this.y - this.height/2, this.width, this.height);
    }
    
    renderDestructible(ctx) {
        // Destructible barrier - changes appearance based on damage
        const damageRatio = this.health / this.maxHealth;
        
        if (damageRatio > 0.66) {
            ctx.fillStyle = '#8B4513'; // Brown - intact
        } else if (damageRatio > 0.33) {
            ctx.fillStyle = '#A0522D'; // Lighter brown - damaged
        } else {
            ctx.fillStyle = '#CD853F'; // Tan - heavily damaged
        }
        
        ctx.fillRect(this.x - this.width/2, this.y - this.height/2, this.width, this.height);
        
        // Damage cracks
        if (damageRatio < 1) {
            ctx.strokeStyle = '#654321';
            ctx.lineWidth = 2;
            ctx.beginPath();
            // Random-looking cracks based on damage
            const cracks = Math.floor((1 - damageRatio) * 4);
            for (let i = 0; i < cracks; i++) {
                const startX = this.x - this.width/2 + Math.random() * this.width;
                const startY = this.y - this.height/2 + Math.random() * this.height;
                const endX = startX + (Math.random() - 0.5) * 20;
                const endY = startY + (Math.random() - 0.5) * 20;
                ctx.moveTo(startX, startY);
                ctx.lineTo(endX, endY);
            }
            ctx.stroke();
        }
        
        ctx.strokeStyle = '#654321';
        ctx.lineWidth = 2;
        ctx.strokeRect(this.x - this.width/2, this.y - this.height/2, this.width, this.height);
    }
    
    renderCrate(ctx) {
        // Wooden crate
        ctx.fillStyle = '#8B4513';
        ctx.fillRect(this.x - this.width/2, this.y - this.height/2, this.width, this.height);
        
        // Wood grain lines
        ctx.strokeStyle = '#654321';
        ctx.lineWidth = 1;
        for (let i = 0; i < 3; i++) {
            const y = this.y - this.height/2 + (i + 1) * (this.height / 4);
            ctx.beginPath();
            ctx.moveTo(this.x - this.width/2, y);
            ctx.lineTo(this.x + this.width/2, y);
            ctx.stroke();
        }
        
        // Metal bands
        ctx.strokeStyle = '#444';
        ctx.lineWidth = 3;
        ctx.strokeRect(this.x - this.width/2, this.y - this.height/2, this.width, this.height);
        
        // Corner nails
        ctx.fillStyle = '#222';
        const nailSize = 3;
        ctx.fillRect(this.x - this.width/2 + 5, this.y - this.height/2 + 5, nailSize, nailSize);
        ctx.fillRect(this.x + this.width/2 - 8, this.y - this.height/2 + 5, nailSize, nailSize);
        ctx.fillRect(this.x - this.width/2 + 5, this.y + this.height/2 - 8, nailSize, nailSize);
        ctx.fillRect(this.x + this.width/2 - 8, this.y + this.height/2 - 8, nailSize, nailSize);
    }
}

// Powerup class
class Powerup {
    constructor(x, y, type) {
        this.x = x;
        this.y = y;
        this.type = type;
        this.size = 20;
        this.life = 10000;
        this.bobOffset = Math.random() * Math.PI * 2;
        this.originalY = y;
    }
    
    update(deltaTime) {
        this.life -= deltaTime;
        this.y = this.originalY + Math.sin(Date.now() * 0.003 + this.bobOffset) * 5;
    }
    
    render(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        
        ctx.shadowColor = this.getColor();
        ctx.shadowBlur = 10;
        
        ctx.fillStyle = this.getColor();
        ctx.beginPath();
        ctx.arc(0, 0, this.size, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.fillStyle = '#000';
        ctx.font = '16px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.getSymbol(), 0, 0);
        
        ctx.restore();
    }
    
    getColor() {
        switch (this.type) {
            case 'health': return '#ff0000';
            case 'rapidfire': return '#ffff00';
            case 'shield': return '#00ffff';
            default: return '#ffffff';
        }
    }
    
    getSymbol() {
        switch (this.type) {
            case 'health': return '+';
            case 'rapidfire': return '⚡';
            case 'shield': return '🛡';
            default: return '?';
        }
    }
}

// Particle class
class Particle {
    constructor(x, y, angle, speed, color) {
        this.x = x;
        this.y = y;
        this.angle = angle;
        this.speed = speed;
        this.color = color;
        this.life = 500;
        this.maxLife = 500;
        this.size = Math.random() * 3 + 1;
    }
    
    update(deltaTime) {
        this.x += Math.cos(this.angle) * this.speed * (deltaTime / 1000);
        this.y += Math.sin(this.angle) * this.speed * (deltaTime / 1000);
        this.life -= deltaTime;
        this.speed *= 0.98;
    }
    
    render(ctx) {
        const alpha = this.life / this.maxLife;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}
