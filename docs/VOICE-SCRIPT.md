# Voice script

The shipped voices are made locally with `tools/voice/make_voices_qwen.py`. This sheet is only for redoing
a line by hand elsewhere.

Krea, ElevenLabs, model **v4**. One generation per line. Paste the whole cell, tag included.
Save each download as `assets_src/voice_in/<id>.mp3` (or .wav), then run `sh tools/voice/import.sh`.

## NARRATOR: voice **Bill** (old man telling something he regrets; slow)

| id | paste this |
|---|---|
| `c00_01` | [low and slow, like an old man telling something he still cannot forgive himself for] Ten winters ago, fever took the lower town. A frightened lord gave one order. Shut the gate. |
| `c00_02` | [quiet and heavy, a long breath before the last sentence] By morning there were seventy names that nobody would say. One boy kept one of them. |
| `c00_04` | [grave and certain, slow, with a pause between the sentences] Tonight the boy is a man. He has not come to knock. |

## REN: voice **Liam** (young man, 22; holding anger down)

| id | paste this |
|---|---|
| `c00_03` | [soft and tight, holding back tears, never raising his voice] Aya Kurose. I knocked until my hands split. Hers had already stopped. |
| `c01_02` | [flat and cold, each word placed, anger held completely still] You sang to yourself while you dropped the bar. I still hear the song. |
| `c02_02` | [low, shaking with restrained fury] Not until you say who gave the word. |
| `c02_05` | [quiet and hard, tired, a mercy that does not sound like one] Then live with it, gatekeeper. I am not doing that for you. |
| `c03_02` | [steady, impatient, firm] Move. My quarrel is with your general. |
| `c03_05` | [very quiet, disgusted, final] You left them there. I will not. |
| `c04_03` | [stunned whisper, voice cracking, barely able to finish] At dawn. It was never sent. She only had to live until dawn. |
| `c05_02` | [cutting, cold, contemptuous] You kept it against children. |
| `c05_04` | [urgent, pleading for him to listen] He took it back. It is written here. Read it. |
| `c07_02` | [reading softly and steadily, forgiving nothing, voice trembling slightly] Open the gate at dawn. |
| `c08a_02` | [warm, tired, releasing his anger] Then do not make it wait one more. Open it. |
| `c08b_02` | [hollow, numb, horrified realisation, slow] The gate is shut. And I am the one standing inside it. |
| `b_ren_hurt` | [a strained grunt through pain] Not yet. |
| `b_ren_revive` | [fierce, through clenched teeth, rising] I am not dying at another gate! |
| `b_ren_surge` | [a full battle cry] Burn with me! |

## JINPACHI: voice **Harry** (heavy, rough gatekeeper who drinks)

| id | paste this |
|---|---|
| `c01_01` | [drunk and weary, rough, half amused, slow] Go back down, traveller. Nothing up here but snow and old men. |
| `c01_03` | [shocked, the laughter gone, voice breaking, long pause after the first words] That song... No. The boy. The little boy with his mother's cord. |
| `c01_04` | [pleading, ashamed, close to weeping] I never took it off. Ten years. Do you know what that weighs? |
| `c01_05` | [a desperate shout that rises to a roar, terrified of the truth] No! If you lived, then she might have too. Draw, before I hear any more! |
| `c02_01` | [badly wounded, breathless, relieved, almost gentle] There. Finish it. I have been waiting on someone to. |
| `c02_03` | [weak and slow, each sentence harder to say than the last] Our lord spoke it. Masatora swore to it. And nobody can release a man from an oath to the dead. |
| `c02_04` | [fading, urgent, struggling for breath] Take her cord. Go up by the bamboo. The masked one will not let you pass... he knows too much. |
| `b_jin_start` | [a big rough shout] Come on, then! |
| `b_jin_hit` | [surprised, out of breath, rough] Hah! Who taught you that? |
| `b_jin_win` | [sorrowful, heavy] Go home, boy. Please. |

## KAGEMARU: voice **Callum** (cold, dry masked captain)

| id | paste this |
|---|---|
| `c03_01` | [dry, mocking, soft and dangerous, amused] Her cord on your wrist. So the old drunk finally sobered up. |
| `c03_03` | [silky, confident, unhurried menace] Everyone's quarrel is with the general. I am the reason none of it reaches him. |
| `c03_04` | [bitter and intense, old pain showing under contempt] I was out there too, boy. I climbed back in over the dead. I did not waste it on knocking. |
| `c04_01` | [dying, faint, full of regret] Inside my coat. Take it. I could never make myself give it to him. |
| `c04_04` | [confessing, ashamed, broken, halting] The lord was dead. The captain who brought that out would answer for every body. I was that captain. |
| `c04_05` | [using the last of his strength, pleading] He stands at the foot of the keep every night, watching that gate. Go. Make him read it. |
| `b_kag_start` | [cold calm mutter] Too loud. |
| `b_kag_vanish` | [a sly close whisper] Behind you. |
| `b_kag_win` | [cold, bitter] Stay outside. |

## MASATORA: voice **George** (old general; iron, then breaking)

| id | paste this |
|---|---|
| `c05_01` | [very deep, formal, proud and exhausted] Ten winters I have kept it. No one has passed. Not once. |
| `c05_03` | [commanding roar that cracks into anguish on the last words] I kept my word! Take that from me and what stands here is only a murderer. |
| `c05_05` | [denial, shaking, then an enraged shout] A forgery. It must be. It must! Come, then. Take my oath from me with steel! |
| `c06_01` | [raw anguished scream of a proud old warrior] I swore it to him! |
| `c06_02` | [desperate furious roar, voice breaking] It cannot have been for nothing! |
| `c07_01` | [defeated, gentle, frail, humble for the first time] My eyes are no good now. Read it to me... please. |
| `c08a_01` | [quiet, full of shame] It is ten years late for dawn. |
| `c08b_01` | [calm, dying, knowing, faintly pitying] Good. Then you have something to keep now. |
| `b_mas_start` | [a thundering command] None shall pass! |
| `b_mas_peril` | [a savage bark] Kneel! |
| `b_mas_win` | [weary, without any joy] The gate holds. |

## HOSHINO: voice **Daniel** (dying lord, heard reading his own letter; weak)

| id | paste this |
|---|---|
| `c04_02` | [a kind dying nobleman reading his own letter, frail, warm, tender, very slow] Masatora. The fever has passed, and so has my fear. Forgive me for it. Open the gate at dawn. |
