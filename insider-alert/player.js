class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.w = 30;
    this.h = 38;
    this.speed = 170;
    this.direction = "down";
    this.moving = false;
    this.animationTime = 0;
  }

  update(deltaSeconds, keys, world, touchInput = { x: 0, y: 0 }) {
    let dx = 0;
    let dy = 0;
    if (keys.has("w") || keys.has("arrowup")) dy -= 1;
    if (keys.has("s") || keys.has("arrowdown")) dy += 1;
    if (keys.has("a") || keys.has("arrowleft")) dx -= 1;
    if (keys.has("d") || keys.has("arrowright")) dx += 1;
    dx += touchInput.x;
    dy += touchInput.y;

    this.moving = dx !== 0 || dy !== 0;
    if (!this.moving) return;

    const magnitude = Math.hypot(dx, dy);
    if (magnitude > 1) {
      dx /= magnitude;
      dy /= magnitude;
    }

    if (Math.abs(dx) > Math.abs(dy)) {
      this.direction = dx < 0 ? "left" : "right";
    } else {
      this.direction = dy < 0 ? "up" : "down";
    }

    this.animationTime += deltaSeconds;
    const distance = this.speed * deltaSeconds;
    this.moveAxis(dx * distance, 0, world);
    this.moveAxis(0, dy * distance, world);
  }

  moveAxis(dx, dy, world) {
    this.x += dx;
    if (world.isBlocked(this)) this.x -= dx;
    this.y += dy;
    if (world.isBlocked(this)) this.y -= dy;
  }

  draw(ctx, camera) {
    const x = Math.round(this.x - camera.x);
    const y = Math.round(this.y - camera.y);
    const step = this.moving && Math.floor(this.animationTime * 8) % 2 === 0 ? 2 : 0;

    ctx.save();
    ctx.translate(x, y);

    ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
    ctx.beginPath();
    ctx.ellipse(this.w / 2, this.h - 2, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hair and face.
    ctx.fillStyle = "#d6b08a";
    ctx.fillRect(7, 7, 16, 14);
    ctx.fillStyle = "#2d2531";
    ctx.fillRect(6, 4, 18, 7);

    // Security uniform.
    ctx.fillStyle = "#315d78";
    ctx.fillRect(4, 20, 22, 14);
    ctx.fillStyle = "#79d0be";
    ctx.fillRect(12, 21, 6, 13);

    // Arms and feet.
    ctx.fillStyle = "#d6b08a";
    ctx.fillRect(this.direction === "left" ? 2 : 25, 21 + step, 5, 12);
    ctx.fillRect(this.direction === "right" ? 25 : 2, 21 - step, 5, 12);
    ctx.fillStyle = "#1b2632";
    ctx.fillRect(6, 34, 7, 4);
    ctx.fillRect(17, 34, 7, 4);

    // Directional badge/head indicator.
    ctx.fillStyle = "#c8ec64";
    if (this.direction === "up") ctx.fillRect(12, 1, 6, 3);
    if (this.direction === "down") ctx.fillRect(12, 35, 6, 3);
    if (this.direction === "left") ctx.fillRect(2, 13, 3, 6);
    if (this.direction === "right") ctx.fillRect(25, 13, 3, 6);
    ctx.restore();
  }
}
