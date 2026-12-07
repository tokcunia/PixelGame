class MinHeap {
  constructor() {
    this.items = [];
  }

  push(item) {
    this.items.push(item);
    let index = this.items.length - 1;
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (this.items[parent].score <= item.score) break;
      this.items[index] = this.items[parent];
      index = parent;
    }
    this.items[index] = item;
  }

  pop() {
    if (this.items.length === 0) return null;
    const first = this.items[0];
    const last = this.items.pop();
    if (this.items.length > 0) {
      let index = 0;
      while (true) {
        const left = index * 2 + 1;
        const right = left + 1;
        if (left >= this.items.length) break;
        const child = right < this.items.length &&
          this.items[right].score < this.items[left].score ? right : left;
        if (this.items[child].score >= last.score) break;
        this.items[index] = this.items[child];
        index = child;
      }
      this.items[index] = last;
    }
    return first;
  }

  get length() {
    return this.items.length;
  }
}

class Navigation {
  constructor(world, minimapCanvas) {
    this.world = world;
    this.minimap = minimapCanvas;
    this.minimapContext = minimapCanvas.getContext("2d");
    this.path = [];
    this.destination = null;
    this.destinationKey = "";
    this.startKey = "";
    this.lastMinimapDraw = 0;
    this.playerPosition = null;
  }

  findDestinationTile(x, y) {
    const tileSize = this.world.tileSize;
    const centerCol = Math.max(1, Math.min(this.world.cols - 2, Math.floor(x / tileSize)));
    const centerRow = Math.max(1, Math.min(this.world.rows - 2, Math.floor(y / tileSize)));
    const maxRadius = Math.max(this.world.cols, this.world.rows);
    for (let radius = 0; radius <= maxRadius; radius++) {
      let best = null;
      let bestDistance = Infinity;
      for (let row = Math.max(1, centerRow - radius); row <= Math.min(this.world.rows - 2, centerRow + radius); row++) {
        for (let col = Math.max(1, centerCol - radius); col <= Math.min(this.world.cols - 2, centerCol + radius); col++) {
          if (Math.max(Math.abs(col - centerCol), Math.abs(row - centerRow)) !== radius) continue;
          if (!this.isWalkable(col, row)) continue;
          const dx = col * tileSize + tileSize / 2 - x;
          const dy = row * tileSize + tileSize / 2 - y;
          const distance = dx * dx + dy * dy;
          if (distance < bestDistance) {
            bestDistance = distance;
            best = { col, row };
          }
        }
      }
      if (best) return best;
    }
    return null;
  }

  isWalkable(col, row) {
    const size = this.world.tileSize;
    const rect = {
      x: col * size + (size - 30) / 2,
      y: row * size + (size - 38) / 2,
      w: 30,
      h: 38
    };
    return !this.world.isBlocked(rect);
  }

  findPath(startX, startY, targetX, targetY) {
    const size = this.world.tileSize;
    const start = {
      col: Math.max(1, Math.min(this.world.cols - 2, Math.floor(startX / size))),
      row: Math.max(1, Math.min(this.world.rows - 2, Math.floor(startY / size)))
    };
    const goal = this.findDestinationTile(targetX, targetY);
    if (!goal) return [];
    if (!this.isWalkable(start.col, start.row)) {
      const adjustedStart = this.findDestinationTile(startX, startY);
      if (!adjustedStart) return [];
      start.col = adjustedStart.col;
      start.row = adjustedStart.row;
    }

    const indexOf = (col, row) => row * this.world.cols + col;
    const startIndex = indexOf(start.col, start.row);
    const goalIndex = indexOf(goal.col, goal.row);
    const count = this.world.cols * this.world.rows;
    const costs = new Float64Array(count);
    costs.fill(Infinity);
    const parents = new Int32Array(count);
    parents.fill(-1);
    const closed = new Uint8Array(count);
    const open = new MinHeap();
    costs[startIndex] = 0;
    open.push({ index: startIndex, score: 0 });

    while (open.length > 0) {
      const current = open.pop();
      if (closed[current.index]) continue;
      if (current.index === goalIndex) break;
      closed[current.index] = 1;
      const col = current.index % this.world.cols;
      const row = Math.floor(current.index / this.world.cols);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nextCol = col + dx;
        const nextRow = row + dy;
        if (nextCol < 1 || nextCol >= this.world.cols - 1 ||
            nextRow < 1 || nextRow >= this.world.rows - 1 ||
            !this.isWalkable(nextCol, nextRow)) continue;
        const nextIndex = indexOf(nextCol, nextRow);
        const newCost = costs[current.index] + 1;
        if (newCost >= costs[nextIndex]) continue;
        costs[nextIndex] = newCost;
        parents[nextIndex] = current.index;
        const heuristic = Math.abs(nextCol - goal.col) + Math.abs(nextRow - goal.row);
        open.push({ index: nextIndex, score: newCost + heuristic });
      }
    }

    if (startIndex !== goalIndex && parents[goalIndex] === -1) return [];
    const path = [];
    let cursor = goalIndex;
    while (cursor !== -1) {
      path.push({
        x: (cursor % this.world.cols) * size + size / 2,
        y: Math.floor(cursor / this.world.cols) * size + size / 2
      });
      if (cursor === startIndex) break;
      cursor = parents[cursor];
    }
    return path.reverse();
  }

  update(player, destination, missionId) {
    this.destination = destination;
    this.playerPosition = {
      x: player.x + player.w / 2,
      y: player.y + player.h / 2
    };
    if (!destination) {
      this.path = [];
      this.destinationKey = "";
      this.startKey = "";
      return;
    }
    const tileSize = this.world.tileSize;
    const targetKey = [missionId, Math.round(destination.x), Math.round(destination.y)].join(":");
    const playerKey = [
      Math.floor((player.x + player.w / 2) / tileSize),
      Math.floor((player.y + player.h / 2) / tileSize)
    ].join(":");
    if (targetKey !== this.destinationKey || playerKey !== this.startKey) {
      this.path = this.findPath(
        player.x + player.w / 2,
        player.y + player.h / 2,
        destination.x,
        destination.y
      );
      this.destinationKey = targetKey;
      this.startKey = playerKey;
    }
  }

  get distanceMeters() {
    if (!this.destination || !this.path.length) return null;
    const first = this.path[0];
    let remaining = this.playerPosition
      ? Math.hypot(first.x - this.playerPosition.x, first.y - this.playerPosition.y)
      : 0;
    for (let i = 1; i < this.path.length; i++) {
      remaining += Math.hypot(this.path[i].x - this.path[i - 1].x, this.path[i].y - this.path[i - 1].y);
    }
    const last = this.path[this.path.length - 1];
    remaining += Math.hypot(last.x - this.destination.x, last.y - this.destination.y);
    return Math.max(0, Math.round(remaining / this.world.tileSize * 2));
  }

  bearing(player) {
    if (!this.path.length) return null;
    const playerX = player.x + player.w / 2;
    const playerY = player.y + player.h / 2;
    const waypoint = this.path.length > 1 ? this.path[1] : this.path[0];
    return Math.atan2(waypoint.y - playerY, waypoint.x - playerX) * 180 / Math.PI;
  }

  drawPath(ctx, camera) {
    if (this.path.length < 2) return;
    ctx.save();
    ctx.translate(-camera.x, -camera.y);
    ctx.beginPath();
    ctx.moveTo(this.path[0].x, this.path[0].y);
    for (let i = 1; i < this.path.length; i++) {
      ctx.lineTo(this.path[i].x, this.path[i].y);
    }
    ctx.strokeStyle = "rgba(255, 211, 78, 0.62)";
    ctx.lineWidth = 5;
    ctx.setLineDash([9, 8]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  drawObjectiveMarker(ctx, camera) {
    if (!this.destination) return;
    const x = this.destination.x - camera.x;
    const y = this.destination.y - camera.y - 24;
    ctx.save();
    ctx.fillStyle = "#ffd34e";
    ctx.font = "bold 20px Courier New";
    ctx.textAlign = "center";
    ctx.fillText("!", x, y);
    ctx.textAlign = "start";
    ctx.restore();
  }

  drawMinimap(player, npcs, destination, rooms, time) {
    if (time - this.lastMinimapDraw < 180) return;
    this.lastMinimapDraw = time;
    const ctx = this.minimapContext;
    const width = this.minimap.width;
    const height = this.minimap.height;
    const scaleX = width / this.world.width;
    const scaleY = height / this.world.height;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#0a1923";
    ctx.fillRect(0, 0, width, height);

    for (const room of rooms) {
      const x = room.x * this.world.tileSize * scaleX;
      const y = room.y * this.world.tileSize * scaleY;
      const w = room.w * this.world.tileSize * scaleX;
      const h = room.h * this.world.tileSize * scaleY;
      ctx.fillStyle = "rgba(61, 108, 126, 0.36)";
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = "#4d7c91";
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, w, h);
    }

    if (this.path.length > 1) {
      ctx.beginPath();
      ctx.moveTo(this.path[0].x * scaleX, this.path[0].y * scaleY);
      for (let i = 1; i < this.path.length; i++) {
        ctx.lineTo(this.path[i].x * scaleX, this.path[i].y * scaleY);
      }
      ctx.strokeStyle = "#ffd34e";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    for (const npc of npcs) {
      ctx.fillStyle = "#79d7ff";
      ctx.fillRect((npc.x + npc.w / 2) * scaleX - 2, (npc.y + npc.h / 2) * scaleY - 2, 4, 4);
    }
    if (destination) {
      ctx.fillStyle = "#ffd34e";
      ctx.beginPath();
      ctx.arc(destination.x * scaleX, destination.y * scaleY, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#8de9ff";
    ctx.beginPath();
    ctx.arc((player.x + player.w / 2) * scaleX, (player.y + player.h / 2) * scaleY, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}
