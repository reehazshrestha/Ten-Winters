# Cutscenes and dialogue

All cutscenes are in-engine, letterboxed, skippable (hold Space/Enter 0.6 s), with subtitles always available. A shot ends when its voice lines end plus 0.4 s. `dialogue.json` holds the same lines as data; keep the two in step.


## C00: Prologue: The Closed Gate

Title to first control. Night, blizzard. Black screen, then ten-years-ago image: a gate seen from outside.

**Shot 1.** Black. Wind only. 2 s.

- `c00_01` **NARRATOR** (slow, old, tired): "Ten winters ago, a dying lord gave one last order. Close the gate. Let no one in."

**Shot 2.** Slow push toward the closed gate, snow blowing across.

- `c00_02` **NARRATOR** (quieter on the last sentence): "Outside it, in the snow, stood his own people. Among them... a boy of twelve."

**Shot 3.** Smash to present. Ren's hand on the sword hilt, tilt up to his face.

- `c00_03` **REN** (low, controlled): "We knocked until my mother's hands stopped moving."

**Shot 4.** Wide: rooftop, keep behind, title card 十冬.


## C01: The Gatekeeper

Before fight 1. Jinpachi sits on the roof edge with a jar, sword across knees.

**Shot 1.** Over Ren's shoulder. Jinpachi does not turn.

- `c01_01` **JINPACHI** (gravelly, lazy): "Road's closed, boy. Been closed a long time."

**Shot 2.** Medium on Ren.

- `c01_02` **REN** (flat, certain): "You dropped the bar on that gate. I heard your voice through the wood."

**Shot 3.** Jinpachi stops drinking. Close up.

- `c01_03` **JINPACHI** (shaken, pause first): "No... The little one. With the red cord."
- `c01_04` **JINPACHI** (small): "I had orders. God help me, I had orders!"

**Shot 4.** Jinpachi stands, draws. Low angle.

- `c01_05` **JINPACHI** (rising to a shout): "If you lived... then what was any of it for? Draw your sword!"


## C02: The Red Cord

After fight 1.

**Shot 1.** Jinpachi on his knees. Ren's blade at rest, not raised.

- `c02_01` **JINPACHI** (breathless): "Do it. I have waited ten years for someone to do it."

**Shot 2.** Close on Ren.

- `c02_02` **REN** (anger held back): "My mother waited. In the snow. Who gave the order?"

**Shot 3.** Jinpachi holds out a frayed red cord.

- `c02_03` **JINPACHI** (each sentence slower): "The lord spoke it. Masatora swore to it. And an oath to a dead man can't be taken back."

**Shot 4.** Ren takes the cord, ties it to his sword. Insert shot.


## C03: The Masked Captain

Before fight 2. Lanterns go out one by one.

**Shot 1.** Lanterns die. Kagemaru drops from the keep behind Ren.

- `c03_01` **KAGEMARU** (cold, amused): "You carry his cord. So the drunk finally opened his mouth."

**Shot 2.** Two-shot, circling.

- `c03_02` **REN** (steady): "Stand aside. My quarrel is with Masatora."
- `c03_03` **KAGEMARU** (soft): "Everyone's quarrel is with Masatora. I am why none of them reach him."

**Shot 3.** Kagemaru raises the mask slightly: an old burn.

- `c03_04` **KAGEMARU** (bitter): "I stood outside that gate too. I climbed back in. You should have done the same."

**Shot 4.** Mask down, blade up.

- `c03_05` **REN** (quiet): "Then you know why I won't stop."


## C04: The Seal

After fight 2. The lord's seal and last letter.

**Shot 1.** Ren opens a lacquer box found on Kagemaru.

- `c04_01` **KAGEMARU** (weak): "Read it. I never could make him read it."

**Shot 2.** Insert: letter. Lord Hoshino's voice.

- `c04_02` **HOSHINO** (warm, frail): "Masatora. The fever has passed. I was wrong to fear them. Open the gate at dawn."

**Shot 3.** Close on Ren, long silence.

- `c04_03` **REN** (barely voiced): "It was never sent. She died... and it was never sent."
- `c04_04` **KAGEMARU** (ashamed): "The lord died before dawn. I found it. A captain who opened the gate then would have had to answer for the dead."


## C05: General Onikage Masatora

Before final fight. Moon behind the general.

**Shot 1.** Long walk toward Masatora, camera behind Ren.

- `c05_01` **MASATORA** (deep, formal): "Ten years I have guarded that gate. No one has passed it. Not once."

**Shot 2.** Close on the horned helm.

- `c05_02` **REN** (sharp): "You guarded it against children."
- `c05_03` **MASATORA** (the crack shows on 'only'): "I kept my word! Without it, I am only the man who did this."

**Shot 3.** Ren holds up the letter.

- `c05_04` **REN** (urgent): "He took it back. Read it."

**Shot 4.** Masatora looks, then draws.

- `c05_05` **MASATORA** (denial into roar): "No. If that is true... No! Come, then. Prove it with steel!"


## C06: Second Oath

Phase change of final fight (after first deathblow). 8 s, skippable.

**Shot 1.** Masatora on one knee, helm cracked.

- `c06_01` **MASATORA** (raw shout): "I swore!"

**Shot 2.** He rises, red light.

- `c06_02` **MASATORA** (roar): "I will not have done it for nothing!"


## C07: Choice

After second deathblow. Two buttons: SPARE / END.

**Shot 1.** Masatora kneeling, helm off. Snow has stopped.

- `c07_01` **MASATORA** (exhausted, gentle): "Read it to me."
- `c07_02` **REN** (steady, then softer): "Open the gate at dawn."


## C08A: Ending: Spare

**Shot 1.** Both at the gate. Masatora lifts the bar.

- `c08a_01` **MASATORA** (quiet): "It is late for dawn."
- `c08a_02` **REN** (warm): "Open it anyway."

**Shot 2.** Gate opens to morning light. Ren unties the red cord, ties it to the gate.


## C08B: Ending: End

**Shot 1.** Masatora bows his head.

- `c08b_01` **MASATORA** (calm): "Then you keep it now."

**Shot 2.** Ren alone lifts the bar. The gate opens on an empty road.

- `c08b_02` **REN** (hollow): "The gate is shut. And nobody is waiting."


## Combat barks

Play at most one every 6 s, never over a cutscene line or a perilous-attack cue.

- `b_ren_hurt` **REN** (strained): "Not yet."
- `b_ren_revive` **REN** (through teeth): "I'm not knocking again."
- `b_jin_start` **JINPACHI** (shout): "Come on!"
- `b_jin_hit` **JINPACHI** (surprised): "Hah! Good arm."
- `b_jin_win` **JINPACHI** (sad): "Go home, boy."
- `b_kag_start` **KAGEMARU** (cold): "Too slow."
- `b_kag_vanish` **KAGEMARU** (whisper): "Behind you."
- `b_kag_win` **KAGEMARU** (cold): "Outside you stay."
- `b_mas_start` **MASATORA** (command): "None shall pass!"
- `b_mas_peril` **MASATORA** (bark): "Kneel!"
- `b_mas_win` **MASATORA** (weary): "The gate holds."
