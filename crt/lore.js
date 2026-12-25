// Company lore: every line of it, in one place, so it can be edited without touching code.
// Tone: dry, calm, unsettling through politeness. No em dashes.

export const LORE = {
  founder: "Ansel Dorr",
  founderTitle: "Founder",
  founderPlaque: ["ANSEL DORR", "FOUNDER", "STEPPED OUT TO CHECK SOMETHING"],
  manager: "Mr. Milchick",
  managerPlaque: ["MR. MILCHICK", "PORTRAIT PENDING"],
  // Typed into Terminal, this opens the door. Matching ignores case, spaces and punctuation.
  phrase: "he is only in the next room",

  // Rare memos on the desktop. One at a time, never during the game, the novel or a project link.
  memos: [
    "Great work today. We noticed you paused just now. We loved that.",
    "You closed a window. It has been reopened in your file.",
    "Your enthusiasm has been measured. A second measurement is scheduled.",
    "A reminder that Mr. Dorr is not missing. Please stop asking the terminal where he is.",
    "The humming has been approved.",
    "Thank you for not opening the door. We see it, and we are grateful.",
    "Someone left a chair warm. Whoever it was: thank you.",
    "Your visit has been extended. No action is needed.",
    "Please do not count the chairs. The number is correct.",
  ],
  memoTitle: "Memo",
  memoSign: "Mr. Milchick",
  // seconds on the desktop before the first memo, the gap after that, and the most per visit
  memoFirst: 75,
  memoGap: [170, 290],
  memoMax: 3,

  handbookName: "Handbook.txt",
  handbook: [
    "PBOY INC. EMPLOYEE HANDBOOK",
    "Revision 9. Please do not keep older revisions.",
    "",
    "1. Arrive calm. Calm is provided at the door.",
    "",
    "2. Your desk is yours for as long as you are at it.",
    "",
    "3. The hum is part of the building. Do not hum back.",
    "",
    "4. If anyone asks where Mr. Dorr is, answer plainly. He is only in the next room.",
    "",
    "5. There is no next room on the floor plan. This is not a contradiction.",
    "",
    "6. Gratitude is mandatory and lasts one minute. Standing is encouraged.",
    "",
    "7. Do not count the chairs.",
    "",
    "8. The terminals listen. Speak to them as you would to Mr. Dorr.",
    "",
    "9. ████████ ███ ████ ██ ███ ██████ ████ ████████",
    "",
    "Signed, Mr. Milchick, on behalf of Mr. Dorr, who is only in the next room.",
  ].join("\n"),

  // Terminal lines. "where is dorr" and its friends answer with the phrase; they are not in help.
  whereIs: "He is only in the next room.",
  wrongDoor: "That door is locked from this side.",
  doorOpens: ["You hear the hum stop.", "The door is open."],

  // Moment of Gratitude, after a finished file in Microdata Cleaning
  gratitudeTitle: "A MOMENT OF GRATITUDE",
  gratitudeLines: ["Please stand.", "Think warmly of Mr. Dorr, who is only in the next room."],
  gratitudeSeconds: 60,
  gratitudeSkip: "Sit down",

  // The chapel behind the door
  chapelTitle: "The Next Room",
  chapelLines: [
    "Nine chairs. One of them is warm.",
    "Mr. Dorr is not here. He has only stepped into the next room.",
  ],
  chapelWarm: "Still warm.",
  chapelChair: "Not yet.",
  chapelDoor: "The next room is occupied.",
  chapelFrame: "Ansel Dorr. Founder.",
};
