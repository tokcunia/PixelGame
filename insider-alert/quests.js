const MISSION_DATA = [
  {
    id: 1,
    title: "Suspicious Activity",
    description: "Investigate reports of confidential files being copied to a personal USB drive.",
    objectives: [
      { id: "talk-it-manager", text: "Talk to the IT Manager.", npcId: "it-manager" },
      { id: "visit-open-office", text: "Visit the Open Office.", room: "Open Office" },
      { id: "investigate-usb", text: "Investigate the suspicious USB activity.", objectId: "usb-terminal" }
    ],
    challengeObjectId: "usb-terminal",
    challenge: {
      scenario: "An employee is copying confidential company documents to a personal USB drive. What is the main security risk?",
      learning: "Security Education, Training and Awareness",
      answers: [
        "A. Unauthorized transfer of confidential information.",
        "B. Normal computer maintenance.",
        "C. Improved network performance."
      ],
      correct: 0,
      explanation: "Correct. An unapproved copy can expose confidential information outside the company's controls.",
      consequences: [
        "",
        "This is not routine maintenance. Moving data to a personal device creates an unauthorized copy that the company cannot protect.",
        "Copying files to USB does not improve network performance; it risks exposing confidential data."
      ]
    }
  },
  {
    id: 2,
    title: "Investigation",
    description: "Correlate the USB activity with access records and use authorized reporting channels.",
    objectives: [
      { id: "talk-network-admin", text: "Talk to the Network Administrator.", npcId: "network-admin" },
      { id: "visit-it-department", text: "Visit the IT Department.", room: "IT Department" },
      { id: "review-access-report", text: "Review the employee access report.", objectId: "access-report" }
    ],
    challengeObjectId: "access-report",
    challenge: {
      scenario: "The access log shows unusual file activity. What should the IT Security Officer do?",
      learning: "Access Control and Information Protection",
      answers: [
        "A. Ignore the activity.",
        "B. Report it and initiate an authorized investigation.",
        "C. Allow the employee to continue transferring files."
      ],
      correct: 1,
      explanation: "Correct. Reporting through approved channels lets the organization investigate, verify access, and apply proportionate controls.",
      consequences: [
        "Ignoring a credible signal can allow exposure to continue and leaves the organization without a documented response.",
        "",
        "Allowing an unapproved transfer to continue increases exposure. Preserve the facts and follow authorized incident procedures."
      ]
    }
  },
  {
    id: 3,
    title: "Incident Response",
    description: "Coordinate a careful response that preserves evidence and limits further exposure.",
    objectives: [
      { id: "visit-security-office", text: "Visit the Security Office.", room: "Security Office" },
      { id: "talk-security-officer", text: "Talk to the Security Officer.", npcId: "security-officer" },
      { id: "review-incident-evidence", text: "Review the incident evidence.", objectId: "incident-record" }
    ],
    challengeObjectId: "incident-record",
    challenge: {
      scenario: "The company confirms that confidential documents were copied without authorization. What is the most appropriate response?",
      learning: "Incident Management and Evidence Preservation",
      answers: [
        "A. Delete all investigation records.",
        "B. Publicly accuse the employee.",
        "C. Preserve relevant evidence, restrict access through authorized procedures, and report the incident."
      ],
      correct: 2,
      explanation: "Correct. Preserve relevant records, contain exposure using authorized procedures, and keep the response confidential and documented.",
      consequences: [
        "Deleting records can destroy useful evidence and undermine a reliable investigation.",
        "Public accusations can compromise privacy and fairness. Share incident information only with authorized people.",
        ""
      ]
    }
  },
  {
    id: 4,
    title: "Ethics and Law",
    description: "Apply confidentiality, company policy, and professional judgment to the final decision.",
    objectives: [
      { id: "visit-meeting-room", text: "Visit the Meeting Room.", room: "Meeting Room" },
      { id: "talk-hr-manager", text: "Talk to the HR Manager.", npcId: "hr-manager" },
      { id: "review-security-policy", text: "Review the company security policy.", objectId: "security-policy" }
    ],
    challengeObjectId: "security-policy",
    challenge: {
      scenario: "The employee says the files were copied to a personal USB to finish work at home. Is this acceptable without authorization?",
      learning: "Professional Ethics and Legal Responsibilities",
      answers: [
        "A. Yes, because the employee wants to finish the work.",
        "B. No. Confidential information must be handled under company policy and authorization.",
        "C. Yes, because the employee is leaving the company."
      ],
      correct: 1,
      explanation: "Correct. Confidentiality and professional duties still apply. Follow approved access and transfer methods; legal consequences depend on applicable law and circumstances.",
      consequences: [
        "Good intentions do not replace authorization or approved safeguards for confidential data.",
        "",
        "Leaving the organization does not make an unauthorized copy acceptable. Follow policy and approved offboarding procedures."
      ]
    }
  }
];

class QuestSystem {
  constructor(savedState = {}, onChange = () => {}) {
    this.onChange = onChange;
    const savedObjectives = savedState.objectives &&
      typeof savedState.objectives === "object" && !Array.isArray(savedState.objectives)
      ? savedState.objectives : {};
    const objectives = {};
    for (const mission of MISSION_DATA) {
      const rawProgress = savedObjectives[String(mission.id)];
      const raw = rawProgress && typeof rawProgress === "object" && !Array.isArray(rawProgress)
        ? rawProgress : {};
      const progress = {};
      let earlierComplete = true;
      for (const objective of mission.objectives) {
        const complete = earlierComplete && raw[objective.id] === true;
        progress[objective.id] = complete;
        if (!complete) earlierComplete = false;
      }
      progress.challengeComplete = raw.challengeComplete === true &&
        mission.objectives.every(objective => progress[objective.id]);
      objectives[String(mission.id)] = progress;
    }
    this.state = {
      currentMission: 1,
      completedMissions: [],
      objectives,
      achievements: Array.isArray(savedState.achievements) &&
        savedState.achievements.includes("Security Defender") ? ["Security Defender"] : [],
      score: Number.isFinite(savedState.score)
        ? Math.max(0, Math.min(120, savedState.score)) : 0
    };
    const savedCompleted = new Set(
      Array.isArray(savedState.completedMissions)
        ? savedState.completedMissions.filter(id => Number.isInteger(id) && id >= 1 && id <= 4) : []
    );
    for (const mission of MISSION_DATA) {
      const progress = objectives[String(mission.id)];
      const objectivesComplete = mission.objectives.every(objective => progress[objective.id]);
      if (!savedCompleted.has(mission.id) || !objectivesComplete || !progress.challengeComplete) break;
      this.state.completedMissions.push(mission.id);
    }
    this.pendingDecision = null;
    this.normalizeProgress();
  }

  normalizeProgress() {
    if (this.state.completedMissions.length === 4) {
      this.state.currentMission = 5;
      if (!this.state.achievements.includes("Security Defender")) {
        this.state.achievements.push("Security Defender");
      }
    } else {
      this.state.currentMission = this.state.completedMissions.length + 1;
      this.state.achievements = this.state.achievements.filter(item => item !== "Security Defender");
    }
  }

  get activeMission() {
    return MISSION_DATA.find(mission => mission.id === this.state.currentMission) || null;
  }

  get score() {
    return this.state.score;
  }

  get completedMissions() {
    return [...this.state.completedMissions];
  }

  get achievements() {
    return [...this.state.achievements];
  }

  get rank() {
    if (this.state.completedMissions.length === 4) return "Security Defender";
    if (this.state.score >= 60) return "Cybersecurity Specialist";
    if (this.state.score >= 30) return "Junior Security Officer";
    return "Security Trainee";
  }

  missionProgress(missionId) {
    return this.state.objectives[String(missionId)] ||
      (this.state.objectives[String(missionId)] = {});
  }

  isObjectiveComplete(missionId, objectiveId) {
    return Boolean(this.missionProgress(missionId)[objectiveId]);
  }

  wasObjectCompleted(objectId) {
    return MISSION_DATA.some(mission =>
      mission.objectives.some(objective =>
        objective.objectId === objectId &&
        this.isObjectiveComplete(mission.id, objective.id)
      )
    );
  }

  wasNpcObjectiveCompleted(npcId) {
    return MISSION_DATA.some(mission =>
      mission.objectives.some(objective =>
        objective.npcId === npcId &&
        this.isObjectiveComplete(mission.id, objective.id)
      )
    );
  }

  getNextObjective() {
    const mission = this.activeMission;
    if (!mission) return null;
    const progress = this.missionProgress(mission.id);
    const objective = mission.objectives.find(item => !progress[item.id]);
    if (objective) return objective;
    if (!progress.challengeComplete) {
      return {
        id: "challenge-" + mission.id,
        text: "Complete the security decision.",
        objectId: mission.challengeObjectId,
        isChallenge: true
      };
    }
    return null;
  }

  canStartChallenge() {
    const mission = this.activeMission;
    if (!mission || this.pendingDecision) return false;
    const progress = this.missionProgress(mission.id);
    return mission.objectives.every(item => progress[item.id]) && !progress.challengeComplete;
  }

  completeObjective(objectiveId) {
    const mission = this.activeMission;
    if (!mission) return false;
    const index = mission.objectives.findIndex(item => item.id === objectiveId);
    if (index < 0) return false;
    const progress = this.missionProgress(mission.id);
    if (progress[objectiveId]) return false;
    const earlierObjectivesComplete = mission.objectives
      .slice(0, index)
      .every(item => progress[item.id]);
    if (!earlierObjectivesComplete) return false;
    progress[objectiveId] = true;
    this.onChange({ type: "objective", mission, objectiveId });
    return true;
  }

  visitRoom(roomName) {
    const next = this.getNextObjective();
    if (!next || next.room !== roomName) return false;
    return this.completeObjective(next.id);
  }

  answerChallenge(answerIndex) {
    const mission = this.activeMission;
    if (!mission || !this.canStartChallenge() ||
        !Number.isInteger(answerIndex) || answerIndex < 0 ||
        answerIndex >= mission.challenge.answers.length) return null;
    const isCorrect = answerIndex === mission.challenge.correct;
    this.pendingDecision = { missionId: mission.id, isCorrect };
    return {
      isCorrect,
      explanation: isCorrect
        ? mission.challenge.explanation
        : mission.challenge.consequences[answerIndex]
    };
  }

  finishChallenge() {
    const mission = this.activeMission;
    if (!mission || !this.pendingDecision ||
        this.pendingDecision.missionId !== mission.id) return null;
    const progress = this.missionProgress(mission.id);
    progress.challengeComplete = true;
    this.state.completedMissions.push(mission.id);
    if (this.pendingDecision.isCorrect) this.state.score += 10;
    this.state.score += 20;
    this.pendingDecision = null;
    if (this.state.completedMissions.length === 4) {
      this.state.currentMission = 5;
      if (!this.state.achievements.includes("Security Defender")) {
        this.state.achievements.push("Security Defender");
      }
    } else {
      this.state.currentMission = mission.id + 1;
    }
    this.onChange({
      type: this.state.currentMission === 5 ? "game-complete" : "mission-complete",
      mission,
      nextMission: this.activeMission
    });
    return { mission, nextMission: this.activeMission };
  }

  saveState() {
    return {
      currentMission: this.state.currentMission,
      completedMissions: [...this.state.completedMissions],
      objectives: JSON.parse(JSON.stringify(this.state.objectives)),
      achievements: [...this.state.achievements],
      score: this.state.score
    };
  }
}
