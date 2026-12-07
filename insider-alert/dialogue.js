const NPC_DIALOGUE = {
  "it-manager": {
    lines: [
      "Our audit tools flagged unusual access to confidential employee and customer files.",
      "We also saw removable-media activity. Please document what you find and use the approved incident channel."
    ],
    choice: "I'll investigate and report through the approved process.",
    item: "security-incident-report"
  },
  "network-admin": {
    lines: [
      "The access log shows a burst of file reads shortly before the USB event.",
      "Logs show activity, not intent. Compare the records with authorized work and preserve the original report."
    ],
    choice: "I'll review the access report and keep the evidence intact.",
    item: "employee-access-report"
  },
  "security-officer": {
    lines: [
      "The incident has been escalated to the response team.",
      "Limit further exposure through authorized procedures. Keep evidence unchanged and restrict details to people who need to know."
    ],
    choice: "I'll preserve the records and follow the response plan.",
    item: "investigation-notes"
  },
  "hr-manager": {
    lines: [
      "The employee says the files were copied to finish work at home.",
      "We should hear the facts fairly, protect confidentiality, and follow company policy. Legal outcomes depend on applicable law and circumstances."
    ],
    choice: "I'll apply the policy consistently and keep the matter confidential.",
    item: "company-security-policy"
  },
  "regular-employee": {
    lines: [
      "I noticed Jordan asking whether a personal USB drive could be used at work.",
      "I don't know what was copied. Please treat that as a lead to verify, not as proof."
    ],
    choice: "Thanks. I'll record this as an unverified observation."
  },
  "suspicious-employee": {
    lines: [
      "I copied some files because I thought I would need them to finish work at home.",
      "I didn't ask first. I understand now that confidential files have to stay in approved systems."
    ],
    choice: "I'll document your explanation and refer it through the authorized process."
  }
};

class DialogueSystem {
  constructor({ quests, inventory, onChange = () => {} }) {
    this.quests = quests;
    this.inventory = inventory;
    this.onChange = onChange;
    this.panel = document.getElementById("dialogue-panel");
    this.kind = document.getElementById("dialogue-kind");
    this.speaker = document.getElementById("dialogue-speaker");
    this.text = document.getElementById("dialogue-text");
    this.choices = document.getElementById("dialogue-choices");
    this.mode = null;
    this.currentNpc = null;
    this.currentObject = null;
    this.challengeFeedback = null;
    this.lineIndex = 0;
  }

  openNpc(npc) {
    this.mode = "npc";
    this.panel.classList.remove("is-correct", "is-incorrect");
    this.currentNpc = npc;
    this.lineIndex = 0;
    this.challengeFeedback = null;
    this.renderNpcLine();
    this.panel.classList.remove("hidden");
    this.onChange({ type: "dialogue-open" });
  }

  renderNpcLine() {
    const data = NPC_DIALOGUE[this.currentNpc.id];
    const next = this.quests.getNextObjective();
    const isMissionConversation = next && next.npcId === this.currentNpc.id;
    this.kind.textContent = this.currentNpc.role.toUpperCase();
    this.speaker.textContent = this.currentNpc.name;
    this.text.textContent = data.lines[this.lineIndex];
    this.choices.replaceChildren();

    if (this.lineIndex < data.lines.length - 1) {
      this.addChoice("Continue", () => {
        this.lineIndex += 1;
        this.renderNpcLine();
      });
      return;
    }

    const choiceText = isMissionConversation
      ? data.choice
      : this.currentNpc.id === "suspicious-employee"
        ? data.choice
        : "Thanks. I'll keep this information in mind.";
    this.addChoice(choiceText, () => {
      let updated = false;
      if (isMissionConversation) {
        updated = this.quests.completeObjective(next.id);
      }
      if (data.item) this.inventory.collect(data.item);
      this.close();
      if (isMissionConversation && !updated) {
        this.onChange({ type: "objective-locked" });
      } else {
        this.onChange({ type: "npc-conversation", npc: this.currentNpc });
      }
    });
    this.addChoice("End conversation", () => this.close());
  }

  openObject(object, onInspect) {
    this.mode = "object";
    this.panel.classList.remove("is-correct", "is-incorrect");
    this.currentObject = object;
    this.kind.textContent = object.name.toUpperCase();
    this.speaker.textContent = object.name;
    this.text.textContent = object.description;
    this.choices.replaceChildren();
    this.addChoice("Inspect", () => {
      onInspect(object);
      this.close();
    });
    this.addChoice("Close", () => this.close());
    this.panel.classList.remove("hidden");
    this.onChange({ type: "dialogue-open" });
  }

  openChallenge() {
    if (!this.quests.canStartChallenge()) return false;
    const mission = this.quests.activeMission;
    this.mode = "challenge";
    this.panel.classList.remove("is-correct", "is-incorrect");
    this.currentObject = null;
    this.challengeFeedback = null;
    this.kind.textContent = mission.challenge.learning.toUpperCase();
    this.speaker.textContent = "Decision Challenge";
    this.text.textContent = mission.challenge.scenario;
    this.choices.replaceChildren();
    mission.challenge.answers.forEach((answer, index) => {
      this.addChoice(answer, () => this.answerChallenge(index));
    });
    this.panel.classList.remove("hidden");
    this.onChange({ type: "challenge-open" });
    return true;
  }

  answerChallenge(index) {
    const result = this.quests.answerChallenge(index);
    if (!result) return;
    const mission = this.quests.activeMission;
    this.challengeFeedback = result;
    this.panel.classList.toggle("is-correct", result.isCorrect);
    this.panel.classList.toggle("is-incorrect", !result.isCorrect);
    this.kind.textContent = result.isCorrect ? "CORRECT · +10 SECURITY POINTS" : "REVIEW THE DECISION";
    this.speaker.textContent = result.isCorrect ? "Good security decision" : "Learning feedback";
    this.text.textContent = result.explanation;
    this.choices.replaceChildren();
    this.addChoice("Continue", () => {
      const completion = this.quests.finishChallenge();
      if (!completion) return;
      this.close();
      this.onChange({ type: "challenge-finished", completion });
    });
    this.onChange({ type: result.isCorrect ? "correct-answer" : "incorrect-answer", mission });
  }

  addChoice(label, handler) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", handler);
    this.choices.appendChild(button);
  }

  close() {
    this.mode = null;
    this.panel.classList.remove("is-correct", "is-incorrect");
    this.currentNpc = null;
    this.currentObject = null;
    this.panel.classList.add("hidden");
  }

  get isOpen() {
    return !this.panel.classList.contains("hidden");
  }
}
