import Phaser from "phaser";

const WORLD_WIDTH = 2200;
const FLOOR_TOP = 250;
const FLOOR_BOTTOM = 430;

function makePixelFighter(scene, key, pose = "idle", enemy = false) {
  const g = scene.make.graphics({ x: 0, y: 0, add: false });
  const skin = enemy ? 0xd99a70 : 0xf0bd91;
  const hair = enemy ? 0x39251e : 0x4b2b1c;
  const suit = enemy ? 0x343b4b : 0xf2f0e8;
  const trim = enemy ? 0xc54d3c : 0x171c2b;
  const px = 4;
  const block = (x, y, w, h, color) => { g.fillStyle(color, 1); g.fillRect(x * px, y * px, w * px, h * px); };

  // Silhueta provisória em blocos; será substituída pelo sprite sheet definitivo do Noah.
  block(5, 1, 5, 1, hair); block(4, 2, 7, 3, hair);
  block(5, 4, 5, 4, skin); block(6, 5, 1, 1, 0x241a17);
  block(9, 5, 1, 1, 0x241a17); block(7, 7, 2, 1, 0x9e4b43);
  block(4, 9, 7, 2, suit); block(5, 11, 5, 3, suit);
  block(4, 10, 1, 3, trim); block(10, 10, 1, 3, trim);
  block(6, 13, 3, 1, trim);

  if (pose === "punch") {
    block(10, 10, 4, 2, suit); block(13, 9, 2, 2, skin);
    block(3, 11, 2, 2, suit);
  } else if (pose === "kick" || pose === "jump") {
    block(10, 11, 4, 1, suit); block(13, 10, 2, 1, skin);
    block(5, 14, 2, 1, suit); block(6, 15, 2, 1, trim);
  } else if (pose === "run1") {
    block(3, 11, 2, 1, suit); block(2, 12, 2, 1, skin);
    block(9, 14, 3, 1, suit); block(11, 15, 2, 1, trim);
    block(4, 14, 2, 1, suit); block(3, 15, 2, 1, trim);
  } else if (pose === "run2") {
    block(3, 10, 2, 1, suit); block(2, 9, 2, 1, skin);
    block(8, 14, 2, 1, suit); block(7, 15, 2, 1, trim);
    block(5, 14, 2, 1, suit); block(6, 15, 2, 1, trim);
  } else if (pose === "hurt") {
    block(2, 10, 2, 2, suit); block(1, 9, 1, 2, skin);
  } else {
    block(4, 14, 2, 2, suit); block(3, 16, 3, 1, trim);
    block(9, 14, 2, 2, suit); block(9, 16, 3, 1, trim);
  }

  g.generateTexture(key, 64, 72);
  g.destroy();
}

export class BeatEmUpScene extends Phaser.Scene {
  constructor() {
    super("BeatEmUp");
    this.playerState = "idle";
    this.lastAttack = 0;
    this.lastSpecial = 0;
    this.exp = 0;
    this.level = 1;
    this.hp = 100;
    this.jumpZ = 0;
    this.jumpVelocity = 0;
    this.invulnerableUntil = 0;
    this.enemies = [];
    this.facing = 1;
  }

  create() {
    this.drawStreet();
    ["idle", "run1", "run2", "punch", "kick", "jump", "hurt"].forEach(p => makePixelFighter(this, "noah-" + p, p));
    makePixelFighter(this, "enemy-idle", "idle", true);
    makePixelFighter(this, "enemy-hurt", "hurt", true);

    this.player = this.add.sprite(150, 350, "noah-idle").setOrigin(0.5, 0.88);
    this.player.setScale(1.35);
    this.player.setDepth(350);
    this.playerData = { x: 150, y: 350, speed: 210, alive: true };

    this.cursors = this.input.keyboard.createCursorKeys();
    this.controlMap = this.controlMap || { left: "A", right: "D", up: "W", down: "S", jump: "SPACE", attack: "J", special: "K", run: "SHIFT" };
    this.keys = this.input.keyboard.addKeys("W,A,S,D,LEFT,RIGHT,UP,DOWN,SHIFT,SPACE,J,K,Z,X,R");

    this.hud = this.add.text(18, 16, "", {
      fontFamily: "monospace", fontSize: "16px", color: "#ffffff",
      backgroundColor: "#071426dd", padding: { x: 12, y: 9 },
      stroke: "#071426", strokeThickness: 3
    }).setScrollFactor(0).setDepth(10000);

    this.help = this.add.text(18, 72, "A/D ou ←/→ mover  •  W/S ou ↑/↓ profundidade  •  SHIFT correr\nESPAÇO pular  •  J atacar  •  K especial", {
      fontFamily: "monospace", fontSize: "11px", color: "#e7f4ff",
      backgroundColor: "#071426bb", padding: { x: 10, y: 7 }
    }).setScrollFactor(0).setDepth(10000);

    this.spawnEnemy(500, 350);
    this.spawnEnemy(760, 320);
    this.spawnEnemy(1040, 380);
    this.spawnEnemy(1390, 350);

    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, 520);
    this.cameras.main.startFollow(this.player, true, 0.08, 0.08);
    this.cameras.main.setDeadzone(220, 100);
  }

  drawStreet() {
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x101b3b, 0x101b3b, 0x26365b, 0x26365b, 1);
    bg.fillRect(0, 0, WORLD_WIDTH, 520);
    for (let x = 0; x < WORLD_WIDTH; x += 220) {
      bg.fillStyle(x % 440 === 0 ? 0x17233f : 0x202c4b, 1);
      bg.fillRect(x, 75, 190, 205);
      bg.fillStyle(0x354768, 1); bg.fillRect(x + 12, 95, 166, 8);
      for (let wx = 0; wx < 4; wx++) for (let wy = 0; wy < 4; wy++) {
        bg.fillStyle((wx + wy + x) % 3 === 0 ? 0x6c9bc0 : 0x354e70, 1);
        bg.fillRect(x + 20 + wx * 38, 120 + wy * 34, 20, 19);
      }
    }
    bg.fillStyle(0x111827, 1); bg.fillRect(0, 280, WORLD_WIDTH, 240);
    bg.fillStyle(0x3d4655, 1); bg.fillRect(0, 330, WORLD_WIDTH, 190);
    bg.fillStyle(0x6d7581, 1); bg.fillRect(0, 326, WORLD_WIDTH, 7);
    bg.fillStyle(0xd0a64e, 1);
    for (let x = 0; x < WORLD_WIDTH; x += 160) bg.fillRect(x, 470, 78, 5);
    bg.fillStyle(0x253246, 1); bg.fillRect(0, 505, WORLD_WIDTH, 15);
    for (let x = 120; x < WORLD_WIDTH; x += 360) {
      bg.fillStyle(0x9b4e3d, 1); bg.fillRect(x, 285, 48, 38);
      bg.fillStyle(0xd7a75a, 1); bg.fillRect(x + 5, 291, 38, 5);
    }
    bg.setDepth(-1000);
  }

  spawnEnemy(x, y) {
    const sprite = this.add.sprite(x, y, "enemy-idle").setOrigin(0.5, 0.88).setScale(1.35);
    sprite.setDepth(y);
    this.enemies.push({ sprite, x, y, hp: 45, alive: true, nextAttack: 0, stunUntil: 0 });
  }

  setPlayerPose(pose) {
    if (this.playerState !== pose) {
      this.playerState = pose;
      this.player.setTexture("noah-" + pose);
    }
  }

  attack(special = false) {
    const now = this.time.now;
    const cooldown = special ? 1050 : 420;
    const last = special ? this.lastSpecial : this.lastAttack;
    if (now - last < cooldown || !this.playerData.alive) return;
    if (special) this.lastSpecial = now; else this.lastAttack = now;
    const jumpAttack = this.jumpZ > 0;
    this.setPlayerPose(jumpAttack ? "jump" : (special ? "kick" : "punch"));
    const reach = jumpAttack ? 108 : (special ? 118 : 86);
    const damage = jumpAttack ? 20 : (special ? 28 : 14);
    this.enemies.forEach(enemy => {
      if (!enemy.alive || Math.abs(enemy.y - this.playerData.y) > 42) return;
      const dx = (enemy.x - this.playerData.x) * this.facing;
      if (dx > -18 && dx < reach && (jumpAttack || this.jumpZ < 35)) {
        enemy.hp -= damage;
        enemy.stunUntil = now + 260;
        enemy.sprite.setTexture("enemy-hurt");
        enemy.x += this.facing * (special ? 46 : 22);
        if (enemy.hp <= 0) {
          enemy.alive = false;
          enemy.sprite.setTint(0x777777);
          this.tweens.add({ targets: enemy.sprite, alpha: 0, y: enemy.y + 35, duration: 420, onComplete: () => enemy.sprite.destroy() });
          this.gainExp(25);
        }
      }
    });
    this.time.delayedCall(special ? 420 : 220, () => {
      if (this.playerData.alive && this.playerState !== "hurt") this.setPlayerPose("idle");
    });
  }

  applySavedProgress(totalXp = 0) {
    let remaining = Math.max(0, Number(totalXp) || 0);
    let level = 1;
    while (remaining >= level * 100) {
      remaining -= level * 100;
      level += 1;
    }
    this.level = level;
    this.exp = remaining;
  }

  gainExp(amount) {
    if (this.onXpEarned) this.onXpEarned(amount);
    this.exp += amount;
    while (this.exp >= this.level * 100) {
      this.exp -= this.level * 100;
      this.level += 1;
      this.hp = Math.min(100, this.hp + 20);
      const pop = this.add.text(this.playerData.x, this.playerData.y - 90, "LEVEL UP!", {
        fontFamily: "monospace", fontSize: "20px", color: "#ffe36e",
        stroke: "#17213b", strokeThickness: 5
      }).setOrigin(0.5).setDepth(9000);
      this.tweens.add({ targets: pop, y: pop.y - 45, alpha: 0, duration: 1100, onComplete: () => pop.destroy() });
    }
  }

  update(time, delta) {
    const dt = Math.min(delta / 1000, 0.04);
    if (!this.playerData.alive) {
      if (Phaser.Input.Keyboard.JustDown(this.keys.R)) this.scene.restart();
      return;
    }

    const left = this.cursors.left.isDown || this.keys[this.controlMap.left].isDown;
    const right = this.cursors.right.isDown || this.keys[this.controlMap.right].isDown;
    const up = this.cursors.up.isDown || this.keys[this.controlMap.up].isDown;
    const down = this.cursors.down.isDown || this.keys[this.controlMap.down].isDown;
    const moving = left || right || up || down;
    const running = this.keys[this.controlMap.run].isDown;
    const speed = this.playerData.speed * (running ? 1.55 : 1);
    let vx = (right ? 1 : 0) - (left ? 1 : 0);
    let vy = (down ? 1 : 0) - (up ? 1 : 0);
    const length = Math.hypot(vx, vy) || 1;
    vx = vx / length * speed; vy = vy / length * speed * 0.68;

    if (left) this.facing = -1;
    if (right) this.facing = 1;
    this.playerData.x = Phaser.Math.Clamp(this.playerData.x + vx * dt, 30, WORLD_WIDTH - 30);
    this.playerData.y = Phaser.Math.Clamp(this.playerData.y + vy * dt, FLOOR_TOP, FLOOR_BOTTOM);
    this.player.x = this.playerData.x;
    this.player.y = this.playerData.y - this.jumpZ;
    this.player.setDepth(this.playerData.y + this.jumpZ * 0.1);
    this.player.setFlipX(this.facing < 0);

    if (Phaser.Input.Keyboard.JustDown(this.keys[this.controlMap.jump]) && this.jumpZ === 0) {
      this.jumpVelocity = 430;
      this.setPlayerPose("jump");
    }
    if (this.jumpZ > 0 || this.jumpVelocity > 0) {
      this.jumpZ += this.jumpVelocity * dt;
      this.jumpVelocity -= 1050 * dt;
      if (this.jumpZ <= 0) { this.jumpZ = 0; this.jumpVelocity = 0; }
      this.player.y = this.playerData.y - this.jumpZ;
    }

    if (Phaser.Input.Keyboard.JustDown(this.keys[this.controlMap.attack])) this.attack(false);
    if (Phaser.Input.Keyboard.JustDown(this.keys[this.controlMap.special])) this.attack(true);

    if (this.playerState !== "punch" && this.playerState !== "kick" && this.playerState !== "hurt" && this.jumpZ === 0) {
      if (moving) {
        const frame = Math.floor(time / (running ? 75 : 125)) % 2 ? "run1" : "run2";
        this.setPlayerPose(frame);
      } else this.setPlayerPose("idle");
    }

    this.enemies.forEach(enemy => {
      if (!enemy.alive) return;
      enemy.sprite.x = enemy.x; enemy.sprite.y = enemy.y; enemy.sprite.setDepth(enemy.y);
      if (time < enemy.stunUntil) return;
      const dx = this.playerData.x - enemy.x;
      const dy = this.playerData.y - enemy.y;
      if (Math.abs(dx) > 58 || Math.abs(dy) > 42) {
        enemy.x += Math.sign(dx) * 75 * dt;
        enemy.y = Phaser.Math.Clamp(enemy.y + Math.sign(dy) * 48 * dt, FLOOR_TOP, FLOOR_BOTTOM);
        enemy.sprite.setTexture("enemy-idle");
      } else if (time > enemy.nextAttack && this.jumpZ < 20 && time > this.invulnerableUntil) {
        enemy.nextAttack = time + 1050;
        this.hp -= 9;
        this.invulnerableUntil = time + 520;
        this.setPlayerPose("hurt");
        this.time.delayedCall(240, () => { if (this.playerData.alive) this.setPlayerPose("idle"); });
        if (this.hp <= 0) this.die();
      }
    });

    this.hud.setText([
      "NOAH  •  NÍVEL " + this.level,
      "VIDA " + "█".repeat(Math.max(0, Math.ceil(this.hp / 10))) + "░".repeat(Math.max(0, 10 - Math.ceil(this.hp / 10))),
      "EXP " + this.exp + " / " + (this.level * 100),
      "INIMIGOS " + this.enemies.filter(e => e.alive).length
    ]);
  }

  die() {
    this.playerData.alive = false;
    this.setPlayerPose("hurt");
    this.add.rectangle(0, 0, 960, 540, 0x050b18, 0.78).setOrigin(0).setScrollFactor(0).setDepth(11000);
    this.add.text(480, 220, "NOAH FOI DERROTADO", {
      fontFamily: "monospace", fontSize: "28px", color: "#ff7777",
      stroke: "#050b18", strokeThickness: 6
    }).setOrigin(0.5).setScrollFactor(0).setDepth(11001);
    this.add.text(480, 270, "Pressione R para tentar novamente", {
      fontFamily: "monospace", fontSize: "16px", color: "#ffffff"
    }).setOrigin(0.5).setScrollFactor(0).setDepth(11001);
  }
}
