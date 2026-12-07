class World {
  constructor(tileSize = 48) {
    this.tileSize = tileSize;
    this.cols = 44;
    this.rows = 30;
    this.width = this.cols * tileSize;
    this.height = this.rows * tileSize;
    this.obstacles = [];
    this.interactables = [];
    this.rooms = [
      { name: "Reception Area", x: 1, y: 1, w: 10, h: 8 },
      { name: "Open Office", x: 12, y: 1, w: 14, h: 12 },
      { name: "IT Department", x: 27, y: 1, w: 16, h: 10 },
      { name: "Meeting Room", x: 1, y: 11, w: 10, h: 9 },
      { name: "Security Office", x: 12, y: 15, w: 14, h: 14 },
      { name: "Server Room", x: 27, y: 12, w: 16, h: 17 }
    ];
    this.buildLayout();
    this.buildInteractables();
  }

  buildLayout() {
    // Outer walls and structural pillars.
    for (let x = 0; x < this.cols; x++) {
      this.obstacles.push({ x: x * this.tileSize, y: 0, w: this.tileSize, h: this.tileSize, type: "wall" });
      this.obstacles.push({ x: x * this.tileSize, y: (this.rows - 1) * this.tileSize, w: this.tileSize, h: this.tileSize, type: "wall" });
    }
    for (let y = 0; y < this.rows; y++) {
      this.obstacles.push({ x: 0, y: y * this.tileSize, w: this.tileSize, h: this.tileSize, type: "wall" });
      this.obstacles.push({ x: (this.cols - 1) * this.tileSize, y: y * this.tileSize, w: this.tileSize, h: this.tileSize, type: "wall" });
    }

    // Reception desks.
    this.addDeskBlock(2, 4, 3, 1);
    this.addDeskBlock(7, 4, 3, 1);

    // Open-office desks.
    for (const x of [13, 18, 23]) {
      this.addDeskBlock(x, 4, 3, 2);
      this.addDeskBlock(x, 9, 3, 2);
    }

    // IT Department desks and cabinets.
    this.addDeskBlock(29, 4, 4, 2);
    this.addDeskBlock(35, 4, 4, 2);
    this.addDeskBlock(39, 7, 3, 2);

    // Meeting room table and chairs.
    this.addObstacle(3, 14, 6, 3, "table");

    // Security office furniture.
    this.addDeskBlock(14, 18, 4, 2);
    this.addDeskBlock(21, 18, 4, 2);
    this.addObstacle(14, 24, 3, 3, "cabinet");
    this.addObstacle(21, 24, 4, 2, "cabinet");

    // Server racks.
    for (let y = 14; y <= 25; y += 4) {
      this.addObstacle(29, y, 3, 3, "server");
      this.addObstacle(36, y, 3, 3, "server");
      this.addObstacle(40, y, 2, 3, "server");
    }

    // Plants and walls divide the layout visually while preserving corridors.
    for (const [x, y] of [[11, 3], [11, 7], [26, 3], [26, 8], [26, 16], [26, 23]]) {
      this.addObstacle(x, y, 1, 1, "plant");
    }
  }

  addDeskBlock(tileX, tileY, tileW, tileH) {
    this.addObstacle(tileX, tileY, tileW, tileH, "desk");
  }

  addObstacle(tileX, tileY, tileW, tileH, type) {
    this.obstacles.push({
      x: tileX * this.tileSize,
      y: tileY * this.tileSize,
      w: tileW * this.tileSize,
      h: tileH * this.tileSize,
      type
    });
  }

  buildInteractables() {
    this.interactables = [
      {
        id: "usb-terminal",
        name: "USB Activity Terminal",
        x: 18 * this.tileSize + 16,
        y: 7 * this.tileSize + 4,
        type: "terminal",
        room: "Open Office",
        itemId: "usb-incident-evidence",
        description: "The workstation records a removable-media event during access to confidential files. Preserve the audit trail and report the activity for an authorized review."
      },
      {
        id: "access-report",
        name: "Employee Access Report",
        x: 34 * this.tileSize + 8,
        y: 8 * this.tileSize + 4,
        type: "document",
        room: "IT Department",
        itemId: "employee-access-report",
        description: "A time-bounded access summary is available. Compare the records with authorized work and avoid treating log entries alone as proof of intent."
      },
      {
        id: "incident-record",
        name: "Incident Response Record",
        x: 20 * this.tileSize + 8,
        y: 22 * this.tileSize,
        type: "document",
        room: "Security Office",
        itemId: "investigation-notes",
        description: "The response record contains verified observations and containment steps. Keep the original evidence intact and share details only with authorized responders."
      },
      {
        id: "security-policy",
        name: "Company Security Policy",
        x: 9 * this.tileSize,
        y: 18 * this.tileSize,
        type: "document",
        room: "Meeting Room",
        itemId: "company-security-policy",
        description: "Company policy requires confidential information to remain in approved systems and to be transferred only through authorized methods."
      }
    ];
  }

  getRoomName(player) {
    const centerX = player.x + player.w / 2;
    const centerY = player.y + player.h / 2;
    for (const room of this.rooms) {
      const x1 = room.x * this.tileSize;
      const y1 = room.y * this.tileSize;
      const x2 = (room.x + room.w) * this.tileSize;
      const y2 = (room.y + room.h) * this.tileSize;
      if (centerX >= x1 && centerX <= x2 && centerY >= y1 && centerY <= y2) {
        return room.name;
      }
    }
    return "SecureTech Corridor";
  }

  isBlocked(rect) {
    if (rect.x < this.tileSize || rect.y < this.tileSize ||
        rect.x + rect.w > this.width - this.tileSize ||
        rect.y + rect.h > this.height - this.tileSize) {
      return true;
    }
    return this.obstacles.some(obstacle => this.rectsOverlap(rect, obstacle));
  }

  getNearbyObject(player, targetX, targetY) {
    const px = player.x + player.w / 2;
    const py = player.y + player.h / 2;
    let nearest = null;
    let nearestDistance = 62;
    for (const object of this.interactables) {
      if (targetX !== undefined &&
          (targetX < object.x || targetX > object.x + 34 ||
           targetY < object.y || targetY > object.y + 34)) continue;
      const distance = Math.hypot(px - (object.x + 17), py - (object.y + 17));
      if (distance <= nearestDistance) {
        nearest = object;
        nearestDistance = distance;
      }
    }
    if (nearest) return nearest;
    if (targetX !== undefined) return null;

    const validTypes = ["desk", "table", "cabinet", "server"];
    nearest = null;
    nearestDistance = 58;
    for (const obstacle of this.obstacles) {
      if (!validTypes.includes(obstacle.type)) continue;
      if (targetX !== undefined &&
          (targetX < obstacle.x || targetX > obstacle.x + obstacle.w ||
           targetY < obstacle.y || targetY > obstacle.y + obstacle.h)) continue;
      const closestX = Math.max(obstacle.x, Math.min(px, obstacle.x + obstacle.w));
      const closestY = Math.max(obstacle.y, Math.min(py, obstacle.y + obstacle.h));
      const distance = Math.hypot(px - closestX, py - closestY);
      if (distance <= nearestDistance) {
        nearest = obstacle;
        nearestDistance = distance;
      }
    }
    return nearest;
  }

  getObjectDescription(obstacle) {
    if (obstacle.description) return obstacle.description;
    if (obstacle.type === "server") {
      return "Server rack: infrastructure equipment in the server room. Access should be limited to authorized staff.";
    }
    if (obstacle.type === "cabinet") {
      return "Office cabinet: a reminder to store company records securely.";
    }
    if (obstacle.type === "table") {
      return "Meeting table: use approved company systems when discussing sensitive information.";
    }
    return "Office workstation: company data should only be accessed for authorized work.";
  }

  getObjectTypeName(obstacle) {
    if (obstacle.name) return obstacle.name;
    if (obstacle.type === "server") return "SERVER RACK";
    if (obstacle.type === "cabinet") return "SECURE CABINET";
    if (obstacle.type === "table") return "MEETING TABLE";
    return "OFFICE WORKSTATION";
  }

  rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x &&
           a.y < b.y + b.h && a.y + a.h > b.y;
  }

  draw(ctx, camera, quests) {
    ctx.save();
    ctx.translate(-camera.x, -camera.y);
    ctx.fillStyle = "#1a2d38";
    ctx.fillRect(0, 0, this.width, this.height);

    const firstCol = Math.max(0, Math.floor(camera.x / this.tileSize));
    const lastCol = Math.min(this.cols, Math.ceil((camera.x + ctx.canvas.clientWidth) / this.tileSize) + 1);
    const firstRow = Math.max(0, Math.floor(camera.y / this.tileSize));
    const lastRow = Math.min(this.rows, Math.ceil((camera.y + ctx.canvas.clientHeight) / this.tileSize) + 1);
    for (let y = firstRow; y < lastRow; y++) {
      for (let x = firstCol; x < lastCol; x++) {
        const px = x * this.tileSize;
        const py = y * this.tileSize;
        const alternate = (x + y) % 2 === 0;
        ctx.fillStyle = alternate ? "#263e49" : "#233945";
        ctx.fillRect(px, py, this.tileSize, this.tileSize);
        ctx.strokeStyle = "rgba(116, 158, 168, 0.08)";
        ctx.strokeRect(px, py, this.tileSize, this.tileSize);
      }
    }

    this.drawRoomLabels(ctx);
    this.obstacles.forEach(obstacle => {
      if (obstacle.x + obstacle.w >= camera.x &&
          obstacle.x <= camera.x + ctx.canvas.clientWidth &&
          obstacle.y + obstacle.h >= camera.y &&
          obstacle.y <= camera.y + ctx.canvas.clientHeight) {
        this.drawObstacle(ctx, obstacle);
      }
    });
    this.interactables.forEach(object => this.drawInteractable(ctx, object, quests));
    ctx.restore();
  }

  drawInteractable(ctx, object, quests) {
    ctx.fillStyle = object.type === "terminal" ? "#162b3c" : "#574b35";
    ctx.fillRect(object.x, object.y, 34, 30);
    ctx.fillStyle = object.type === "terminal" ? "#71cde0" : "#e4c978";
    ctx.fillRect(object.x + 4, object.y + 4, 26, 17);
    ctx.fillStyle = "#26343a";
    ctx.fillRect(object.x + 7, object.y + 7, 20, 11);
    ctx.fillStyle = "#c8ec64";
    ctx.fillRect(object.x + 13, object.y + 24, 7, 3);
    const target = quests && quests.getNextObjective();
    const isTarget = target && target.objectId === object.id;
    const isComplete = quests && quests.wasObjectCompleted(object.id);
    if (isTarget || isComplete) {
      ctx.fillStyle = isComplete && !isTarget ? "#67d7a5" : "#ffd34e";
      ctx.font = "bold 12px Courier New";
      ctx.textAlign = "center";
      ctx.fillText(isComplete && !isTarget ? "✓" : "!", object.x + 17, object.y - 5);
    }
    ctx.textAlign = "start";
  }

  drawRoomLabels(ctx) {
    ctx.fillStyle = "rgba(175, 218, 224, 0.28)";
    ctx.font = "bold 13px Courier New";
    this.rooms.forEach(room => {
      ctx.fillText(
        room.name.toUpperCase(),
        room.x * this.tileSize + 18,
        room.y * this.tileSize + 26
      );
    });
  }

  drawObstacle(ctx, obstacle) {
    if (obstacle.type === "wall") {
      ctx.fillStyle = "#0b1721";
      ctx.fillRect(obstacle.x, obstacle.y, obstacle.w, obstacle.h);
      ctx.fillStyle = "#294657";
      ctx.fillRect(obstacle.x + 4, obstacle.y + 4, obstacle.w - 8, 8);
      return;
    }

    if (obstacle.type === "desk") {
      ctx.fillStyle = "#6f4f36";
      ctx.fillRect(obstacle.x, obstacle.y, obstacle.w, obstacle.h);
      ctx.fillStyle = "#9a7757";
      ctx.fillRect(obstacle.x + 4, obstacle.y + 4, obstacle.w - 8, 10);
      const deskWidth = obstacle.w;
      for (let px = obstacle.x + 12; px < obstacle.x + deskWidth - 8; px += 36) {
        ctx.fillStyle = "#1d3550";
        ctx.fillRect(px, obstacle.y + 18, 24, 16);
        ctx.fillStyle = "#7db7d2";
        ctx.fillRect(px + 3, obstacle.y + 21, 18, 10);
      }
      return;
    }

    if (obstacle.type === "server") {
      ctx.fillStyle = "#0a1018";
      ctx.fillRect(obstacle.x, obstacle.y, obstacle.w, obstacle.h);
      ctx.strokeStyle = "#557484";
      ctx.lineWidth = 3;
      ctx.strokeRect(obstacle.x + 3, obstacle.y + 3, obstacle.w - 6, obstacle.h - 6);
      for (let y = obstacle.y + 12; y < obstacle.y + obstacle.h - 8; y += 22) {
        ctx.fillStyle = "#32d6a0";
        ctx.fillRect(obstacle.x + 12, y, 5, 5);
        ctx.fillStyle = "#1b6f71";
        ctx.fillRect(obstacle.x + 22, y, obstacle.w - 34, 5);
      }
      return;
    }

    if (obstacle.type === "plant") {
      ctx.fillStyle = "#4d3828";
      ctx.fillRect(obstacle.x + 10, obstacle.y + 28, 28, 16);
      ctx.fillStyle = "#3d9d63";
      ctx.fillRect(obstacle.x + 18, obstacle.y + 8, 12, 24);
      ctx.fillRect(obstacle.x + 8, obstacle.y + 16, 16, 12);
      ctx.fillRect(obstacle.x + 24, obstacle.y + 14, 16, 12);
      return;
    }

    if (obstacle.type === "table") {
      ctx.fillStyle = "#6d5b47";
      ctx.fillRect(obstacle.x, obstacle.y, obstacle.w, obstacle.h);
      ctx.fillStyle = "#a28e70";
      ctx.fillRect(obstacle.x + 5, obstacle.y + 5, obstacle.w - 10, obstacle.h - 10);
      return;
    }

    ctx.fillStyle = "#6d6f72";
    ctx.fillRect(obstacle.x, obstacle.y, obstacle.w, obstacle.h);
    ctx.fillStyle = "#92989a";
    ctx.fillRect(obstacle.x + 6, obstacle.y + 6, obstacle.w - 12, 8);
  }
}
