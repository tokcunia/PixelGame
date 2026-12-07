const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d", { alpha: false });
ctx.imageSmoothingEnabled = false;

const world = new World();
const startPosition = { x: 8 * world.tileSize, y: 7 * world.tileSize };
const player = new Player(startPosition.x, startPosition.y);
const ui = new UI();
const keys = new Set();
const touchInput = { x: 0, y: 0 };
const camera = { x: 0, y: 0 };
const npcs = NPC_ROSTER;
const SAVE_KEY = "insider-alert-save-v1";
const allOfficeLocations = world.rooms.map(room => room.name);
const soundFx = new SoundFX();

let quests = null;
let inventory = null;
let dialogue = null;
let navigation = null;
let running = false;
let paused = false;
let inventoryOpen = false;
let journalOpen = false;
let finalResultsOpen = false;
let lastTime = 0;
let lastSaveTime = 0;
let lastRoom = "";
let toastObject = null;
let joystickPointerId = null;
let unlockedLocations = [...allOfficeLocations];
let nativeSaveQueue = Promise.resolve();
let lifecycleWasPaused = false;
let startupPromise = null;
let appActive = true;
let animationFrameId = null;

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.max(1, Math.round(rect.width * pixelRatio));
  const height = Math.max(1, Math.round(rect.height * pixelRatio));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  ctx.imageSmoothingEnabled = false;
  updateCamera(true);
}

function viewportSize() {
  return {
    width: canvas.clientWidth || canvas.width,
    height: canvas.clientHeight || canvas.height
  };
}

function updateCamera(snap = false) {
  const viewport = viewportSize();
  const targetX = player.x + player.w / 2 - viewport.width / 2;
  const targetY = player.y + player.h / 2 - viewport.height / 2;
  const maxX = Math.max(0, world.width - viewport.width);
  const maxY = Math.max(0, world.height - viewport.height);
  const nextX = Math.max(0, Math.min(maxX, targetX));
  const nextY = Math.max(0, Math.min(maxY, targetY));
  const smoothing = snap ? 1 : 0.16;
  camera.x += (nextX - camera.x) * smoothing;
  camera.y += (nextY - camera.y) * smoothing;
}

function destinationForObjective() {
  const objective = quests && quests.getNextObjective();
  if (!objective) return null;
  if (objective.npcId) {
    const npc = npcs.find(person => person.id === objective.npcId);
    if (npc) {
      return {
        x: npc.x + npc.w / 2,
        y: npc.y + npc.h / 2,
        type: "npc",
        label: objective.text
      };
    }
  }
  if (objective.objectId) {
    const object = world.interactables.find(item => item.id === objective.objectId);
    if (object) {
      return {
        x: object.x + 17,
        y: object.y + 17,
        type: "object",
        label: objective.text
      };
    }
  }
  if (objective.room) {
    const room = world.rooms.find(item => item.name === objective.room);
    if (room) {
      return {
        x: (room.x + room.w / 2) * world.tileSize,
        y: (room.y + room.h / 2) * world.tileSize,
        type: "room",
        label: objective.text
      };
    }
  }
  return null;
}

function updateNavigation(time = performance.now()) {
  if (!navigation || !quests) return;
  const destination = running ? destinationForObjective() : null;
  navigation.update(player, destination, quests.state.currentMission);
  ui.setNavigation(
    destination ? destination.label : "",
    navigation.distanceMeters,
    navigation.bearing(player)
  );
  navigation.drawMinimap(player, npcs, destination, world.rooms, time);
}

function updateLocation() {
  const roomName = world.getRoomName(player);
  ui.setRoomName(roomName);
  if (roomName !== lastRoom) {
    lastRoom = roomName;
    quests.visitRoom(roomName);
  }
  updateInteractionPrompt();
}

function updateInteractionPrompt() {
  const npc = findNearbyNpc();
  if (npc) {
    ui.setInteractionPrompt(npc.role + " · " + npc.name);
    return;
  }
  const object = world.getNearbyObject(player);
  ui.setInteractionPrompt(object ? world.getObjectTypeName(object) : "");
}

function draw() {
  const viewport = viewportSize();
  ctx.clearRect(0, 0, viewport.width, viewport.height);
  world.draw(ctx, camera, quests);
  navigation.drawPath(ctx, camera);
  player.draw(ctx, camera);
  npcs.forEach(npc => npc.draw(ctx, camera, quests, npc.distanceTo(player) < 52));
  const destination = destinationForObjective();
  if (destination && destination.type === "room") {
    navigation.drawObjectiveMarker(ctx, camera);
  }
  updateLocation();
  if (toastObject) drawToastObject(viewport);
}

function drawToastObject(viewport) {
  const width = Math.min(viewport.width - 24, 420);
  ctx.fillStyle = "rgba(4, 13, 21, 0.94)";
  ctx.fillRect(12, 58, width, 60);
  ctx.strokeStyle = "#6ed2a7";
  ctx.strokeRect(12, 58, width, 60);
  ctx.fillStyle = "#edf7ff";
  ctx.font = "12px Courier New";
  wrapCanvasText(ctx, toastObject, 22, 78, Math.min(viewport.width - 44, 400), 16);
}

function wrapCanvasText(context, text, x, y, maxWidth, lineHeight) {
  const words = text.split(" ");
  let line = "";
  let lineY = y;
  for (const word of words) {
    const candidate = line ? line + " " + word : word;
    if (context.measureText(candidate).width > maxWidth && line) {
      context.fillText(line, x, lineY);
      line = word;
      lineY += lineHeight;
    } else {
      line = candidate;
    }
  }
  if (line) context.fillText(line, x, lineY);
}

function loop(time) {
  animationFrameId = null;
  if (!appActive) return;
  const deltaSeconds = Math.min((time - lastTime) / 1000 || 0, 0.05);
  lastTime = time;
  if (running && !paused && !inventoryOpen && !journalOpen && !dialogue.isOpen && !finalResultsOpen) {
    player.update(deltaSeconds, keys, world, touchInput);
    soundFx.updateFootsteps(player.moving, deltaSeconds);
    updateCamera();
    updateNavigation(time);
    if (time - lastSaveTime > 2500) {
      saveProgress(false);
      lastSaveTime = time;
    }
  }
  draw();
  if (appActive) animationFrameId = requestAnimationFrame(loop);
}

function startLoop() {
  if (appActive && animationFrameId === null) {
    animationFrameId = requestAnimationFrame(loop);
  }
}

function handleQuestChange(event) {
  if (event.type === "objective") {
    const objective = event.mission.objectives.find(item => item.id === event.objectiveId);
    ui.showToast("Objective complete: " + objective.text);
    soundFx.play("interact");
    evaluateCurrentRoom();
  } else if (event.type === "correct-answer") {
    ui.setScore(quests.score);
    soundFx.play("correct");
    saveProgress(false);
  } else if (event.type === "incorrect-answer") {
    soundFx.play("incorrect");
  } else if (event.type === "mission-complete") {
    soundFx.play("mission");
    ui.showMissionNotification(
      "MISSION " + event.mission.id + " COMPLETE · " +
      event.nextMission.title.toUpperCase() + " IS NOW AVAILABLE"
    );
    evaluateCurrentRoom();
  } else if (event.type === "game-complete") {
    soundFx.play("complete");
    ui.showMissionNotification("ALL MISSIONS COMPLETE · SECURITY DEFENDER BADGE UNLOCKED", true);
    finalResultsOpen = true;
    paused = true;
    ui.showResults(quests);
  } else if (event.type === "objective-locked") {
    ui.showToast("Complete the earlier mission objectives first.");
  }
  if (quests) {
    ui.setScore(quests.score);
    ui.renderQuest(quests);
    updateNavigation();
    saveProgress(false);
  }
}

function handleInventoryChange(event) {
  if (event.type === "item-collected") {
    ui.showToast("Collected: " + event.item.name);
    soundFx.play("interact");
    saveProgress(false);
  }
}

function initializeSystems(saved = {}) {
  quests = new QuestSystem(saved, handleQuestChange);
  inventory = new Inventory(saved.inventoryItems, handleInventoryChange);
  dialogue = new DialogueSystem({
    quests,
    inventory,
    onChange: event => {
      if (event.type === "correct-answer" || event.type === "incorrect-answer") {
        handleQuestChange(event);
      }
    }
  });
  navigation = new Navigation(world, document.getElementById("minimap-canvas"));
  unlockedLocations = Array.isArray(saved.unlockedLocations)
    ? allOfficeLocations.filter(location => saved.unlockedLocations.includes(location))
    : [...allOfficeLocations];
  if (!unlockedLocations.length) unlockedLocations = [...allOfficeLocations];
  ui.setScore(quests.score);
  ui.renderQuest(quests);
  updateNavigation();
}

function evaluateCurrentRoom() {
  if (!quests) return;
  const roomName = world.getRoomName(player);
  const objective = quests.getNextObjective();
  if (objective && objective.room === roomName) quests.visitRoom(roomName);
}

function parseSave(stored) {
  if (!stored) return null;
  try {
    const parsed = JSON.parse(stored);
    if (!parsed || ![1, 2].includes(parsed.version) || !parsed.position ||
        !Number.isFinite(parsed.position.x) || !Number.isFinite(parsed.position.y) ||
        !Number.isFinite(parsed.score) || parsed.score < 0) {
      console.warn("Saved game progress has an invalid format.");
      ui.showToast("Saved progress is invalid. Start a new game to reset it.");
      return null;
    }
    return parsed;
  } catch (error) {
    console.warn("Unable to parse saved game progress.", error);
    ui.showToast("Saved progress could not be read.");
    return null;
  }
}

function readSave() {
  try {
    return parseSave(localStorage.getItem(SAVE_KEY));
  } catch (error) {
    console.warn("Unable to read saved game progress.", error);
    ui.showToast("Saved progress could not be read in this browser.");
    return null;
  }
}

async function loadSavedProgress() {
  const browserSave = readSave();
  const nativeStorage = window.insiderAlertNative;
  if (!nativeStorage || !nativeStorage.isNative) return browserSave;

  try {
    const nativeRaw = await nativeStorage.getSave();
    const nativeSave = parseSave(nativeRaw);
    if (nativeSave) {
      try {
        localStorage.setItem(SAVE_KEY, nativeRaw);
      } catch (error) {
        console.warn("Unable to mirror native progress to browser storage.", error);
      }
      return nativeSave;
    }
    if (browserSave) await nativeStorage.setSave(JSON.stringify(browserSave));
  } catch (error) {
    console.error("Unable to load native saved game progress.", error);
    ui.showToast("Native save storage is unavailable. Using browser save if present.");
  }
  return browserSave;
}

function persistNativeSave(serialized) {
  const nativeStorage = window.insiderAlertNative;
  if (!nativeStorage || !nativeStorage.isNative) return Promise.resolve(false);
  nativeSaveQueue = nativeSaveQueue
    .then(() => nativeStorage.setSave(serialized))
    .then(() => true)
    .catch(error => {
      console.error("Unable to save native game progress.", error);
      ui.showToast("Native save failed. Browser progress remains available.");
      return false;
    });
  return nativeSaveQueue;
}

function saveProgress(showMessage = true) {
  if (!quests || !inventory) return false;
  const state = quests.saveState();
  const save = {
    version: 2,
    ...state,
    position: { x: player.x, y: player.y },
    direction: player.direction,
    inventoryItems: inventory.ids,
    unlockedLocations
  };
  const serialized = JSON.stringify(save);
  let browserSaved = false;
  try {
    localStorage.setItem(SAVE_KEY, serialized);
    browserSaved = true;
  } catch (error) {
    console.error("Unable to save game progress.", error);
    if (!window.insiderAlertNative || !window.insiderAlertNative.isNative) {
      if (showMessage) ui.showToast("Save failed. Check this browser's storage settings.");
    }
  }
  const nativeStorage = window.insiderAlertNative;
  const nativeWrite = persistNativeSave(serialized);
  if (browserSaved || (nativeStorage && nativeStorage.isNative)) ui.showContinue(true);
  if (showMessage) {
    if (nativeStorage && nativeStorage.isNative) {
      nativeWrite.then(saved => {
        if (saved) ui.showToast("Progress saved on this device.");
      });
    } else if (browserSaved) {
      ui.showToast("Progress saved on this device.");
    }
  }
  return browserSaved || Boolean(nativeStorage && nativeStorage.isNative);
}

async function startNewGame() {
  if (startupPromise) await startupPromise;
  if (await loadSavedProgress() &&
      !window.confirm("Start a new game? This will replace the saved progress on this device.")) {
    return;
  }
  player.x = startPosition.x;
  player.y = startPosition.y;
  player.direction = "down";
  player.animationTime = 0;
  lastRoom = "";
  unlockedLocations = [...allOfficeLocations];
  initializeSystems({});
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch (error) {
    console.warn("Unable to clear the previous save.", error);
  }
  soundFx.unlock();
  beginGame();
  ui.showMissionNotification("MISSION 1 AVAILABLE · REPORT TO THE IT MANAGER");
  saveProgress(false);
}

async function continueGame() {
  if (startupPromise) await startupPromise;
  const saved = await loadSavedProgress();
  if (!saved) {
    ui.showToast("No saved progress was found.");
    ui.showContinue(false);
    return;
  }
  player.x = saved.position.x;
  player.y = saved.position.y;
  if (world.isBlocked(player)) {
    player.x = startPosition.x;
    player.y = startPosition.y;
  }
  player.direction = ["up", "down", "left", "right"].includes(saved.direction)
    ? saved.direction : "down";
  lastRoom = "";
  initializeSystems(saved);
  soundFx.unlock();
  beginGame();
}

function beginGame() {
  running = true;
  paused = false;
  inventoryOpen = false;
  journalOpen = false;
  finalResultsOpen = false;
  dialogue.close();
  ui.hideInventory();
  ui.hideJournal();
  ui.hideResults();
  ui.hideMissionNotification();
  ui.showGame();
  ui.renderQuest(quests);
  ui.setScore(quests.score);
  updateCamera(true);
  updateNavigation();
  canvas.focus({ preventScroll: true });
  if (!quests.activeMission) {
    finalResultsOpen = true;
    paused = true;
    ui.showResults(quests);
  }
}

function togglePause() {
  if (!running || finalResultsOpen) return;
  if (dialogue.isOpen && quests.pendingDecision) return;
  if (dialogue.isOpen) dialogue.close();
  if (inventoryOpen) {
    inventoryOpen = false;
    ui.hideInventory();
  }
  if (journalOpen) {
    journalOpen = false;
    ui.hideJournal();
  }
  paused = !paused;
  if (paused) {
    keys.clear();
    resetJoystick();
    ui.showPause();
    saveProgress(false);
  } else {
    ui.hidePause();
  }
}

function openInventory() {
  if (!running || paused || dialogue.isOpen || finalResultsOpen) return;
  inventoryOpen = true;
  keys.clear();
  resetJoystick();
  inventory.render();
  ui.showInventory();
}

function closeInventory() {
  inventoryOpen = false;
  ui.hideInventory();
}

function openJournal() {
  if (!running || paused || dialogue.isOpen || finalResultsOpen) return;
  journalOpen = true;
  keys.clear();
  resetJoystick();
  ui.renderJournal(quests);
  ui.showJournal();
}

function closeJournal() {
  journalOpen = false;
  ui.hideJournal();
}

function handleNativeBackButton() {
  if (dialogue.isOpen) {
    if (quests.pendingDecision) {
      ui.showToast("Continue the security feedback before leaving this decision.");
    } else {
      dialogue.close();
    }
    return false;
  }
  if (inventoryOpen) {
    closeInventory();
    return false;
  }
  if (journalOpen) {
    closeJournal();
    return false;
  }
  if (finalResultsOpen) {
    finalResultsOpen = false;
    paused = false;
    ui.hideResults();
    ui.hideMissionNotification();
    return false;
  }
  if (running && !paused) {
    togglePause();
    return false;
  }
  return window.confirm("Exit INSIDER ALERT?");
}

async function handleNativeAppState(isActive) {
  if (!isActive) {
    appActive = false;
    if (animationFrameId !== null) {
      cancelAnimationFrame(animationFrameId);
      animationFrameId = null;
    }
    lifecycleWasPaused = paused;
    if (running && !paused) {
      paused = true;
      keys.clear();
      resetJoystick();
    }
    saveProgress(false);
    await nativeSaveQueue;
    return;
  }

  appActive = true;
  lastTime = performance.now();
  if (running && !lifecycleWasPaused) paused = false;
  soundFx.unlock();
  startLoop();
}

function toggleSound() {
  const muted = soundFx.toggleMuted();
  document.querySelectorAll(".sound-toggle").forEach(button => {
    button.textContent = muted ? "Sound: Off" : "Sound: On";
    button.setAttribute("aria-pressed", String(muted));
  });
}

function findNearbyNpc(targetX, targetY) {
  if (targetX !== undefined) {
    const tapped = npcs.find(npc =>
      Math.hypot(targetX - (npc.x + npc.w / 2), targetY - (npc.y + npc.h / 2)) <= 31
    );
    return tapped && tapped.distanceTo(player) <= 68 ? tapped : null;
  }
  let nearest = null;
  let distance = 62;
  for (const npc of npcs) {
    const nextDistance = npc.distanceTo(player);
    if (nextDistance < distance) {
      nearest = npc;
      distance = nextDistance;
    }
  }
  return nearest;
}

function interactAt(targetX, targetY) {
  if (!running || paused || inventoryOpen || journalOpen || dialogue.isOpen) return;
  const npc = findNearbyNpc(targetX, targetY);
  const object = world.getNearbyObject(player, targetX, targetY);
  const playerCenter = { x: player.x + player.w / 2, y: player.y + player.h / 2 };
  let objectDistance = Infinity;
  if (object) {
    if (Number.isFinite(object.w) && Number.isFinite(object.h)) {
      const closestX = Math.max(object.x, Math.min(playerCenter.x, object.x + object.w));
      const closestY = Math.max(object.y, Math.min(playerCenter.y, object.y + object.h));
      objectDistance = Math.hypot(playerCenter.x - closestX, playerCenter.y - closestY);
    } else {
      objectDistance = Math.hypot(
        playerCenter.x - (object.x + 17),
        playerCenter.y - (object.y + 17)
      );
    }
  }
  if (npc && (targetX !== undefined || !object || npc.distanceTo(player) <= objectDistance)) {
    soundFx.play("interact");
    keys.clear();
    resetJoystick();
    dialogue.openNpc(npc);
    return;
  }
  if (targetX !== undefined) {
    const tappedNpc = npcs.find(person =>
      Math.hypot(targetX - (person.x + person.w / 2), targetY - (person.y + person.h / 2)) <= 31
    );
    if (tappedNpc) {
      ui.showToast("Move closer to talk to " + tappedNpc.name + ".");
      return;
    }
  }

  if (!object) {
    ui.showToast("Move closer to an employee or marked office record.");
    return;
  }
  const mission = quests.activeMission;
  if (mission && object.id === mission.challengeObjectId && quests.canStartChallenge()) {
    soundFx.play("interact");
    keys.clear();
    resetJoystick();
    dialogue.openChallenge();
    return;
  }

  const target = object.id ? object : {
    ...object,
    name: world.getObjectTypeName(object),
    description: world.getObjectDescription(object)
  };
  soundFx.play("interact");
  keys.clear();
  resetJoystick();
  dialogue.openObject(target, inspected => {
    const next = quests.getNextObjective();
    if (next && next.objectId === inspected.id) {
      const completed = quests.completeObjective(next.id);
      if (completed && inspected.itemId) inventory.collect(inspected.itemId);
      else if (!completed) ui.showToast("Complete the earlier mission objectives first.");
    }
  });
}

function updateJoystick(event) {
  const joystick = document.getElementById("joystick");
  const knob = document.getElementById("joystick-knob");
  const rect = joystick.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  const radius = rect.width * 0.32;
  let dx = event.clientX - centerX;
  let dy = event.clientY - centerY;
  const distance = Math.hypot(dx, dy);
  if (distance > radius) {
    dx = (dx / distance) * radius;
    dy = (dy / distance) * radius;
  }
  const normalizedX = dx / radius;
  const normalizedY = dy / radius;
  const deadZone = 0.12;
  touchInput.x = Math.abs(normalizedX) < deadZone ? 0 : normalizedX;
  touchInput.y = Math.abs(normalizedY) < deadZone ? 0 : normalizedY;
  knob.style.transform = "translate(" + dx + "px, " + dy + "px)";
}

function resetJoystick() {
  joystickPointerId = null;
  touchInput.x = 0;
  touchInput.y = 0;
  document.getElementById("joystick-knob").style.transform = "translate(0, 0)";
}

function installJoystick() {
  const joystick = document.getElementById("joystick");
  joystick.addEventListener("pointerdown", event => {
    if (!running || paused || inventoryOpen || journalOpen || joystickPointerId !== null) return;
    event.preventDefault();
    joystickPointerId = event.pointerId;
    joystick.setPointerCapture(event.pointerId);
    updateJoystick(event);
  });
  joystick.addEventListener("pointermove", event => {
    if (event.pointerId === joystickPointerId) {
      event.preventDefault();
      updateJoystick(event);
    }
  });
  const release = event => {
    if (event.pointerId === joystickPointerId) resetJoystick();
  };
  joystick.addEventListener("pointerup", release);
  joystick.addEventListener("pointercancel", release);
  joystick.addEventListener("lostpointercapture", release);
}

function bindTouchButton(id, callback) {
  const button = document.getElementById(id);
  button.addEventListener("pointerdown", event => {
    event.preventDefault();
    button.classList.add("is-pressed");
  });
  const release = event => {
    event.preventDefault();
    button.classList.remove("is-pressed");
    if (event.type !== "pointercancel" && event.type !== "lostpointercapture") callback();
  };
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("lostpointercapture", release);
  button.addEventListener("click", event => {
    if (event.detail === 0) callback();
  });
}

window.addEventListener("keydown", event => {
  const key = event.key.toLowerCase();
  if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", " ", "i", "e"].includes(key)) {
    event.preventDefault();
  }
  if (key === "escape") {
    if (dialogue.isOpen && !quests.pendingDecision) dialogue.close();
    else if (inventoryOpen) closeInventory();
    else if (journalOpen) closeJournal();
    else togglePause();
    return;
  }
  if (key === "i") {
    if (inventoryOpen) closeInventory();
    else openInventory();
    return;
  }
  if (key === "e") {
    interactAt();
    return;
  }
  keys.add(key);
});

window.addEventListener("keyup", event => {
  keys.delete(event.key.toLowerCase());
});

canvas.addEventListener("pointerdown", event => {
  if (!ui.touchDevice || !running || paused || inventoryOpen || journalOpen || dialogue.isOpen) return;
  const rect = canvas.getBoundingClientRect();
  const targetX = event.clientX - rect.left + camera.x;
  const targetY = event.clientY - rect.top + camera.y;
  const tappedNpc = npcs.some(npc =>
    Math.hypot(targetX - (npc.x + npc.w / 2), targetY - (npc.y + npc.h / 2)) <= 31
  );
  const tappedObject = world.getNearbyObject(player, targetX, targetY);
  if (tappedNpc || tappedObject) interactAt(targetX, targetY);
});

document.getElementById("start-button").addEventListener("click", () => {
  void startNewGame();
});
document.getElementById("continue-button").addEventListener("click", () => {
  void continueGame();
});
document.getElementById("resume-button").addEventListener("click", togglePause);
document.getElementById("save-button").addEventListener("click", () => saveProgress(true));
document.getElementById("restart-button").addEventListener("click", () => {
  void startNewGame();
});
document.getElementById("inventory-close-button").addEventListener("click", closeInventory);
document.getElementById("journal-button").addEventListener("click", openJournal);
document.getElementById("journal-close-button").addEventListener("click", closeJournal);
document.querySelectorAll(".sound-toggle").forEach(button => {
  button.addEventListener("click", toggleSound);
});
document.getElementById("results-close-button").addEventListener("click", () => {
  finalResultsOpen = false;
  paused = false;
  ui.hideResults();
  ui.hideMissionNotification();
});
document.getElementById("inventory-panel").addEventListener("pointerdown", event => {
  if (event.target.id === "inventory-panel") closeInventory();
});
document.getElementById("journal-panel").addEventListener("pointerdown", event => {
  if (event.target.id === "journal-panel") closeJournal();
});
bindTouchButton("interact-button", () => interactAt());
bindTouchButton("inventory-button", openInventory);
bindTouchButton("menu-button", togglePause);
installJoystick();

window.addEventListener("resize", resizeCanvas);
window.addEventListener("pagehide", () => {
  if (running) saveProgress(false);
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && running) saveProgress(false);
});

async function initializeApplication() {
  startupPromise = loadSavedProgress();
  const existingSave = await startupPromise;
  ui.showContinue(Boolean(existingSave));
  initializeSystems(existingSave || {});
  resizeCanvas();
  startLoop();

  if (window.insiderAlertNative && window.insiderAlertNative.isNative) {
    try {
      await window.insiderAlertNative.initialize({
        handleBackButton: handleNativeBackButton,
        handleAppState: handleNativeAppState
      });
    } catch (error) {
      console.error("Unable to initialize native mobile features.", error);
      ui.showToast("Some native mobile features could not be initialized.");
    }
  }
}

void initializeApplication().catch(error => {
  console.error("Unable to initialize the game.", error);
  ui.showToast("The game could not be initialized.");
});
