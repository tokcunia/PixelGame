class UI {
  constructor() {
    this.menu = document.getElementById("main-menu");
    this.pauseMenu = document.getElementById("pause-menu");
    this.inventoryPanel = document.getElementById("inventory-panel");
    this.hud = document.getElementById("hud");
    this.scoreValue = document.getElementById("score-value");
    this.desktopHint = document.getElementById("desktop-hint");
    this.touchControls = document.getElementById("touch-controls");
    this.rotateHint = document.getElementById("rotate-hint");
    this.continueButton = document.getElementById("continue-button");
    this.toastElement = document.getElementById("toast");
    this.questTracker = document.getElementById("quest-tracker");
    this.questTitle = document.getElementById("quest-title");
    this.questObjectives = document.getElementById("quest-objectives");
    this.navigationWidget = document.getElementById("navigation-widget");
    this.navArrow = document.getElementById("nav-arrow");
    this.navLabel = document.getElementById("nav-label");
    this.interactionPrompt = document.getElementById("interaction-prompt");
    this.missionNotification = document.getElementById("mission-notification");
    this.journalPanel = document.getElementById("journal-panel");
    this.journalContent = document.getElementById("journal-content");
    this.resultsPanel = document.getElementById("results-panel");
    this.resultsContent = document.getElementById("results-content");
    this.currentRoom = "";
    this.currentNavigationText = "";
    this.currentNavigationBearing = null;
    this.toastTimer = 0;
    this.notificationTimer = 0;
    this.touchDevice = false;
    this.updateInputMode();
    document.getElementById("quest-tracker-toggle").addEventListener("click", event => {
      const button = event.currentTarget;
      const content = this.questObjectives;
      const expanded = button.getAttribute("aria-expanded") === "true";
      button.setAttribute("aria-expanded", String(!expanded));
      content.classList.toggle("hidden", expanded);
      document.getElementById("quest-toggle-icon").textContent = expanded ? "+" : "−";
    });
    document.getElementById("minimap-toggle").addEventListener("click", event => {
      const button = event.currentTarget;
      const expanded = button.classList.toggle("expanded");
      button.setAttribute("aria-expanded", String(expanded));
      button.setAttribute("aria-label", expanded ? "Minimize minimap" : "Expand minimap");
    });
    window.addEventListener("orientationchange", () => this.updateOrientationHint());
    window.addEventListener("resize", () => {
      this.updateInputMode();
      this.updateOrientationHint();
    });
  }

  showGame() {
    this.menu.classList.add("hidden");
    this.pauseMenu.classList.add("hidden");
    this.hud.classList.remove("hidden");
    document.getElementById("minimap-toggle").classList.remove("hidden");
    this.showQuestTracker(true);
  }

  showPause() {
    this.inventoryPanel.classList.add("hidden");
    this.pauseMenu.classList.remove("hidden");
  }

  showQuestTracker(visible) {
    this.questTracker.classList.toggle("hidden", !visible);
  }

  renderQuest(quests) {
    const mission = quests.activeMission;
    if (!mission) {
      this.questTitle.textContent = "All missions complete";
      this.questObjectives.textContent = "Security Defender badge unlocked.";
      return;
    }
    this.questTitle.textContent = "M" + mission.id + ": " + mission.title;
    this.questObjectives.replaceChildren();
    const summary = document.createElement("p");
    summary.textContent = mission.description;
    this.questObjectives.appendChild(summary);
    const list = document.createElement("ul");
    const progress = quests.missionProgress(mission.id);
    for (const objective of mission.objectives) {
      const item = document.createElement("li");
      item.className = progress[objective.id] ? "done" : "";
      const detailButton = document.createElement("button");
      detailButton.type = "button";
      detailButton.className = "objective-detail";
      detailButton.textContent = objective.text;
      detailButton.addEventListener("click", () => {
        this.showToast(mission.description + " " + objective.text);
      });
      item.appendChild(detailButton);
      list.appendChild(item);
    }
    if (progress.challengeComplete) {
      const item = document.createElement("li");
      item.textContent = "Decision challenge complete.";
      item.className = "done";
      list.appendChild(item);
    } else if (quests.canStartChallenge()) {
      const item = document.createElement("li");
      item.textContent = "Return to the marked terminal to take the challenge.";
      list.appendChild(item);
    }
    this.questObjectives.appendChild(list);
  }

  setNavigation(objective, distance, bearing) {
    const active = Boolean(objective && Number.isFinite(distance) && Number.isFinite(bearing));
    this.navigationWidget.classList.toggle("hidden", !active);
    if (!active) {
      this.currentNavigationText = "";
      this.currentNavigationBearing = null;
      return;
    }
    const text = objective + " · " + distance + " m";
    if (text !== this.currentNavigationText) {
      this.currentNavigationText = text;
      this.navLabel.textContent = text;
    }
    const angleDelta = this.currentNavigationBearing === null ? Infinity :
      Math.abs(((bearing - this.currentNavigationBearing + 540) % 360) - 180);
    if (angleDelta > 0.8) {
      this.currentNavigationBearing = bearing;
      this.navArrow.style.transform = "rotate(" + bearing + "deg)";
    }
  }

  setInteractionPrompt(label) {
    const active = Boolean(label);
    this.interactionPrompt.classList.toggle("hidden", !active);
    this.interactionPrompt.textContent = active ? "E / TAP · " + label : "";
  }

  showMissionNotification(message, isFinal = false) {
    this.missionNotification.textContent = message;
    this.missionNotification.classList.remove("hidden");
    window.clearTimeout(this.notificationTimer);
    if (!isFinal) {
      this.notificationTimer = window.setTimeout(() => {
        this.missionNotification.classList.add("hidden");
      }, 3200);
    }
  }

  hideMissionNotification() {
    this.missionNotification.classList.add("hidden");
    window.clearTimeout(this.notificationTimer);
  }

  renderJournal(quests) {
    this.journalContent.replaceChildren();
    for (const mission of MISSION_DATA) {
      const section = document.createElement("section");
      section.className = "journal-mission" +
        (quests.completedMissions.includes(mission.id) ? " completed" : "");
      const title = document.createElement("h3");
      title.textContent = "Mission " + mission.id + ": " + mission.title;
      const description = document.createElement("p");
      description.textContent = mission.description;
      const list = document.createElement("ul");
      const progress = quests.missionProgress(mission.id);
      for (const objective of mission.objectives) {
        const row = document.createElement("li");
        row.textContent = (progress[objective.id] ? "✓ " : "• ") + objective.text;
        list.appendChild(row);
      }
      const status = document.createElement("p");
      status.textContent = quests.completedMissions.includes(mission.id)
        ? "Completed"
        : mission.id === quests.state.currentMission
          ? "In progress"
          : mission.id > quests.state.currentMission ? "Locked" : "Completed";
      section.append(title, description, list, status);
      this.journalContent.appendChild(section);
    }
  }

  showResults(quests) {
    this.resultsContent.replaceChildren();
    const summary = document.createElement("p");
    summary.innerHTML = "Security Points: <strong>" + quests.score +
      "</strong><br>Missions completed: <strong>" +
      quests.completedMissions.length + " / 4</strong><br>Final rank: <strong>" +
      quests.rank + "</strong>";
    this.resultsContent.appendChild(summary);
    const badge = document.createElement("p");
    badge.textContent = "Achievement: " + quests.achievements.join(", ");
    this.resultsContent.appendChild(badge);
    const learning = document.createElement("ul");
    [
      "Recognize insider-risk signals and verify facts fairly.",
      "Apply access controls and approved information-transfer methods.",
      "Report incidents promptly and preserve relevant evidence.",
      "Protect employee and customer confidentiality.",
      "Use professional ethics and follow applicable policies and laws."
    ].forEach(text => {
      const item = document.createElement("li");
      item.textContent = text;
      learning.appendChild(item);
    });
    this.resultsContent.appendChild(learning);
    this.resultsPanel.classList.remove("hidden");
  }

  hideResults() {
    this.resultsPanel.classList.add("hidden");
  }

  showJournal() {
    this.journalPanel.classList.remove("hidden");
  }

  hideJournal() {
    this.journalPanel.classList.add("hidden");
  }

  hidePause() {
    this.pauseMenu.classList.add("hidden");
  }

  showInventory() {
    this.inventoryPanel.classList.remove("hidden");
  }

  hideInventory() {
    this.inventoryPanel.classList.add("hidden");
  }

  isPortrait() {
    return window.matchMedia("(orientation: portrait)").matches;
  }

  updateInputMode() {
    this.touchDevice = this.touchDevice ||
      window.matchMedia("(pointer: coarse)").matches ||
      navigator.maxTouchPoints > 0 ||
      window.matchMedia("(max-width: 700px)").matches;
    this.desktopHint.classList.toggle("hidden", this.touchDevice);
    this.touchControls.classList.toggle("hidden", !this.touchDevice);
  }

  updateOrientationHint() {
    this.rotateHint.classList.toggle("hidden", !this.touchDevice || !this.isPortrait());
  }

  showContinue(hasSave) {
    this.continueButton.classList.toggle("hidden", !hasSave);
  }

  setRoomName(name) {
    if (this.currentRoom === name) return;
    this.currentRoom = name;
    document.getElementById("room-name").textContent = name;
  }

  showToast(message) {
    this.toastElement.textContent = message;
    this.toastElement.classList.remove("hidden");
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toastElement.classList.add("hidden");
    }, 2400);
  }

  setScore(score) {
    this.scoreValue.textContent = String(score);
  }
}
