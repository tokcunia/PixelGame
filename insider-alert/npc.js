class NPC {
  constructor(data) {
    Object.assign(this, data);
    this.w = 30;
    this.h = 38;
  }

  distanceTo(player) {
    return Math.hypot(
      player.x + player.w / 2 - (this.x + this.w / 2),
      player.y + player.h / 2 - (this.y + this.h / 2)
    );
  }

  draw(ctx, camera, quests, highlighted) {
    const x = Math.round(this.x - camera.x);
    const y = Math.round(this.y - camera.y);
    const next = quests.getNextObjective();
    const isTarget = next && next.npcId === this.id;
    ctx.save();
    ctx.translate(x, y);

    ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
    ctx.beginPath();
    ctx.ellipse(15, 36, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = this.hair;
    ctx.fillRect(6, 4, 18, 8);
    ctx.fillStyle = this.skin;
    ctx.fillRect(7, 9, 16, 13);
    ctx.fillStyle = this.shirt;
    ctx.fillRect(4, 21, 22, 14);
    ctx.fillStyle = this.accent;
    ctx.fillRect(13, 21, 5, 13);
    ctx.fillStyle = "#1b2632";
    ctx.fillRect(6, 35, 7, 3);
    ctx.fillRect(18, 35, 7, 3);

    if (highlighted) {
      ctx.strokeStyle = "#c8ec64";
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, 28, 38);
    }

    const isComplete = quests.wasNpcObjectiveCompleted(this.id);
    ctx.fillStyle = isTarget ? "#ffd34e" : isComplete ? "#67d7a5" : "#79d7ff";
    ctx.font = "bold 18px Courier New";
    ctx.textAlign = "center";
    ctx.fillText(isTarget ? "!" : isComplete ? "✓" : "?", 15, -5);
    ctx.fillStyle = "#edf7ff";
    ctx.font = "10px Courier New";
    ctx.fillText(this.shortName, 15, 51);
    ctx.restore();
  }
}

const NPC_ROSTER = [
  {
    id: "it-manager",
    name: "Daniel Ortiz",
    role: "IT Manager",
    shortName: "DANIEL",
    x: 31 * 48 + 8,
    y: 7 * 48 + 4,
    skin: "#d6b08a",
    hair: "#382b25",
    shirt: "#305f86",
    accent: "#8de9ff"
  },
  {
    id: "network-admin",
    name: "Aisha Rahman",
    role: "Network Administrator",
    shortName: "AISHA",
    x: 37 * 48 - 30,
    y: 9 * 48,
    skin: "#b87d5c",
    hair: "#251e2b",
    shirt: "#704b8f",
    accent: "#e7b6ff"
  },
  {
    id: "regular-employee",
    name: "Evan Brooks",
    role: "Regular Employee",
    shortName: "EVAN",
    x: 16 * 48,
    y: 7 * 48,
    skin: "#e0b48d",
    hair: "#8a5638",
    shirt: "#42745f",
    accent: "#b3ed8b"
  },
  {
    id: "suspicious-employee",
    name: "Jordan Lee",
    role: "Suspicious Employee",
    shortName: "JORDAN",
    x: 22 * 48 - 8,
    y: 11 * 48 + 8,
    skin: "#d29d78",
    hair: "#24242c",
    shirt: "#a6574e",
    accent: "#ffc26b"
  },
  {
    id: "security-officer",
    name: "Priya Nair",
    role: "Security Officer",
    shortName: "PRIYA",
    x: 18 * 48 + 5,
    y: 22 * 48,
    skin: "#bd8464",
    hair: "#211b20",
    shirt: "#334e67",
    accent: "#ffd34e"
  },
  {
    id: "hr-manager",
    name: "Mira Chen",
    role: "HR Manager",
    shortName: "MIRA",
    x: 8 * 48 - 14,
    y: 18 * 48,
    skin: "#f0c3a0",
    hair: "#583b32",
    shirt: "#5b7d9a",
    accent: "#ffc4dd"
  }
].map(data => new NPC(data));
